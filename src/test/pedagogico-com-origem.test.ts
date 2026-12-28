import { describe, expect, it } from "vitest";
import { HELP_ARTICLES } from "@/data/ajuda";
import { exampleClassAudio, flagRecord, sendClassAudio } from "@/data/audio-turma";
import type { Actor } from "@/data/meetings";
import { OFFLINE_NOTE, flushOffline, queueOffline } from "@/data/offline";
import {
  PEDAGOGY_MSG,
  addHandwritten,
  approvePedagogy,
  buildReport,
  classMap,
  createStory,
  familyPedagogy,
  imageAllowed,
  imageConsentView,
  isUsable,
  keepSentence,
  pedagogyQueue,
  recordFields,
  releasePedagogy,
  removeSentence,
  reportView,
  returnPedagogy,
  setImageConsent,
  setRecordFields,
  staffPortfolio,
  storySources,
  studentStories,
  submitPedagogy,
  suggestFields,
} from "@/data/pedagogico";
import { canOpenPath } from "@/data/pessoas";
import { familyPanel, releaseRecord, withdrawRecord, type FamilyActor } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { EXPERIENCE_FIELDS, type DB, type Record_ } from "@/data/types";

const NOW = new Date(2026, 9, 10, 9, 30);
const LATER = new Date(2026, 9, 10, 11, 0);
const PROF: Actor = { role: "professora", userId: "prof-2" }; // Infantil 4
const OTHER_PROF: Actor = { role: "professora", userId: "prof-3" };
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIRECAO: Actor = { role: "direcao", userId: "dir-1" };
const KLASS = "turma-2";
const json = (v: unknown) => JSON.stringify(v);

/** Uma criança da turma da professora com registros aprovados em outubro. */
function pick(db: DB) {
  const student = db.students.find((s) => s.klassId === KLASS && db.records.filter((r) => r.studentId === s.id && r.date.startsWith("2026-10") && isUsable(r)).length >= 2)!;
  return { student, usable: db.records.filter((r) => r.studentId === student.id && r.date.startsWith("2026-10") && isUsable(r)) };
}
const sentences = (db: DB, id: string) => reportView(db, PROF, id)!.sections.flatMap((s) => s.sentences);

describe("campos de experiência", () => {
  it("são os cinco da BNCC, sem código de habilidade", () => {
    expect(EXPERIENCE_FIELDS.map((f) => f.label)).toEqual([
      "O eu, o outro e o nós",
      "Corpo, gestos e movimentos",
      "Traços, sons, cores e formas",
      "Escuta, fala, pensamento e imaginação",
      "Espaços, tempos, quantidades, relações e transformações",
    ]);
    expect(json(EXPERIENCE_FIELDS)).not.toMatch(/EI0\d|EF0\d/);
  });

  it("sugere por regras de texto e, sem sugestão segura, fica sem campo", () => {
    expect(suggestFields("Dividiu o lanche com a colega.")).toEqual(["eu_outro_nos"]);
    expect(suggestFields("Desenhou a família com giz e pintou com tinta.")).toContain("tracos_sons");
    expect(suggestFields("Chegou cedo hoje.")).toEqual([]);
    const db = buildSeed();
    const r = { klassId: KLASS, text: "Chegou cedo hoje." };
    expect(recordFields(db, r)).toMatchObject({ ids: [], labels: ["Sem campo"], confirmed: false });
  });

  it("some nas turmas do fundamental; no infantil a professora confirma ou troca", () => {
    const db = buildSeed();
    const fund = db.classes.find((k) => k.stage === "Ensino Fundamental")!;
    const fundRecord = db.records.find((r) => r.klassId === fund.id)!;
    expect(recordFields(db, fundRecord)).toBeNull();
    expect(() => setRecordFields(db, COORD, fundRecord.id, ["corpo_gestos"], NOW)).toThrow(PEDAGOGY_MSG.onlyInfantil);
    const { usable } = pick(db);
    setRecordFields(db, PROF, usable[0]!.id, ["corpo_gestos"], NOW);
    expect(recordFields(db, db.records.find((r) => r.id === usable[0]!.id)!)).toMatchObject({ ids: ["corpo_gestos"], confirmed: true });
    expect(() => setRecordFields(db, OTHER_PROF, usable[0]!.id, [], NOW)).toThrow(PEDAGOGY_MSG.noAccess);
  });
});

describe("mapa da turma", () => {
  it("lista as crianças em ordem alfabética, sem nota nem total", () => {
    const db = buildSeed();
    const map = classMap(db, PROF, KLASS, "2026-10");
    const names = map.rows.map((r) => r.name);
    expect(names).toEqual([...names].sort((x, y) => x.localeCompare(y, "pt-BR")));
    expect(names).toHaveLength(db.students.filter((s) => s.klassId === KLASS).length);
    expect(Object.keys(map.rows[0]!).sort()).toEqual(["cells", "name", "studentId"]);
    expect(map.emptyHint).toBe("Que tal observar?");
  });

  it("conta só registros aprovados e permitidos", () => {
    const db = buildSeed();
    const { student, usable } = pick(db);
    setRecordFields(db, PROF, usable[0]!.id, ["corpo_gestos"], NOW);
    const count = () => classMap(db, PROF, KLASS, "2026-10").rows.find((r) => r.studentId === student.id)!.cells.find((c) => c.field === "corpo_gestos")!.count;
    const before = count();
    expect(before).toBeGreaterThan(0);
    flagRecord(db, COORD, usable[0]!.id, { type: "outro", note: "Conferir de novo." }, LATER);
    expect(count()).toBe(before - 1);
  });

  it("professora vê só a própria turma; coordenação e direção, todas; fundamental não tem mapa", () => {
    const db = buildSeed();
    expect(() => classMap(db, OTHER_PROF, KLASS)).toThrow(PEDAGOGY_MSG.noAccess);
    expect(() => classMap(db, { role: "psicologa", userId: db.psychologist.id }, KLASS)).toThrow(PEDAGOGY_MSG.noAccess);
    expect(classMap(db, COORD, KLASS).rows.length).toBeGreaterThan(0);
    expect(classMap(db, DIRECAO, KLASS).rows.length).toBeGreaterThan(0);
    const fund = db.classes.find((k) => k.stage === "Ensino Fundamental")!;
    expect(() => classMap(db, COORD, fund.id)).toThrow(PEDAGOGY_MSG.onlyInfantil);
    expect(canOpenPath("psicologa", "/mapa-turma")).toBe(false);
    expect(canOpenPath("professora", "/mapa-turma")).toBe(true);
  });
});

describe("parecer descritivo com origem", () => {
  it("só usa registro aprovado e permitido da própria criança", () => {
    const db = buildSeed();
    const { student, usable } = pick(db);
    const base: Record_ = { ...usable[0]!, date: "2026-10-05" };
    const extra = (id: string, patch: Partial<Record_>): Record_ => ({ ...base, id, text: `Texto marcador ${id}.`, ...patch });
    db.records.push(
      extra("x-pendente", { status: "pendente" }),
      extra("x-alerta", { guardianAlert: { hits: [{ type: "outro", excerpt: "x" }], status: "aberto", raisedBy: "Guardião", raisedAt: "2026-10-05T10:00" } }),
      extra("x-apoio", { isSupportData: true }),
      extra("x-inclusao", { track: "inclusao" }),
      extra("x-direcao", { restrictedToDirection: true }),
      extra("x-psico", { authorRole: "psicologa" }),
      extra("x-saude", { text: "Tomou o remédio depois do almoço." }),
      extra("x-outra", { studentId: db.students.find((s) => s.id !== student.id)!.id }),
      extra("x-fora", { date: "2026-08-05" }),
      extra("x-ok", {}),
    );
    // registro restrito (suspeita de violência) nem chega a `records`
    sendClassAudio(db, PROF, { klassId: KLASS, text: `${student.name} estava com uma marca roxa no braço.`, source: "texto" }, NOW);
    const rep = buildReport(db, PROF, student.id, "2026-10", NOW);
    const used = rep.sections.flatMap((s) => s.sentences).map((s) => s.recordId);
    expect(used).toContain("x-ok");
    ["x-pendente", "x-alerta", "x-apoio", "x-inclusao", "x-direcao", "x-psico", "x-saude", "x-outra", "x-fora"].forEach((id) => expect(used).not.toContain(id));
    expect(json(rep)).not.toContain("marca roxa");
    used.forEach((id) => {
      const r = db.records.find((x) => x.id === id)!;
      expect(r.studentId).toBe(student.id);
      expect(isUsable(r)).toBe(true);
    });
  });

  it("toda frase gerada tem origem e número; a escrita à mão ganha o selo", () => {
    const db = buildSeed();
    const { student } = pick(db);
    const rep = buildReport(db, PROF, student.id, "2026-10", NOW);
    const generated = sentences(db, rep.id);
    expect(generated.length).toBeGreaterThan(0);
    generated.forEach((s) => {
      expect(s.n).toBeGreaterThan(0);
      expect(s.handwritten).toBe(false);
    });
    const view = reportView(db, PROF, rep.id)!;
    expect(view.origins.map((o) => o.n)).toEqual(generated.map((s) => s.n));
    view.origins.forEach((o) => expect(db.records.find((r) => r.id === o.recordId)!.text).toBe(o.text));
    const key = view.sections[0]!.key;
    addHandwritten(db, PROF, rep.id, key, "Tem pedido para ajudar a guardar os brinquedos.", NOW);
    const mine = sentences(db, rep.id).find((s) => s.handwritten)!;
    expect(mine.n).toBeNull();
    expect(PEDAGOGY_MSG.handwritten).toBe("Escrito pela professora");
    // rótulo não entra nem escrito à mão
    expect(() => addHandwritten(db, PROF, rep.id, key, "Acho que tem autismo, precisa de laudo.", NOW)).toThrow(PEDAGOGY_MSG.label);
  });

  it("falta de registro vira pergunta, não texto inventado", () => {
    const db = buildSeed();
    const { student } = pick(db);
    db.records = db.records.filter((r) => r.studentId !== student.id);
    const rep = buildReport(db, PROF, student.id, "2026-10", NOW);
    const view = reportView(db, PROF, rep.id)!;
    expect(view.sections).toHaveLength(5);
    view.sections.forEach((s) => {
      expect(s.sentences).toEqual([]);
      expect(s.emptyPrompt).toBe("Ainda não há registro sobre isto. O que você observou?");
    });
    expect(() => submitPedagogy(db, PROF, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.emptyReport);
  });

  it("no fundamental organiza por trilha", () => {
    const db = buildSeed();
    const fund = db.classes.find((k) => k.stage === "Ensino Fundamental")!;
    const st = db.students.find((s) => s.klassId === fund.id)!;
    const rep = buildReport(db, COORD, st.id, "periodo", NOW);
    expect(rep.sections.map((s) => s.key)).toEqual(["aprendizagem", "emocional", "comportamental", "social", "casa"]);
  });

  it("registro recolhido, corrigido ou com alerta trava a entrega até resolver", () => {
    const db = buildSeed();
    const { student } = pick(db);
    const rep = buildReport(db, PROF, student.id, "2026-10", NOW);
    submitPedagogy(db, PROF, "parecer", rep.id, NOW);
    approvePedagogy(db, COORD, "parecer", rep.id, NOW);
    const [first, second, third] = rep.sections.flatMap((s) => s.sentences);
    // 1) alerta novo no registro de origem
    flagRecord(db, COORD, first!.recordId!, { type: "outro", note: "Conferir com a professora." }, LATER);
    expect(reportView(db, COORD, rep.id)!.needsReview).toBe(true);
    expect(() => releasePedagogy(db, COORD, "parecer", rep.id, LATER)).toThrow(PEDAGOGY_MSG.needsReviewWhy);
    // a coordenação devolve; a professora tira a frase e o parecer volta a poder seguir
    returnPedagogy(db, COORD, "parecer", rep.id, "Um registro recebeu alerta, reveja.", LATER);
    expect(() => submitPedagogy(db, PROF, "parecer", rep.id, LATER)).toThrow(PEDAGOGY_MSG.needsReviewWhy);
    expect(() => keepSentence(db, PROF, rep.id, first!.id, LATER)).toThrow(PEDAGOGY_MSG.notEligible);
    removeSentence(db, PROF, rep.id, first!.id);
    expect(reportView(db, PROF, rep.id)!.needsReview).toBe(false);
    // 2) registro corrigido depois
    if (second) {
      db.records.find((r) => r.id === second.recordId)!.text += " Depois sorriu.";
      expect(sentences(db, rep.id).find((s) => s.id === second.id)!.issue).toMatch(/corrigido/);
      keepSentence(db, PROF, rep.id, second.id, LATER);
      expect(reportView(db, PROF, rep.id)!.needsReview).toBe(false);
    }
    // 3) registro liberado e depois recolhido da família
    if (third) {
      const r = db.records.find((x) => x.id === third.recordId)!;
      const who = r.teacherId === COORD.userId || r.authorId === COORD.userId ? DIRECAO : COORD;
      releaseRecord(db, who, r.id, "Uma novidade para contar: participou com alegria da proposta.", new Date(2026, 9, 10, 12, 0));
      expect(reportView(db, PROF, rep.id)!.needsReview).toBe(false);
      withdrawRecord(db, who, r.id, new Date(2026, 9, 10, 13, 0));
      expect(sentences(db, rep.id).find((s) => s.id === third.id)!.issue).toMatch(/recolhido/);
      removeSentence(db, PROF, rep.id, third.id);
    }
    submitPedagogy(db, PROF, "parecer", rep.id, LATER);
    approvePedagogy(db, COORD, "parecer", rep.id, LATER);
    releasePedagogy(db, COORD, "parecer", rep.id, LATER);
    expect(reportView(db, COORD, rep.id)!.status).toBe("liberado");
    // se o problema aparece depois da entrega, o parecer sai do portal até resolver
    const remaining = db.descriptiveReports.find((x) => x.id === rep.id)!.sections.flatMap((s) => s.sentences).find((s) => s.recordId);
    if (remaining) {
      expect(familyPedagogy(db, student.id).reports.some((x) => x.id === rep.id)).toBe(true);
      flagRecord(db, COORD, remaining.recordId!, { type: "outro", note: "Conferir de novo." }, LATER);
      expect(familyPedagogy(db, student.id).reports.some((x) => x.id === rep.id)).toBe(false);
    }
  });

  it("segue rascunho → coordenação → família, e a autora não aprova", () => {
    const db = buildSeed();
    const { student } = pick(db);
    const rep = buildReport(db, COORD, student.id, "2026-10", NOW); // a coordenação escreveu este
    expect(() => approvePedagogy(db, DIRECAO, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.notWaiting);
    submitPedagogy(db, COORD, "parecer", rep.id, NOW);
    expect(pedagogyQueue(db, COORD)[0]).toMatchObject({ id: rep.id, approveBlock: PEDAGOGY_MSG.ownWork });
    expect(() => approvePedagogy(db, COORD, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.ownWork);
    expect(() => approvePedagogy(db, PROF, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.onlyManagers);
    expect(() => returnPedagogy(db, DIRECAO, "parecer", rep.id, " ", NOW)).toThrow(PEDAGOGY_MSG.returnComment);
    expect(() => releasePedagogy(db, DIRECAO, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.notApproved);
    approvePedagogy(db, DIRECAO, "parecer", rep.id, NOW);
    expect(() => releasePedagogy(db, COORD, "parecer", rep.id, NOW)).toThrow(PEDAGOGY_MSG.ownWork);
    releasePedagogy(db, DIRECAO, "parecer", rep.id, NOW);
    expect(reportView(db, COORD, rep.id)).toMatchObject({ status: "liberado", canEdit: false });
    // depois de enviado, ninguém altera
    expect(() => removeSentence(db, COORD, rep.id, "qualquer")).toThrow(PEDAGOGY_MSG.notEditable);
    expect(pedagogyQueue(db, PROF)).toEqual([]);
  });

  it("a família não vê números de origem nem o texto interno", () => {
    const db = buildSeed();
    const guardian = db.people.find((p) => p.email === "familia@demo.kuida")!;
    const childId = guardian.children[0]!.studentId;
    const fam: FamilyActor = { personId: guardian.id };
    const klass = db.classes.find((k) => k.id === db.students.find((s) => s.id === childId)!.klassId)!;
    const teacher: Actor = { role: "professora", userId: klass.teacherId };
    const colleague = db.students.find((s) => s.klassId === klass.id && s.id !== childId && s.name.split(" ")[0] !== db.students.find((x) => x.id === childId)!.name.split(" ")[0])!;
    const src = db.records.find((r) => r.studentId === childId && r.date.startsWith("2026-10") && isUsable(r))!;
    src.text = `Montou uma torre de blocos junto com ${colleague.name} e contou até dez.`;
    const rep = buildReport(db, teacher, childId, "2026-10", NOW);
    submitPedagogy(db, teacher, "parecer", rep.id, NOW);
    approvePedagogy(db, COORD, "parecer", rep.id, NOW);
    // antes de liberar, a família não vê
    expect(familyPanel(db, fam, childId, NOW).pedagogy.reports.some((r) => r.id === rep.id)).toBe(false);
    releasePedagogy(db, COORD, "parecer", rep.id, NOW);
    const mine = familyPanel(db, fam, childId, NOW).pedagogy.reports.find((r) => r.id === rep.id)!;
    expect(mine.schoolName).toBe(db.school.name);
    expect(Object.keys(mine).sort()).toEqual(["date", "id", "periodLabel", "schoolName", "sections", "studentName", "title"]);
    mine.sections.forEach((s) => s.sentences.forEach((t) => expect(typeof t).toBe("string")));
    const text = json(mine);
    expect(text).not.toMatch(/recordId|snapshot|origin|authorName/);
    expect(text).not.toContain(colleague.name);
    expect(text).toContain("um colega");
  });
});

describe("mini-histórias e portfólio", () => {
  it("pede de 1 a 5 registros aprovados da criança e troca outras crianças por um colega", () => {
    const db = buildSeed();
    const { student } = pick(db);
    const ids = storySources(db, PROF, student.id).map((s) => s.id);
    const other = db.students.find((s) => s.klassId === KLASS && s.id !== student.id && s.name.split(" ")[0] !== student.name.split(" ")[0])!;
    const input = { studentId: student.id, title: "A torre mais alta", text: `Hoje a torre ficou enorme e ${other.name} ajudou a segurar a base.` };
    expect(() => createStory(db, PROF, { ...input, recordIds: [] }, NOW)).toThrow(PEDAGOGY_MSG.storyRecords);
    expect(() => createStory(db, PROF, { ...input, recordIds: ids.slice(0, 6) }, NOW)).toThrow(ids.length >= 6 ? PEDAGOGY_MSG.storyRecords : PEDAGOGY_MSG.notEligible);
    const foreign = db.records.find((r) => r.studentId === other.id)!;
    expect(() => createStory(db, PROF, { ...input, recordIds: [foreign.id] }, NOW)).toThrow(PEDAGOGY_MSG.notEligible);
    const story = createStory(db, PROF, { ...input, recordIds: ids.slice(0, 2) }, NOW);
    expect(story.text).toContain("um colega");
    expect(story.text).not.toContain(other.name);
    // mesma aprovação do parecer
    submitPedagogy(db, PROF, "historia", story.id, NOW);
    expect(() => approvePedagogy(db, PROF, "historia", story.id, NOW)).toThrow(PEDAGOGY_MSG.onlyManagers);
    approvePedagogy(db, COORD, "historia", story.id, NOW);
    expect(familyPedagogy(db, student.id).portfolio.some((i) => i.id === story.id)).toBe(false);
    releasePedagogy(db, COORD, "historia", story.id, NOW);
    expect(familyPedagogy(db, student.id).portfolio.some((i) => i.id === story.id && i.kind === "historia")).toBe(true);
    // origem com alerta: a história pede revisão e sai do portal
    flagRecord(db, COORD, ids[0]!, { type: "outro", note: "Conferir de novo." }, LATER);
    expect(studentStories(db, PROF, student.id).find((s) => s.id === story.id)!.needsReview).toBe(true);
    expect(familyPedagogy(db, student.id).portfolio.some((i) => i.id === story.id)).toBe(false);
  });

  it("imagem sem autorização não aparece, nem para a família nem para a equipe", () => {
    const db = buildSeed();
    const childId = db.productions[0]!.studentId;
    setImageConsent(db, DIRECAO, childId, true, NOW);
    expect(familyPedagogy(db, childId).portfolio.filter((i) => i.kind === "producao").every((i) => i.illustrationId)).toBe(true);
    setImageConsent(db, DIRECAO, childId, false, NOW);
    expect(imageAllowed(db, childId)).toBe(false);
    const fam = familyPedagogy(db, childId).portfolio;
    expect(fam.filter((i) => i.kind === "producao").length).toBeGreaterThan(0);
    fam.forEach((i) => expect(i.illustrationId).toBeNull());
    expect(json(fam)).not.toMatch(/imageHidden|shared/);
    const klass = db.classes.find((k) => k.id === db.students.find((s) => s.id === childId)!.klassId)!;
    const staff = staffPortfolio(db, { role: "professora", userId: klass.teacherId }, childId);
    staff.filter((i) => i.kind === "producao").forEach((i) => expect(i).toMatchObject({ illustrationId: null, imageHidden: true }));
  });

  it("só a direção registra a autorização e vê quem registrou", () => {
    const db = buildSeed();
    const childId = db.productions[0]!.studentId;
    expect(() => setImageConsent(db, COORD, childId, true, NOW)).toThrow(PEDAGOGY_MSG.onlyDirection);
    expect(imageConsentView(db, DIRECAO, childId)).toMatchObject({ canChange: true, detail: { registeredBy: expect.any(String) } });
    expect(imageConsentView(db, COORD, childId)).toMatchObject({ canChange: false, detail: null });
  });

  it("os exemplos trazem uma criança sem autorização, produções e portfólio liberado", () => {
    const db = buildSeed();
    expect(db.imageConsents.some((c) => !c.authorized)).toBe(true);
    expect(db.imageConsents.some((c) => c.authorized)).toBe(true);
    expect(db.productions.length).toBeGreaterThan(0);
    const guardian = db.people.find((p) => p.email === "familia@demo.kuida")!;
    const panel = familyPanel(db, { personId: guardian.id }, guardian.children[0]!.studentId, NOW);
    expect(panel.pedagogy.portfolio.map((i) => i.kind)).toEqual(expect.arrayContaining(["producao", "novidade"]));
  });
});

describe("sem internet (simulado)", () => {
  it("guarda o envio e manda uma vez só quando a conexão volta", () => {
    const db = buildSeed();
    const item = { id: "fila-1", kind: "audio_turma" as const, label: "Áudio da turma", queuedAt: "2026-10-10T09:30", payload: { actor: PROF, input: { klassId: KLASS, text: exampleClassAudio(db, KLASS).text, source: "exemplo" as const } } };
    db.offline.on = true;
    expect(queueOffline(db, item)).toBe(true);
    expect(queueOffline(db, item)).toBe(false); // o mesmo envio não entra duas vezes
    expect(db.offline.queue).toHaveLength(1);
    expect(db.classAudios).toHaveLength(0);
    const send = (q: typeof item) => sendClassAudio(db, q.payload.actor, q.payload.input, NOW);
    db.offline.on = false;
    expect(flushOffline(db, (q) => send(q as typeof item))).toBe(1);
    expect(flushOffline(db, (q) => send(q as typeof item))).toBe(0);
    expect(db.classAudios).toHaveLength(1);
    expect(db.offline.queue).toEqual([]);
    // nem recolocado na fila ele sai de novo
    expect(queueOffline(db, item)).toBe(false);
    expect(flushOffline(db, (q) => send(q as typeof item))).toBe(0);
    expect(db.classAudios).toHaveLength(1);
  });

  it("um envio que falha continua guardado", () => {
    const db = buildSeed();
    queueOffline(db, { id: "fila-2", kind: "rodada", label: "Rodada", queuedAt: "2026-10-10T09:30", payload: {} });
    expect(flushOffline(db, () => { throw new Error("sem rede"); })).toBe(0);
    expect(db.offline.queue).toHaveLength(1);
  });

  it("mostra o texto combinado sobre o aparelho", () => {
    expect(OFFLINE_NOTE).toBe("No aplicativo real, o que ficar guardado no aparelho será protegido e apagado após o envio.");
  });
});

describe("fechamento", () => {
  it("a Central de ajuda tem artigos das funções novas", () => {
    const ids = HELP_ARTICLES.map((a) => a.id);
    ["campos-de-experiencia", "mapa-da-turma", "parecer-com-origem", "mini-historias", "imagens", "sem-internet"].forEach((id) => expect(ids).toContain(id));
    HELP_ARTICLES.forEach((a) => expect(a.steps.length).toBeGreaterThan(1));
  });

  it("restaurar a demonstração volta ao começo: sem rascunhos e sem fila", () => {
    const db = buildSeed();
    expect(db.offline).toEqual({ on: false, queue: [], sentIds: [] });
    expect(db.descriptiveReports.every((r) => r.status === "liberado")).toBe(true);
    expect(db.miniStories.every((s) => s.status === "liberado")).toBe(true);
  });
});
