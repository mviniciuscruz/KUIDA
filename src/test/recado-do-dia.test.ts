import { describe, expect, it } from "vitest";
import { MASK } from "@/data/depoimentos";
import type { Actor } from "@/data/meetings";
import {
  HEALTH_PROTOCOL,
  NOTE_ALERT_RULE,
  NOTE_MSG as MSG,
  ROUTED_NOTICE,
  arrivalLabel,
  coordinationReminders,
  dailyNotesOf,
  deliveryAt,
  familyStatus,
  logStudentNotesOpened,
  logTodayNotesOpened,
  markNoteSeen,
  purgeExpiredNotes,
  replyToNote,
  sendDailyNote,
  todaysDailyNotes,
  unseenTodayByStudent,
  visibleDailyNotes,
  type DailyNoteInput,
} from "@/data/recados";
import { buildSeed } from "@/data/seed";
import type { DB } from "@/data/types";

// "Hoje" da demonstração: 10/10/2026, às 8h30. Horário da escola no seed: 7h às 17h.
const at = (day: number, h: number, m = 0) => new Date(2026, 9, day, h, m);
const NOW = at(10, 8, 30);

const PROF: Actor = { role: "professora", userId: "prof-2" }; // Infantil 4
const AUX: Actor = { role: "professora", userId: "prof-8" }; // auxiliar do Infantil 4
const OUTRA_PROF: Actor = { role: "professora", userId: "prof-3" }; // Infantil 5
const PROF_INF3: Actor = { role: "professora", userId: "prof-1" }; // Infantil 3
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
const PSI: Actor = { role: "psicologa", userId: "psi-1" };

const seed = () => buildSeed();
const get = (db: DB, id: string) => db.dailyNotes.find((n) => n.id === id)!;
const view = (db: DB, a: Actor, id: string, when = NOW) => visibleDailyNotes(db, a, when).find((v) => v.id === id);

/** Ids fixos do seed (os nomes dos alunos mudam a cada geração; os recados não). */
const OTHER_CHILD = "rec-1"; // hoje, Infantil 4, cita outra criança
const EVE = "rec-2"; // enviado na véspera às 20h40, sobre a morte do avô
const MEDICINE = "rec-3"; // hoje, Infantil 4, remédio
const SEEN = "rec-4"; // hoje, Infantil 4, visto às 7h42
const VIOLENCE = "rec-5"; // hoje, Infantil 3, texto sugere violência
const PAIN = "rec-6"; // hoje, Infantil 3, dor ou mal-estar

/** Recado novo, vindo da família, para o primeiro aluno do Infantil 4. */
function input(db: DB, extra: Partial<DailyNoteInput> = {}): DailyNoteInput {
  return {
    studentId: db.students.find((s) => s.klassId === "turma-2")!.id,
    authorName: "Ana Souza",
    relation: "mãe",
    reasons: ["dormiu_mal"],
    channel: "app_familia",
    ...extra,
  };
}

describe("dados fictícios", () => {
  it("tem 6 recados de hoje em 2 turmas, cerca de 10 dos últimos 15 dias e 6 enviados pelo portal da família", () => {
    const db = seed();
    const today = db.dailyNotes.filter((n) => n.forDate === "2026-10-10");
    expect(today).toHaveLength(6);
    expect(new Set(today.map((n) => n.klassId))).toEqual(new Set(["turma-1", "turma-2"]));
    const older = db.dailyNotes.filter((n) => n.forDate < "2026-10-10");
    expect(older.filter((n) => !n.authorPersonId)).toHaveLength(10);
    // portal da família: 2 recados de cada uma das 3 contas de responsável
    expect(older.filter((n) => n.authorPersonId && n.channel === "app_familia")).toHaveLength(6);
    older.forEach((n) => expect(n.forDate >= "2026-09-25").toBe(true));
    expect(get(db, MEDICINE).reasons).toContain("remedio");
    expect(get(db, EVE).reasons).toContain("aconteceu_algo");
    expect(get(db, EVE).text).toContain("avô");
    expect(get(db, VIOLENCE).guardianFlags.map((f) => f.type)).toContain("violencia");
  });
});

describe("1. quem recebe", () => {
  it("a professora e a auxiliar da turma veem os recados da turma; a coordenação vê os das duas turmas", () => {
    const db = seed();
    const mine = todaysDailyNotes(db, PROF, NOW);
    expect(mine).toHaveLength(4);
    mine.forEach((v) => expect(v.klassId).toBe("turma-2"));
    expect(todaysDailyNotes(db, AUX, NOW).map((v) => v.id)).toEqual(mine.map((v) => v.id));
    expect(todaysDailyNotes(db, COORD, NOW)).toHaveLength(6);
  });

  it("professora de outra turma e psicóloga não veem", () => {
    const db = seed();
    // ela só vê os recados da própria turma (Infantil 5), nenhum das outras
    expect(visibleDailyNotes(db, OUTRA_PROF, NOW).map((v) => get(db, v.id).klassId).filter((k) => k !== "turma-3")).toEqual([]);
    expect(visibleDailyNotes(db, PSI, NOW)).toEqual([]);
    expect(dailyNotesOf(db, OUTRA_PROF, get(db, MEDICINE).studentId, NOW)).toEqual([]);
    expect(unseenTodayByStudent(db, PSI, NOW).size).toBe(0);
    expect(() => logTodayNotesOpened(db, PSI, NOW)).toThrow(MSG.noAccess);
    expect(() => logStudentNotesOpened(db, OUTRA_PROF, get(db, MEDICINE).studentId, NOW)).toThrow(MSG.noAccess);
  });

  it("a direção só vê o que foi encaminhado a ela", () => {
    const db = seed();
    expect(visibleDailyNotes(db, DIR, NOW).map((v) => v.id)).toEqual([VIOLENCE]);
  });
});

describe("2. horário da escola", () => {
  it("dentro da janela chega na hora; antes, no início do dia; depois, no início do dia seguinte", () => {
    const school = { messageWindowStart: "07:00", messageWindowEnd: "17:00" };
    expect(deliveryAt("2026-10-10T09:15", school)).toBe("2026-10-10T09:15");
    expect(deliveryAt("2026-10-10T06:35", school)).toBe("2026-10-10T07:00");
    expect(deliveryAt("2026-10-10T21:00", school)).toBe("2026-10-11T07:00");
    expect(arrivalLabel(school)).toBe("Chega para a professora às 7h");
  });

  it("recado enviado fora da janela fica guardado e só aparece para a professora no início da próxima", () => {
    const db = seed();
    const note = sendDailyNote(db, input(db), at(10, 21, 0));
    expect(note.forDate).toBe("2026-10-11");
    // guardado: a coordenação vê, com o aviso de quando chega; a professora ainda não
    expect(view(db, PROF, note.id, at(10, 21, 30))).toBeUndefined();
    expect(view(db, PROF, note.id, at(11, 6, 59))).toBeUndefined();
    expect(view(db, COORD, note.id, at(10, 21, 30))!.delivered).toBe(false);
    expect(familyStatus(note, db.school, at(10, 21, 30))).toBe("Chega para a professora às 7h");
    expect(() => markNoteSeen(db, PROF, note.id, at(11, 6, 59))).toThrow(MSG.notDelivered);
    // às 7h do dia seguinte chega
    expect(view(db, PROF, note.id, at(11, 7, 0))!.delivered).toBe(true);
    expect(todaysDailyNotes(db, PROF, at(11, 7, 0)).map((v) => v.id)).toEqual([note.id]);
  });

  it("o recado da véspera à noite já chegou hoje às 7h; antes das 7h de hoje a professora não vê nenhum", () => {
    const db = seed();
    expect(get(db, EVE).sentAt).toBe("2026-10-09T20:40");
    expect(view(db, PROF, EVE)).toBeDefined();
    expect(todaysDailyNotes(db, PROF, at(10, 6, 59))).toEqual([]);
    expect(todaysDailyNotes(db, PROF, at(10, 7, 0)).length).toBeGreaterThan(0);
  });

  it("segue a janela configurada pela escola", () => {
    const db = seed();
    db.school.messageWindowStart = "09:00";
    expect(todaysDailyNotes(db, PROF, NOW)).toEqual([]);
    expect(todaysDailyNotes(db, PROF, at(10, 9, 0)).length).toBeGreaterThan(0);
  });
});

describe("3. remédio ou dor/mal-estar", () => {
  it("vai para a professora e aparece em destaque para a coordenação, com o aviso do protocolo", () => {
    const db = seed();
    expect(HEALTH_PROTOCOL).toBe("Remédio na escola só com receita e autorização, conforme o protocolo da escola");
    expect(view(db, PROF, MEDICINE)!.health).toBe(true);
    expect(view(db, PROF, MEDICINE)!.note!.text).toContain("antibiótico");
    const highlighted = todaysDailyNotes(db, COORD, NOW).filter((v) => v.health);
    expect(highlighted.map((v) => v.id).sort()).toEqual([MEDICINE, PAIN].sort());
    expect(get(db, MEDICINE).routedTo).toBe("coordenacao");
    expect(get(db, PAIN).routedTo).toBe("coordenacao");
    expect(view(db, COORD, SEEN)!.health).toBe(false);
  });

  it("a professora não confirma dose nem horário pelo Kuida", () => {
    const db = seed();
    expect(() => replyToNote(db, PROF, MEDICINE, "Pode deixar, dou 5 ml às 10h.", NOW)).toThrow(MSG.noDose);
    expect(() => replyToNote(db, PROF, MEDICINE, "Dou a dose depois do lanche.", NOW)).toThrow(MSG.noDose);
    expect(get(db, MEDICINE).teacherReply).toBeUndefined();
    replyToNote(db, PROF, MEDICINE, "Obrigada por avisar, vou ficar de olho 💛", NOW);
    expect(get(db, MEDICINE).teacherReply!.text).toContain("vou ficar de olho");
  });
});

describe("4. Guardião", () => {
  it("suspeita de violência vai só para a direção; a professora e a coordenação veem só o aviso", () => {
    const db = seed();
    expect(get(db, VIOLENCE).routedTo).toBe("direcao");
    expect(ROUTED_NOTICE).toBe("Recado encaminhado à direção");
    [PROF_INF3, COORD].forEach((a) => {
      const v = view(db, a, VIOLENCE)!;
      expect(v.redacted).toBe(true);
      expect(v.note).toBeUndefined();
      expect(JSON.stringify(v)).not.toContain("marca roxa");
      expect(JSON.stringify(v)).not.toContain("padrasto");
    });
    expect(unseenTodayByStudent(db, PROF_INF3, NOW).has(get(db, VIOLENCE).studentId)).toBe(false);
    const forDirection = view(db, DIR, VIOLENCE)!;
    expect(forDirection.redacted).toBe(false);
    expect(forDirection.note!.text).toContain("marca roxa");
    expect(() => markNoteSeen(db, PROF_INF3, VIOLENCE, NOW)).toThrow(MSG.routed);
    expect(() => replyToNote(db, PROF_INF3, VIOLENCE, "Vou conversar.", NOW)).toThrow(MSG.routed);
  });

  it("vira alerta só para a direção, sem o texto do recado", () => {
    const db = seed();
    const alerts = db.alerts.filter((a) => a.rule === NOTE_ALERT_RULE);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ dailyNoteId: VIOLENCE, onlyFor: "direcao", status: "aberto" });
    expect(alerts[0]!.reason).not.toContain("marca roxa");
  });

  it("um recado novo com suspeita também é encaminhado e abre alerta", () => {
    const db = seed();
    const note = sendDailyNote(
      db,
      input(db, { reasons: ["outro"], text: "Chegou com uma marca roxa no rosto e não quis contar o que houve." }),
      NOW,
    );
    expect(note.routedTo).toBe("direcao");
    expect(view(db, PROF, note.id)!.redacted).toBe(true);
    expect(db.alerts.filter((a) => a.rule === NOTE_ALERT_RULE && a.dailyNoteId === note.id)).toHaveLength(1);
  });

  it("nome de outra criança aparece como [outra criança] para a professora", () => {
    const db = seed();
    const original = get(db, OTHER_CHILD);
    const name = original.guardianFlags.find((f) => f.type === "outra_crianca")!.excerpt;
    expect(original.text).toContain(name);
    const forTeacher = view(db, PROF, OTHER_CHILD)!;
    expect(forTeacher.masked).toBe(true);
    expect(forTeacher.note!.text).toContain(MASK);
    expect(JSON.stringify(forTeacher)).not.toContain(name);
    expect(view(db, COORD, OTHER_CHILD)!.note!.text).toBe(original.text);
    // a visão mascarada não altera o que está guardado
    expect(get(db, OTHER_CHILD).text).toContain(name);
  });
});

describe("5. Ciente", () => {
  it("só a professora da turma (ou a auxiliar) e a coordenação marcam", () => {
    const db = seed();
    expect(() => markNoteSeen(db, OUTRA_PROF, OTHER_CHILD, NOW)).toThrow(MSG.onlyClassOrCoordination);
    expect(() => markNoteSeen(db, DIR, OTHER_CHILD, NOW)).toThrow(MSG.onlyClassOrCoordination);
    expect(() => markNoteSeen(db, PSI, OTHER_CHILD, NOW)).toThrow(MSG.onlyClassOrCoordination);
    expect(get(db, OTHER_CHILD).seenBy).toBeUndefined();

    markNoteSeen(db, PROF, OTHER_CHILD, NOW);
    expect(get(db, OTHER_CHILD).seenBy).toEqual({ by: "Beatriz Nogueira", at: "2026-10-10T08:30", role: "professora" });
    markNoteSeen(db, AUX, EVE, NOW);
    expect(get(db, EVE).seenBy!.by).toBe("Helena Bastos");
    markNoteSeen(db, COORD, PAIN, NOW);
    expect(get(db, PAIN).seenBy!.role).toBe("coordenacao");
  });

  it("a família vê quando a professora viu", () => {
    const db = seed();
    expect(familyStatus(get(db, SEEN), db.school, NOW)).toBe("A professora viu ✓ às 7h42");
    expect(familyStatus(get(db, OTHER_CHILD), db.school, NOW)).toContain("ainda não abriu");
    markNoteSeen(db, PROF, OTHER_CHILD, NOW);
    expect(familyStatus(get(db, OTHER_CHILD), db.school, NOW)).toBe("A professora viu ✓ às 8h30");
  });

  it("só a professora da turma responde, e responder também marca ciente", () => {
    const db = seed();
    expect(() => replyToNote(db, COORD, OTHER_CHILD, "Obrigada!", NOW)).toThrow(MSG.onlyTeacherReplies);
    expect(() => replyToNote(db, OUTRA_PROF, OTHER_CHILD, "Obrigada!", NOW)).toThrow(MSG.onlyTeacherReplies);
    replyToNote(db, PROF, OTHER_CHILD, "Recebido! Vou acolher com carinho hoje.", NOW);
    expect(get(db, OTHER_CHILD).teacherReply).toEqual({ text: "Recebido! Vou acolher com carinho hoje.", at: "2026-10-10T08:30" });
    expect(get(db, OTHER_CHILD).seenBy!.by).toBe("Beatriz Nogueira");
  });

  it("recado não visto 1 hora depois do início das aulas vira lembrete para a coordenação", () => {
    const db = seed();
    // início às 7h: às 7h59 ainda não há lembrete; às 8h, sim
    expect(coordinationReminders(db, COORD, at(10, 7, 59))).toEqual([]);
    const due = coordinationReminders(db, COORD, at(10, 8, 0)).map((v) => v.id).sort();
    // os 4 sem ciente, menos o que foi encaminhado à direção
    expect(due).toEqual([OTHER_CHILD, EVE, MEDICINE, PAIN].sort());
    // o lembrete é só da coordenação
    expect(coordinationReminders(db, PROF, NOW)).toEqual([]);
    expect(coordinationReminders(db, DIR, NOW)).toEqual([]);
    // marcar ciente tira o lembrete
    markNoteSeen(db, PROF, MEDICINE, NOW);
    expect(coordinationReminders(db, COORD, NOW).map((v) => v.id)).not.toContain(MEDICINE);
  });

  it("recado que chega no meio da manhã só vira lembrete 1 hora depois de chegar", () => {
    const db = seed();
    const note = sendDailyNote(db, input(db), at(10, 10, 0));
    expect(coordinationReminders(db, COORD, at(10, 10, 59)).map((v) => v.id)).not.toContain(note.id);
    expect(coordinationReminders(db, COORD, at(10, 11, 0)).map((v) => v.id)).toContain(note.id);
  });
});

describe("6. validade", () => {
  it("o recado some do destaque no dia seguinte e continua no histórico da ficha", () => {
    const db = seed();
    const studentId = get(db, MEDICINE).studentId;
    expect(todaysDailyNotes(db, PROF, NOW).map((v) => v.id)).toContain(MEDICINE);
    expect(unseenTodayByStudent(db, PROF, NOW).has(studentId)).toBe(true);
    const tomorrow = at(11, 8, 30);
    expect(todaysDailyNotes(db, PROF, tomorrow)).toEqual([]);
    expect(todaysDailyNotes(db, COORD, tomorrow)).toEqual([]);
    expect(unseenTodayByStudent(db, PROF, tomorrow).size).toBe(0);
    expect(coordinationReminders(db, COORD, tomorrow)).toEqual([]);
    expect(dailyNotesOf(db, PROF, studentId, tomorrow).map((v) => v.id)).toContain(MEDICINE);
  });

  it("some do histórico depois de 30 dias", () => {
    const db = seed();
    const studentId = get(db, MEDICINE).studentId;
    const day30 = new Date(2026, 10, 9, 8, 30); // 09/11: 30 dias depois
    const day31 = new Date(2026, 10, 10, 8, 30); // 10/11: 31 dias depois
    expect(dailyNotesOf(db, PROF, studentId, day30).map((v) => v.id)).toContain(MEDICINE);
    expect(dailyNotesOf(db, PROF, studentId, day31).map((v) => v.id)).not.toContain(MEDICINE);
    expect(dailyNotesOf(db, COORD, studentId, day31).map((v) => v.id)).not.toContain(MEDICINE);
    expect(visibleDailyNotes(db, DIR, day31)).toEqual([]);
    expect(() => markNoteSeen(db, COORD, MEDICINE, day31)).toThrow(MSG.noAccess);
    // a rotina de limpeza apaga de vez
    // a rotina de limpeza apaga de vez: no dia 30 saem os 16 mais antigos; no 31, os 6 de 10/10
    expect(purgeExpiredNotes(db, day30)).toBe(16);
    expect(purgeExpiredNotes(db, day31)).toBe(6);
    expect(db.dailyNotes).toEqual([]);
  });
});

describe("7. recado não vira registro sozinho", () => {
  it("enviar, marcar ciente e responder não criam registro em trilha nenhuma", () => {
    const db = seed();
    const before = db.records.length;
    const note = sendDailyNote(db, input(db, { reasons: ["triste_chateado"], text: "Chorou ao sair de casa." }), NOW);
    markNoteSeen(db, PROF, note.id, NOW);
    replyToNote(db, PROF, note.id, "Obrigada. Qualquer novidade, a escola avisa.", NOW);
    expect(db.records).toHaveLength(before);
    expect(db.testimonials.some((t) => t.text.includes("Chorou ao sair de casa"))).toBe(false);
  });
});

describe("8. leitura entra no histórico de acesso", () => {
  it("abrir os recados de hoje, abrir os da ficha e marcar ciente ficam registrados", () => {
    const db = seed();
    const before = db.accessLog.length;
    logTodayNotesOpened(db, PROF, NOW);
    expect(db.accessLog[0]).toMatchObject({ by: "Beatriz Nogueira", role: "professora", at: "2026-10-10 08:30" });
    expect(db.accessLog[0]!.what).toContain("recados do dia");
    logStudentNotesOpened(db, COORD, get(db, MEDICINE).studentId, NOW);
    expect(db.accessLog[0]!.what).toContain("recados da família de");
    markNoteSeen(db, PROF, MEDICINE, NOW);
    expect(db.accessLog[0]!.what).toContain("Ciente");
    expect(db.accessLog).toHaveLength(before + 3);
    // o histórico não guarda o texto do recado
    expect(db.accessLog.map((l) => l.what).join(" ")).not.toContain("antibiótico");
  });
});

describe("envio pela família", () => {
  it("pede pelo menos um motivo, texto quando é só Outro, e no máximo 500 caracteres", () => {
    const db = seed();
    expect(() => sendDailyNote(db, input(db, { reasons: [] }), NOW)).toThrow(MSG.needReason);
    expect(() => sendDailyNote(db, input(db, { reasons: ["outro"] }), NOW)).toThrow(MSG.needTextForOther);
    expect(() => sendDailyNote(db, input(db, { text: "a".repeat(501) }), NOW)).toThrow(MSG.longText);
    const note = sendDailyNote(db, input(db, { text: "a".repeat(500) }), NOW);
    expect(note).toMatchObject({ forDate: "2026-10-10", routedTo: "professora", format: "texto", klassId: "turma-2" });
    expect(note.seenBy).toBeUndefined();
  });
});
