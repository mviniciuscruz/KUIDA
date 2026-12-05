import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  MSG,
  answerConsent,
  approveMinutes,
  canScheduleMeeting,
  currentMinutes,
  editMinutesText,
  generateMinutes,
  guardiansOf,
  participantsOf,
  recordSignEvent,
  registerRecording,
  requestAdjustment,
  requestConsent,
  resolveAlerts,
  scheduleMeeting,
  sendForSignature,
  sendRecordingCopy,
  visibleMeetings,
  type Actor,
} from "@/data/meetings";
import { MEETING_STATUS_LABEL, type DB } from "@/data/types";

const NOW = new Date(2026, 11, 9, 10, 30);

const PROF: Actor = { role: "professora", userId: "prof-2" };
const OUTRA_PROF: Actor = { role: "professora", userId: "prof-3" };
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
const PSI: Actor = { role: "psicologa", userId: "psi-1" };

/** Reunião nova com dois responsáveis, já com o pedido de consentimento enviado. */
function scheduled(conductor: Actor = PROF, mode: "presencial" | "meet" = "presencial") {
  const db: DB = buildSeed();
  const m = scheduleMeeting(db, conductor, {
    studentId: db.students[0]!.id,
    subject: "Rotina da manhã",
    scheduledAt: "2026-12-15T17:00",
    mode,
    guardians: [
      { name: "Ana Souza", whatsapp: "(19) 90000-0001" },
      { name: "Rui Souza", email: "rui@exemplo.com" },
    ],
  });
  requestConsent(db, conductor, m.id, NOW);
  const [g1, g2] = guardiansOf(db, m.id);
  return { db, id: m.id, g1: g1!, g2: g2!, meeting: () => db.meetings.find((x) => x.id === m.id)! };
}

/** Todos aceitaram, a reunião foi gravada e a ata v1 está em revisão. */
function inReview(conductor: Actor = PROF) {
  const t = scheduled(conductor);
  answerConsent(t.db, t.id, t.g1.id, true, NOW);
  answerConsent(t.db, t.id, t.g2.id, true, NOW);
  registerRecording(t.db, conductor, t.id, { kind: "reuniao", durationSec: 1200 }, NOW);
  generateMinutes(t.db, t.id);
  return t;
}

function inSignature() {
  const t = inReview();
  approveMinutes(t.db, COORD, t.id, NOW);
  sendForSignature(t.db, COORD, t.id, NOW);
  return t;
}

describe("dados fictícios", () => {
  it("começa com 3 reuniões: aguardando consentimento, ata em revisão com 1 alerta e assinada", () => {
    const db = buildSeed();
    // as reuniões "reu-fam-…" são as do portal da família (uma futura e uma assinada por conta)
    expect(db.meetings.filter((m) => !m.id.startsWith("reu-fam-")).map((m) => m.status)).toEqual([
      "aguardando_consentimento",
      "ata_em_revisao",
      "assinada",
    ]);
    expect(currentMinutes(db, "reu-2")!.alerts).toHaveLength(1);
    expect(MEETING_STATUS_LABEL.aguardando_consentimento).toBe("Aguardando o sim dos responsáveis");
    expect(MEETING_STATUS_LABEL.ata_em_revisao).toBe("Ata em revisão");
  });
});

describe("1. agendar", () => {
  it("direção, coordenação e professora agendam; psicóloga não", () => {
    expect(canScheduleMeeting(DIR)).toBe(true);
    expect(canScheduleMeeting(COORD)).toBe(true);
    expect(canScheduleMeeting(PROF)).toBe(true);
    const db = buildSeed();
    expect(() =>
      scheduleMeeting(db, PSI, {
        studentId: db.students[0]!.id,
        subject: "Rotina",
        scheduledAt: "2026-12-15T17:00",
        mode: "presencial",
        guardians: [{ name: "Ana", whatsapp: "(19) 90000-0001" }],
      }),
    ).toThrow(MSG.cannotSchedule);
  });

  it("fica em nome de quem está logado, na situação agendada", () => {
    const db = buildSeed();
    const m = scheduleMeeting(db, COORD, {
      studentId: db.students[0]!.id,
      subject: "Rotina",
      scheduledAt: "2026-12-15T17:00",
      mode: "teams",
      guardians: [{ name: "Ana", email: "ana@exemplo.com" }],
    });
    expect(m.conductedBy).toBe("coord-1");
    expect(m.status).toBe("agendada");
    expect(m.willRecord).toBeNull();
  });

  it("exige pelo menos 1 responsável com WhatsApp ou e-mail", () => {
    const db = buildSeed();
    expect(() =>
      scheduleMeeting(db, PROF, {
        studentId: db.students[0]!.id,
        subject: "Rotina",
        scheduledAt: "2026-12-15T17:00",
        mode: "presencial",
        guardians: [{ name: "Ana" }, { name: "Rui", whatsapp: "  " }],
      }),
    ).toThrow(MSG.needContact);
    expect(db.meetings).toHaveLength(9);
  });

  it("o pedido de consentimento muda a situação e registra o envio", () => {
    const t = scheduled();
    expect(t.meeting().status).toBe("aguardando_consentimento");
    const sent = t.db.meetingDeliveries.filter((d) => d.meetingId === t.id);
    expect(sent.map((d) => [d.kind, d.channel])).toEqual([
      ["pedido_consentimento", "whatsapp"],
      ["pedido_consentimento", "email"],
    ]);
  });
});

describe("2 e 3. consentimento e gravação", () => {
  it("grava só com o sim de todos", () => {
    const t = scheduled();
    answerConsent(t.db, t.id, t.g1.id, true, NOW);
    expect(t.meeting().willRecord).toBeNull();
    expect(t.meeting().status).toBe("aguardando_consentimento");
    answerConsent(t.db, t.id, t.g2.id, true, NOW);
    expect(t.meeting().willRecord).toBe(true);
    expect(t.meeting().status).toBe("pronta");
    const rec = registerRecording(t.db, PROF, t.id, { kind: "reuniao", durationSec: 900 }, NOW);
    expect(rec.deleteAt).toBe("2027-03-09"); // 90 dias depois
  });

  it("uma recusa já decide, mesmo com outro responsável sem responder", () => {
    const t = scheduled();
    answerConsent(t.db, t.id, t.g1.id, false, NOW);
    expect(t.meeting().willRecord).toBe(false);
    expect(t.meeting().status).toBe("pronta");
  });

  it("só o responsável responde", () => {
    const t = scheduled();
    const school = participantsOf(t.db, t.id).find((p) => p.role === "escola")!;
    expect(() => answerConsent(t.db, t.id, school.id, true, NOW)).toThrow(MSG.onlyGuardian);
  });

  it("com recusa, só o resumo falado de quem conduziu é permitido", () => {
    const t = scheduled();
    answerConsent(t.db, t.id, t.g1.id, true, NOW);
    answerConsent(t.db, t.id, t.g2.id, false, NOW);
    expect(() =>
      registerRecording(t.db, PROF, t.id, { kind: "reuniao", durationSec: 900 }, NOW),
    ).toThrow(MSG.notRecordable);
    expect(() =>
      registerRecording(t.db, COORD, t.id, { kind: "resumo_falado", durationSec: 90 }, NOW),
    ).toThrow(MSG.onlyConductor);
    const rec = registerRecording(t.db, PROF, t.id, { kind: "resumo_falado", durationSec: 90 }, NOW);
    expect(rec.kind).toBe("resumo_falado");
    expect(generateMinutes(t.db, t.id).version).toBe(1);
    expect(t.meeting().status).toBe("ata_em_revisao");
  });
});

describe("4. cópia da gravação", () => {
  it("vai só para o responsável que aceitou, com link de até 7 dias", () => {
    const t = inReview();
    const copy = sendRecordingCopy(t.db, PROF, t.id, t.g1.id, NOW);
    expect(copy.kind).toBe("copia_gravacao");
    expect(copy.expiresAt).toBe("2026-12-16T10:30");
    expect(() => sendRecordingCopy(t.db, PROF, t.id, t.g1.id, NOW, 8)).toThrow(MSG.copyMaxDays);
    const school = participantsOf(t.db, t.id).find((p) => p.role === "escola")!;
    expect(() => sendRecordingCopy(t.db, PROF, t.id, school.id, NOW)).toThrow(MSG.copyOnlyAccepted);
  });

  it("quem não aceitou não recebe, e resumo falado não é copiado", () => {
    const t = scheduled();
    answerConsent(t.db, t.id, t.g1.id, true, NOW);
    answerConsent(t.db, t.id, t.g2.id, false, NOW);
    registerRecording(t.db, PROF, t.id, { kind: "resumo_falado", durationSec: 90 }, NOW);
    expect(() => sendRecordingCopy(t.db, PROF, t.id, t.g1.id, NOW)).toThrow(MSG.noRecording);
    // na reunião 3 do seed, a segunda responsável não aceitou
    const db = buildSeed();
    db.meetingRecordings.find((r) => r.meetingId === "reu-3")!.kind = "reuniao";
    expect(() => sendRecordingCopy(db, COORD, "reu-3", "part-7", NOW)).toThrow(MSG.copyOnlyAccepted);
  });
});

describe("5. ata", () => {
  it("professora não aprova", () => {
    const t = inReview();
    expect(() => approveMinutes(t.db, PROF, t.id, NOW)).toThrow(MSG.onlyReviewers);
  });

  it("quem conduziu não aprova a própria ata, mesmo sendo coordenadora", () => {
    const t = inReview(COORD);
    expect(() => approveMinutes(t.db, COORD, t.id, NOW)).toThrow(MSG.ownMinutes);
    approveMinutes(t.db, DIR, t.id, NOW);
    expect(t.meeting().status).toBe("ata_aprovada");
    expect(currentMinutes(t.db, t.id)!.approvedBy).toBe("dir-1");
  });

  it("alerta do Guardião bloqueia a aprovação até ser resolvido", () => {
    const db = buildSeed();
    expect(() => approveMinutes(db, COORD, "reu-2", NOW)).toThrow(MSG.alertsOpen);
    resolveAlerts(db, COORD, "reu-2", "Nome da colega retirado do texto.");
    approveMinutes(db, COORD, "reu-2", NOW);
    expect(currentMinutes(db, "reu-2")!.status).toBe("aprovada");
  });

  it("nota com menos de 10 letras é recusada", () => {
    const db = buildSeed();
    expect(() => resolveAlerts(db, COORD, "reu-2", "ok, visto")).toThrow(MSG.shortNote);
    expect(() => resolveAlerts(db, COORD, "reu-2", "   ok      ")).toThrow(MSG.shortNote);
    expect(currentMinutes(db, "reu-2")!.alertsResolved).toBe(false);
    resolveAlerts(db, COORD, "reu-2", "0123456789");
    expect(currentMinutes(db, "reu-2")!.alertsResolved).toBe(true);
  });

  it("pedir ajuste cria nova versão e a anterior vira substituída", () => {
    const db = buildSeed();
    expect(() => requestAdjustment(db, PROF, "reu-2")).toThrow(MSG.onlyReviewers);
    const next = requestAdjustment(db, COORD, "reu-2");
    expect(next.version).toBe(2);
    expect(next.status).toBe("em_revisao");
    expect(db.meetingMinutes.find((x) => x.id === "ata-1")!.status).toBe("substituida");
    expect(currentMinutes(db, "reu-2")!.id).toBe(next.id);
  });

  it("depois de aprovada, a ata não muda", () => {
    const t = inReview();
    approveMinutes(t.db, COORD, t.id, NOW);
    const before = JSON.stringify(currentMinutes(t.db, t.id));
    expect(() => editMinutesText(t.db, COORD, t.id, "Outro texto para a ata.")).toThrow(MSG.locked);
    expect(() => requestAdjustment(t.db, COORD, t.id)).toThrow(MSG.locked);
    expect(() => resolveAlerts(t.db, COORD, t.id, "Nota longa o bastante.")).toThrow(MSG.locked);
    expect(() => approveMinutes(t.db, DIR, t.id, NOW)).toThrow(MSG.locked);
    expect(JSON.stringify(currentMinutes(t.db, t.id))).toBe(before);
  });
});

describe("6. assinatura", () => {
  it("só ata aprovada vai para assinatura", () => {
    const t = inReview();
    expect(() => sendForSignature(t.db, COORD, t.id, NOW)).toThrow(MSG.onlyApproved);
  });

  it("só conclui quando todos assinaram: responsáveis e quem conduziu", () => {
    const t = inSignature();
    const [a, b, school] = participantsOf(t.db, t.id);
    expect(school!.role).toBe("escola");
    recordSignEvent(t.db, t.id, a!.id, "assinou", NOW);
    recordSignEvent(t.db, t.id, b!.id, "assinou", NOW);
    expect(t.meeting().status).toBe("em_assinatura");
    recordSignEvent(t.db, t.id, school!.id, "assinou", NOW);
    expect(t.meeting().status).toBe("assinada");
    expect(currentMinutes(t.db, t.id)!.status).toBe("assinada");
  });

  it("visualizou depois de assinou não desfaz", () => {
    const t = inSignature();
    const [a] = participantsOf(t.db, t.id);
    recordSignEvent(t.db, t.id, a!.id, "visualizou", NOW);
    expect(participantsOf(t.db, t.id)[0]!.signStatus).toBe("visualizou");
    recordSignEvent(t.db, t.id, a!.id, "assinou", NOW);
    recordSignEvent(t.db, t.id, a!.id, "visualizou", NOW);
    expect(participantsOf(t.db, t.id)[0]!.signStatus).toBe("assinou");
  });

  it("uma recusa devolve a ata para revisão, em nova versão", () => {
    const t = inSignature();
    const [a, b] = participantsOf(t.db, t.id);
    recordSignEvent(t.db, t.id, a!.id, "assinou", NOW);
    recordSignEvent(t.db, t.id, b!.id, "recusou", NOW);
    expect(t.meeting().status).toBe("ata_em_revisao");
    const minutes = currentMinutes(t.db, t.id)!;
    expect(minutes.version).toBe(2);
    expect(minutes.status).toBe("em_revisao");
    expect(minutes.approvedBy).toBeUndefined();
    expect(t.db.meetingMinutes.find((x) => x.meetingId === t.id && x.version === 1)!.status).toBe("recusada");
  });
});

describe("7. quem vê", () => {
  it("professora vê só as reuniões que ela conduziu", () => {
    const db = buildSeed();
    expect(visibleMeetings(db, PROF).map((m) => m.id).sort()).toEqual(["reu-1", "reu-2", "reu-fam-1-a", "reu-fam-1-b"]);
    // a outra professora só vê as que ela mesma conduz (as do portal da família, na turma dela)
    expect(visibleMeetings(db, OUTRA_PROF).map((m) => m.id).sort()).toEqual(["reu-fam-3-a", "reu-fam-3-b"]);
    expect(() => sendRecordingCopy(db, OUTRA_PROF, "reu-2", "part-4", NOW)).toThrow(MSG.noAccess);
  });

  it("coordenação e direção veem todas; psicóloga não vê nenhuma", () => {
    const db = buildSeed();
    expect(visibleMeetings(db, COORD)).toHaveLength(9);
    expect(visibleMeetings(db, DIR)).toHaveLength(9);
    expect(visibleMeetings(db, PSI)).toHaveLength(0);
  });
});
