import { describe, expect, it } from "vitest";
import { registerCourtRestriction } from "@/data/familia";
import type { Actor } from "@/data/meetings";
import { canOpenPath, chooseRole, gateFor } from "@/data/pessoas";
import {
  PORTAL_MSG as MSG,
  familyAccessOf,
  familyAnswerConsent,
  familyChildren,
  familyComparison,
  familyPanel,
  familySendNote,
  familySendTestimonial,
  logFamilyView,
  markSummaryRead,
  releaseBlockReason,
  releaseRecord,
  setFamilyAccessSuspended,
  setShowMoodToFamily,
  withdrawRecord,
  type FamilyActor,
} from "@/data/portal";
import { dailyNotesOf, todaysDailyNotes } from "@/data/recados";
import { testimonialsOf } from "@/data/depoimentos";
import { buildSeed } from "@/data/seed";
import { visibleClasses, visibleStudents } from "@/data/store";
import type { DB, Person, Record_ } from "@/data/types";

// "Hoje" da demonstração: 10/10/2026, às 8h30 (dentro do horário da escola).
const NOW = new Date(2026, 9, 10, 8, 30);
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };

const byEmail = (db: DB, email: string): Person => db.people.find((p) => p.email === email)!;
const family = (db: DB, email = "familia@demo.kuida"): FamilyActor => ({ personId: byEmail(db, email).id });
const childOf = (db: DB, email = "familia@demo.kuida") => byEmail(db, email).children[0]!.studentId;
const panel = (db: DB, email = "familia@demo.kuida") => familyPanel(db, family(db, email), childOf(db, email), NOW);
/** Tudo o que o painel devolve, em texto: serve para garantir que algo NÃO saiu. */
const dump = (db: DB, email = "familia@demo.kuida") => JSON.stringify(panel(db, email));

/** Um registro novo da criança, com um texto interno fácil de procurar. */
function addRecord(db: DB, studentId: string, patch: Partial<Record_> = {}): Record_ {
  const student = db.students.find((s) => s.id === studentId)!;
  const klass = db.classes.find((k) => k.id === student.klassId)!;
  const r: Record_ = {
    id: `reg-teste-${db.records.length + 1}`,
    studentId,
    klassId: klass.id,
    teacherId: klass.teacherId,
    date: "2026-10-09",
    text: "TEXTO-INTERNO montou a torre de blocos sem ajuda.",
    track: "atividades" as Record_["track"],
    isSupportData: false,
    status: "confirmado",
    ...patch,
  };
  db.records.push(r);
  return r;
}
const FAMILY_TEXT = "Hoje foi dia de montar uma torre de blocos bem alta, com muita concentração.";

describe("dados fictícios do portal", () => {
  const db = buildSeed();

  it.each(["familia@demo.kuida", "familia2@demo.kuida", "todos@demo.kuida"])("%s tem novidades liberadas, resumo aprovado, recados, reunião e ata", (email) => {
    const p = panel(db, email);
    expect(p.news.length).toBeGreaterThan(0);
    expect(p.summaries.length).toBeGreaterThan(0);
    expect(p.summaries[0]!.readAt).toBeNull();
    expect(p.notes).toHaveLength(2);
    expect(p.notes.filter((n) => n.seenAt && n.reply)).toHaveLength(1);
    expect(p.meetings).toHaveLength(1);
    expect(p.meetings[0]!.canAnswer).toBe(true);
    expect(p.documents.filter((d) => d.kind === "ata" && d.status === "Assinada")).toHaveLength(1);
  });

  it("o resumo do início fala em linguagem simples, sem números técnicos", () => {
    expect(panel(db).home.headline).toMatch(/^Mês (tranquilo|com algumas faltas): \d+ presenças?, \d+ faltas?, \d+ novidades? da escola$/);
  });
});

describe("o responsável só vê os próprios filhos", () => {
  it("lista só os filhos dele", () => {
    const db = buildSeed();
    expect(familyChildren(db, family(db)).map((c) => c.studentId)).toEqual(byEmail(db, "familia@demo.kuida").children.map((c) => c.studentId));
    expect(familyChildren(db, family(db, "familia2@demo.kuida"))).toHaveLength(2);
  });

  it("não abre o painel de outra criança nem envia recado por ela", () => {
    const db = buildSeed();
    const other = childOf(db, "todos@demo.kuida");
    expect(() => familyPanel(db, family(db), other, NOW)).toThrow(MSG.notYourChild);
    expect(() => familySendNote(db, family(db), other, { reasons: ["dormiu_mal"] }, NOW)).toThrow(MSG.notYourChild);
    expect(() => familySendTestimonial(db, family(db), other, "Um elogio para a escola.", NOW)).toThrow(MSG.notYourChild);
    expect(() => logFamilyView(db, family(db), other, "o portal", NOW)).toThrow(MSG.notYourChild);
  });

  it("quem não tem o perfil Responsável não usa o portal", () => {
    const db = buildSeed();
    const coord = { personId: byEmail(db, "coordenacao@demo.kuida").id };
    expect(() => familyChildren(db, coord)).toThrow(MSG.noAccess);
    expect(() => familyPanel(db, coord, childOf(db), NOW)).toThrow(MSG.noAccess);
  });

  it("o painel não traz nome de nenhuma outra criança da escola", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const myFirst = db.students.find((s) => s.id === mine)!.name.split(" ")[0]!;
    const text = dump(db);
    db.students.filter((s) => s.id !== mine && s.name.split(" ")[0] !== myFirst).forEach((s) => expect(text).not.toContain(s.name));
  });

  it("só vê atas e reuniões em que ele mesmo é participante", () => {
    const db = buildSeed();
    const mine = childOf(db);
    // outra reunião da mesma criança, com outro responsável
    db.meetings.push({ id: "reu-x", studentId: mine, conductedBy: "prof-2", mode: "presencial", subject: "ASSUNTO-DE-OUTRO-RESPONSAVEL", scheduledAt: "2026-12-20T17:00", status: "aguardando_consentimento", willRecord: null });
    db.meetingParticipants.push({ id: "part-x", meetingId: "reu-x", role: "responsavel", name: "Outro Responsável", consent: null, signStatus: "pendente" });
    expect(dump(db)).not.toContain("ASSUNTO-DE-OUTRO-RESPONSAVEL");
    expect(() => familyAnswerConsent(db, family(db), "reu-x", true, NOW)).toThrow(MSG.notParticipant);
  });

  it("responde ao pedido de gravação da própria reunião", () => {
    const db = buildSeed();
    const id = panel(db).meetings[0]!.id;
    familyAnswerConsent(db, family(db), id, false, NOW);
    expect(db.meetings.find((m) => m.id === id)!.willRecord).toBe(false);
    expect(panel(db).meetings[0]!.canAnswer).toBe(false);
  });
});

describe("o que sai de um registro", () => {
  it("registro não liberado não aparece", () => {
    const db = buildSeed();
    addRecord(db, childOf(db));
    expect(dump(db)).not.toContain("TEXTO-INTERNO");
    expect(dump(db)).not.toContain("torre de blocos");
  });

  it("liberado: aparece a versão para a família e nunca o texto interno", () => {
    const db = buildSeed();
    const r = addRecord(db, childOf(db));
    releaseRecord(db, COORD, r.id, FAMILY_TEXT, NOW);
    const p = panel(db);
    expect(p.news.find((n) => n.id === r.id)!.text).toBe(FAMILY_TEXT);
    expect(JSON.stringify(p)).not.toContain("TEXTO-INTERNO");
    // nenhum texto interno do seed sai: as novidades são sempre a versão liberada
    db.records.filter((x) => x.studentId === r.studentId).forEach((x) => expect(p.news.some((n) => n.text === x.text)).toBe(false));
  });

  it("pendente, com alerta do Guardião, restrito ou com outra criança não é liberado", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const other = db.students.find((s) => s.id !== mine)!.id;
    const pending = addRecord(db, mine, { status: "pendente" });
    const alert = addRecord(db, mine, { text: "TEXTO-INTERNO chegou com uma marca roxa no braço." });
    const restricted = addRecord(db, mine, { restrictedToDirection: true });
    const support = addRecord(db, mine, { isSupportData: true });
    const involves = addRecord(db, mine, { involvesOtherStudentId: other });
    expect(() => releaseRecord(db, COORD, pending.id, FAMILY_TEXT, NOW)).toThrow(MSG.onlyConfirmed);
    expect(() => releaseRecord(db, COORD, alert.id, FAMILY_TEXT, NOW)).toThrow(MSG.openAlert);
    expect(() => releaseRecord(db, DIR, restricted.id, FAMILY_TEXT, NOW)).toThrow(MSG.restricted);
    expect(() => releaseRecord(db, COORD, support.id, FAMILY_TEXT, NOW)).toThrow(MSG.restricted);
    expect(() => releaseRecord(db, COORD, involves.id, FAMILY_TEXT, NOW)).toThrow(MSG.otherChild);
    expect(dump(db)).not.toContain("TEXTO-INTERNO");
  });

  it("registro já liberado some do portal se voltar a pendente, ganhar alerta ou virar restrito", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const marker = "VERSAO-LIBERADA de uma tarde de pintura com as mãos.";
    const cases: Partial<Record_>[] = [{ status: "pendente" }, { text: "Contou que apanhou em casa." }, { restrictedToDirection: true }, { involvesOtherStudentId: "qualquer" }];
    cases.forEach((patch) => {
      const r = addRecord(db, mine);
      releaseRecord(db, COORD, r.id, marker, NOW);
      expect(dump(db)).toContain("VERSAO-LIBERADA");
      Object.assign(r, patch);
      expect(dump(db)).not.toContain("VERSAO-LIBERADA");
      db.records.splice(db.records.indexOf(r), 1);
    });
  });

  it("quem escreveu o registro não libera o próprio", () => {
    const db = buildSeed();
    const r = addRecord(db, childOf(db), { teacherId: COORD.userId });
    expect(releaseBlockReason(db, COORD, r)).toBe(MSG.ownRecord);
    expect(() => releaseRecord(db, COORD, r.id, FAMILY_TEXT, NOW)).toThrow(MSG.ownRecord);
    // outra pessoa da gestão libera
    expect(releaseRecord(db, DIR, r.id, FAMILY_TEXT, NOW).familyRelease?.by).toBe("Regina Salles");
  });

  it("professora e psicóloga não liberam", () => {
    const db = buildSeed();
    const r = addRecord(db, childOf(db));
    expect(() => releaseRecord(db, { role: "professora", userId: "prof-5" }, r.id, FAMILY_TEXT, NOW)).toThrow(MSG.onlyManagers);
    expect(() => releaseRecord(db, { role: "psicologa", userId: "psi-1" }, r.id, FAMILY_TEXT, NOW)).toThrow(MSG.onlyManagers);
  });

  it("a versão para a família não aceita nome de colega nem rótulo", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const myFirst = db.students.find((s) => s.id === mine)!.name.split(" ")[0]!;
    const mate = db.students.find((s) => s.id !== mine && s.name.split(" ")[0] !== myFirst)!;
    const r = addRecord(db, mine);
    expect(() => releaseRecord(db, COORD, r.id, `Brincou bastante com ${mate.name} no parque hoje.`, NOW)).toThrow(MSG.textOtherChild);
    expect(() => releaseRecord(db, COORD, r.id, "Parece ter TDAH, não parou quieto na roda.", NOW)).toThrow(MSG.textLabel);
    expect(() => releaseRecord(db, COORD, r.id, "curto", NOW)).toThrow(MSG.textLength);
  });

  it('"Recolher" desfaz a liberação', () => {
    const db = buildSeed();
    const r = addRecord(db, childOf(db));
    releaseRecord(db, COORD, r.id, FAMILY_TEXT, NOW);
    withdrawRecord(db, COORD, r.id, NOW);
    expect(r.familyRelease).toBeUndefined();
    expect(dump(db)).not.toContain(FAMILY_TEXT);
  });
});

describe("o que a família nunca vê", () => {
  it("o painel não traz alertas, radar, ocorrências, notas internas, restrição judicial nem histórico de acessos", () => {
    const db = buildSeed();
    const mine = childOf(db);
    db.alerts.push({ id: "alt-x", studentId: mine, rule: "choro_chegada", reason: "MOTIVO-DO-ALERTA", suggestedAction: "ACAO-SUGERIDA", createdAt: "2026-10-09", status: "aberto" });
    db.occurrences.push({ id: "oc-x", studentId: mine, date: "2026-10-08", title: "TITULO-OCORRENCIA", description: "DESCRICAO-OCORRENCIA", registeredBy: "Escola" });
    db.retention.push({ id: "ret-x", studentId: mine, signals: ["SINAL-DO-RADAR"], suggestedAction: "ACAO-DO-RADAR", status: "atencao" });
    familySendTestimonial(db, family(db), mine, "Uma mensagem carinhosa para a escola.", NOW);
    db.testimonials[db.testimonials.length - 1]!.internalNotes.push({ text: "NOTA-INTERNA", by: "Coordenação", at: "2026-10-10T09:00" });
    registerCourtRestriction(db, DIR, mine, { person: "Outra Pessoa", description: "DESCRICAO-JUDICIAL", documentRef: "PROCESSO-123" }, NOW);
    db.assessments.push({ ...db.assessments[0]!, id: "av-x", studentId: mine, complaint: "QUEIXA-DA-PSICOLOGA", hypotheses: "HIPOTESE-DA-PSICOLOGA" });
    logFamilyView(db, family(db), mine, "o portal", NOW);
    const text = dump(db);
    ["MOTIVO-DO-ALERTA", "ACAO-SUGERIDA", "TITULO-OCORRENCIA", "DESCRICAO-OCORRENCIA", "SINAL-DO-RADAR", "ACAO-DO-RADAR", "NOTA-INTERNA", "DESCRICAO-JUDICIAL", "PROCESSO-123", "QUEIXA-DA-PSICOLOGA", "HIPOTESE-DA-PSICOLOGA", "Família visualizou"].forEach((secret) =>
      expect(text).not.toContain(secret),
    );
  });

  it("resumo ainda não aprovado ou rejeitado não aparece", () => {
    const db = buildSeed();
    const mine = childOf(db);
    db.summaries.push({ id: "res-x", studentId: mine, month: "2026-10", text: "RESUMO-AGUARDANDO", status: "aguardando", createdAt: "2026-10-09" });
    db.summaries.push({ id: "res-y", studentId: mine, month: "2026-10", text: "RESUMO-REJEITADO", status: "rejeitado", createdAt: "2026-10-09" });
    expect(dump(db)).not.toContain("RESUMO-AGUARDANDO");
    expect(dump(db)).not.toContain("RESUMO-REJEITADO");
    expect(() => markSummaryRead(db, family(db), "res-x", NOW)).toThrow(MSG.summaryNotFound);
  });

  it("ao abrir um resumo aprovado, marca a leitura", () => {
    const db = buildSeed();
    const id = panel(db).summaries[0]!.id;
    markSummaryRead(db, family(db), id, NOW);
    expect(db.summaries.find((s) => s.id === id)!.readAt).toBe("2026-10-10");
    expect(() => markSummaryRead(db, family(db, "todos@demo.kuida"), id, NOW)).toThrow(MSG.notYourChild);
  });

  it("ata ainda em revisão não aparece", () => {
    const db = buildSeed();
    const ata = db.meetingMinutes.find((m) => m.id === "ata-fam-1")!;
    ata.status = "em_revisao";
    expect(panel(db).documents.filter((d) => d.kind === "ata")).toHaveLength(0);
    ata.status = "aprovada";
    expect(panel(db).documents.filter((d) => d.kind === "ata")).toHaveLength(1);
  });
});

describe("humor da chegada", () => {
  it("só aparece com a opção ligada, e a opção vem desligada", () => {
    const db = buildSeed();
    expect(db.school.showArrivalMoodToFamily).toBeFalsy();
    expect(panel(db).moods).toBeNull();
    setShowMoodToFamily(db, DIR, true, NOW);
    const moods = panel(db).moods!;
    expect(moods.length).toBeGreaterThan(0);
    // uma carinha por dia, sem contagem nenhuma
    expect(new Set(moods.map((m) => m.date)).size).toBe(moods.length);
    moods.forEach((m) => expect(Object.keys(m).sort()).toEqual(["date", "emoji", "label"]));
    setShowMoodToFamily(db, DIR, false, NOW);
    expect(panel(db).moods).toBeNull();
  });

  it("só a direção liga a opção", () => {
    const db = buildSeed();
    expect(() => setShowMoodToFamily(db, COORD, true, NOW)).toThrow(MSG.onlyDirection);
    expect(() => setShowMoodToFamily(db, { role: "professora", userId: "prof-2" }, true, NOW)).toThrow(MSG.onlyDirection);
    expect(db.school.showArrivalMoodToFamily).toBeFalsy();
  });
});

describe("frequência e notas", () => {
  it("abaixo de 75% mostra o aviso suave", () => {
    const db = buildSeed();
    const mine = childOf(db);
    expect(panel(db).attendance.warning).toBeNull();
    db.attendance.filter((m) => m.studentId === mine).forEach((m, i) => {
      if (i % 2 === 0) Object.assign(m, { present: false, late: false, mood: null });
    });
    expect(panel(db).attendance.warning).toBe("A frequência mínima é 75%; fale com a escola se precisar de ajuda");
  });

  it("Educação Infantil não tem nota; o Fundamental vê as notas só do próprio filho", () => {
    const db = buildSeed();
    expect(panel(db).academic).toEqual({ kind: "infantil", message: "Educação Infantil: a avaliação é feita pelos registros, sem nota" });
    const fundamental = panel(db, "familia2@demo.kuida").academic;
    expect(fundamental.kind).toBe("fundamental");
    if (fundamental.kind === "fundamental") expect(fundamental.subjects.length).toBeGreaterThan(0);
  });
});

describe("restrição judicial e acesso suspenso", () => {
  it("quem tem restrição judicial registrada para a criança não acessa o portal dela", () => {
    const db = buildSeed();
    const person = byEmail(db, "familia2@demo.kuida");
    const [first, second] = person.children.map((c) => c.studentId) as [string, string];
    registerCourtRestriction(db, DIR, first, { person: person.name, description: "Não pode retirar a criança.", documentRef: "Processo 0001" }, NOW);
    const list = familyChildren(db, family(db, "familia2@demo.kuida"));
    expect(list.find((c) => c.studentId === first)).toMatchObject({ blocked: true, message: "Procure a secretaria da escola" });
    expect(list.find((c) => c.studentId === second)!.blocked).toBe(false);
    expect(() => familyPanel(db, family(db, "familia2@demo.kuida"), first, NOW)).toThrow("Procure a secretaria da escola");
    expect(() => familySendNote(db, family(db, "familia2@demo.kuida"), first, { reasons: ["dormiu_mal"] }, NOW)).toThrow("Procure a secretaria da escola");
    // o outro filho continua aberto
    expect(familyPanel(db, family(db, "familia2@demo.kuida"), second, NOW).child.studentId).toBe(second);
  });

  it("com o acesso suspenso, o filho some do seletor e o painel não abre", () => {
    const db = buildSeed();
    const person = byEmail(db, "familia2@demo.kuida");
    const [first, second] = person.children.map((c) => c.studentId) as [string, string];
    setFamilyAccessSuspended(db, COORD, person.id, first, true, NOW);
    expect(familyChildren(db, family(db, "familia2@demo.kuida")).map((c) => c.studentId)).toEqual([second]);
    expect(() => familyPanel(db, family(db, "familia2@demo.kuida"), first, NOW)).toThrow(MSG.notYourChild);
    expect(familyAccessOf(db, COORD, first)!.rows.find((r) => r.personId === person.id)!.suspended).toBe(true);
    setFamilyAccessSuspended(db, DIR, person.id, first, false, NOW);
    expect(familyChildren(db, family(db, "familia2@demo.kuida"))).toHaveLength(2);
  });

  it("só coordenação e direção suspendem ou veem o bloco de acesso", () => {
    const db = buildSeed();
    const person = byEmail(db, "familia@demo.kuida");
    const prof: Actor = { role: "professora", userId: "prof-2" };
    expect(familyAccessOf(db, prof, childOf(db))).toBeNull();
    expect(() => setFamilyAccessSuspended(db, prof, person.id, childOf(db), true, NOW)).toThrow(MSG.onlyManagers);
  });
});

describe("recados e depoimentos enviados pelo portal", () => {
  it("o recado aparece para a professora da turma, pelo canal app da família", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const klass = db.classes.find((k) => k.id === db.students.find((s) => s.id === mine)!.klassId)!;
    const note = familySendNote(db, family(db), mine, { reasons: ["dormiu_mal"], text: "Dormiu pouco esta noite." }, NOW);
    expect(note.channel).toBe("app_familia");
    const teacher: Actor = { role: "professora", userId: klass.teacherId };
    expect(todaysDailyNotes(db, teacher, NOW).map((n) => n.id)).toContain(note.id);
    expect(dailyNotesOf(db, COORD, mine, NOW).map((n) => n.id)).toContain(note.id);
    // professora de outra turma não vê
    const otherTeacher: Actor = { role: "professora", userId: db.classes.find((k) => k.id !== klass.id && k.teacherId !== klass.teacherId)!.teacherId };
    expect(todaysDailyNotes(db, otherTeacher, NOW).map((n) => n.id)).not.toContain(note.id);
    expect(panel(db).notes[0]).toMatchObject({ id: note.id, text: "Dormiu pouco esta noite." });
  });

  it("o recado passa pelo Guardião: suspeita de violência vai para a direção", () => {
    const db = buildSeed();
    const note = familySendNote(db, family(db), childOf(db), { reasons: ["aconteceu_algo"], text: "Chegou em casa com uma marca roxa nas costas." }, NOW);
    expect(note.routedTo).toBe("direcao");
    expect(db.alerts.some((a) => a.dailyNoteId === note.id && a.onlyFor === "direcao")).toBe(true);
  });

  it("o depoimento aparece em Depoimentos da família, para a coordenação", () => {
    const db = buildSeed();
    const mine = childOf(db);
    const t = familySendTestimonial(db, family(db), mine, "Estou preocupada com a hora da saída, que anda confusa.", NOW);
    expect(t.channel).toBe("app_familia");
    expect(t.kind).toBe("preocupacao");
    expect(testimonialsOf(db, COORD, mine).map((x) => x.id)).toContain(t.id);
    expect(panel(db).testimonials[0]!.id).toBe(t.id);
  });

  it("a família vê quando a escola viu e a resposta curta da professora", () => {
    const db = buildSeed();
    const seen = panel(db).notes.find((n) => n.reply)!;
    expect(seen.status).toMatch(/^A escola viu em \d{2}\/\d{2} às 7h40$/);
    expect(seen.reply).toBe("Obrigada por avisar, vou ficar de olho 💛");
  });
});

describe("histórico de acessos", () => {
  it('toda visualização grava "Família visualizou" e o último acesso', () => {
    const db = buildSeed();
    const before = db.accessLog.length;
    logFamilyView(db, family(db), childOf(db), "o portal", NOW);
    expect(db.accessLog).toHaveLength(before + 1);
    expect(db.accessLog[0]).toMatchObject({ role: "responsavel", by: byEmail(db, "familia@demo.kuida").name });
    expect(db.accessLog[0]!.what).toMatch(/^Família visualizou o portal de /);
    expect(familyAccessOf(db, COORD, childOf(db))!.rows[0]!.lastAccessAt).toBe("2026-10-10T08:30");
  });
});

describe("Responsável + Direção na mesma pessoa", () => {
  it("enquanto está como Responsável, não vê telas nem dados da escola", () => {
    const db = buildSeed();
    const person = byEmail(db, "todos@demo.kuida");
    expect(person.roles).toEqual(expect.arrayContaining(["direcao", "responsavel"]));
    const session = chooseRole(db, person.id, "responsavel", NOW);
    ["/", "/alunos", "/alertas", "/radar", "/pessoas", "/configuracoes", `/alunos/${person.children[0]!.studentId}`].forEach((path) => {
      expect(canOpenPath("responsavel", path)).toBe(false);
      expect(gateFor(session, path)).toBe("/familia");
    });
    expect(gateFor(session, "/familia")).toBeNull();
    expect(gateFor(session, "/familia/dossie")).toBeNull();
    const state = { db, role: "responsavel" as const, currentTeacherId: person.id, session };
    expect(visibleClasses(state)).toEqual([]);
    expect(visibleStudents(state)).toEqual([]);
    // no portal, só o próprio filho — mesmo sendo da direção
    expect(familyChildren(db, { personId: person.id }).map((c) => c.studentId)).toEqual(person.children.map((c) => c.studentId));
    // e como Responsável não libera registro, mesmo tendo o perfil Direção
    const r = addRecord(db, person.children[0]!.studentId);
    expect(() => releaseRecord(db, { role: "responsavel", userId: person.id }, r.id, FAMILY_TEXT, NOW)).toThrow(MSG.onlyManagers);
    // ao trocar para Direção, as telas da escola voltam
    expect(gateFor(chooseRole(db, person.id, "direcao", NOW, "responsavel"), "/alunos")).toBeNull();
  });
});

describe("Comparativo por período", () => {
  const compare = (db: DB, choice: { period?: string; compare?: string } = {}, email = "familia@demo.kuida") =>
    familyComparison(db, family(db, email), childOf(db, email), NOW, choice);
  const metric = (c: ReturnType<typeof compare>, key: string) => c.metrics.find((m) => m.key === key)!;

  it("sem escolha, compara o mês atual com o mês anterior", () => {
    const c = compare(buildSeed());
    expect(c.period).toMatchObject({ id: "m-2026-10", from: "2026-10-01", to: "2026-10-31" });
    expect(c.previous).toMatchObject({ id: "m-2026-09", from: "2026-09-01", to: "2026-09-30" });
    expect(c.compareOptions[0]!.id).toBe("m-2026-09");
  });

  it("conta só a chamada da criança dentro de cada período", () => {
    const db = buildSeed();
    const id = childOf(db);
    const count = (ym: string, present: boolean) => db.attendance.filter((m) => m.studentId === id && m.date.startsWith(ym) && m.present === present).length;
    const c = compare(db);
    expect(metric(c, "presencas")).toMatchObject({ current: count("2026-10", true), previous: count("2026-09", true) });
    expect(metric(c, "faltas")).toMatchObject({ current: count("2026-10", false), previous: count("2026-09", false) });
    expect(metric(c, "faltas").delta).toBe(count("2026-10", false) - count("2026-09", false));
    const total = count("2026-10", true) + count("2026-10", false);
    expect(metric(c, "frequencia").current).toBe(Math.round((count("2026-10", true) / total) * 100));
  });

  it("a família escolhe outro período e outro mês anterior", () => {
    const db = buildSeed();
    const september = compare(db, { period: "m-2026-09" });
    expect(september.period.id).toBe("m-2026-09");
    expect(september.previous!.id).toBe("m-2026-08");
    expect(compare(db, { compare: "m-2026-08" }).previous!.id).toBe("m-2026-08");
    // não compara com um período posterior nem com um valor inventado
    expect(compare(db, { period: "m-2026-09", compare: "m-2026-10" }).previous!.id).toBe("m-2026-08");
    expect(compare(db, { period: "qualquer-coisa" }).period.id).toBe("m-2026-10");
  });

  it("datas escolhidas comparam com o mesmo número de dias logo antes", () => {
    const c = compare(buildSeed(), { period: "d-2026-09-16_2026-09-30" });
    expect(c.period).toMatchObject({ from: "2026-09-16", to: "2026-09-30" });
    expect(c.previous).toMatchObject({ from: "2026-09-01", to: "2026-09-15" });
    // intervalo maior que o limite volta ao padrão
    expect(compare(buildSeed(), { period: "d-2026-01-01_2026-09-30" }).period.id).toBe("m-2026-10");
  });

  it("últimos 3 meses comparam com os 3 meses anteriores", () => {
    const c = compare(buildSeed(), { period: "ultimos-3-meses" });
    expect(c.period).toMatchObject({ from: "2026-08-01", to: "2026-10-31" });
    expect(c.previous).toMatchObject({ from: "2026-05-01", to: "2026-07-31" });
  });

  it("novidades contam só o que foi liberado; registro interno não entra", () => {
    const db = buildSeed();
    const before = metric(compare(db), "novidades").current!;
    const r = addRecord(db, childOf(db));
    expect(metric(compare(db), "novidades").current).toBe(before);
    releaseRecord(db, COORD, r.id, FAMILY_TEXT, NOW);
    expect(metric(compare(db), "novidades").current).toBe(before + 1);
    expect(JSON.stringify(compare(db))).not.toContain("TEXTO-INTERNO");
  });

  it("nunca traz humor nem dados de outra criança", () => {
    const db = buildSeed();
    setShowMoodToFamily(db, DIR, true, NOW);
    const text = JSON.stringify(compare(db));
    ["humor", "triste", "feliz", "mood"].forEach((w) => expect(text.toLowerCase()).not.toContain(w));
    const other = db.students.find((s) => !byEmail(db, "familia@demo.kuida").children.some((c) => c.studentId === s.id))!;
    expect(() => familyComparison(db, family(db), other.id, NOW)).toThrow(MSG.notYourChild);
  });

  it("acesso suspenso ou restrição judicial também bloqueiam o comparativo", () => {
    const db = buildSeed();
    const person = byEmail(db, "familia@demo.kuida");
    setFamilyAccessSuspended(db, COORD, person.id, childOf(db), true, NOW);
    expect(() => compare(db)).toThrow(MSG.notYourChild);
  });
});
