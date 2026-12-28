import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CLASS_AUDIO_MSG,
  NAMESAKE_ID,
  addCaseNote,
  answerDoubt,
  approveRecord,
  classAudioView,
  closeCase,
  exampleClassAudio,
  flagRecord,
  guardianCheck,
  openDoubts,
  openRestrictedCount,
  pendingRecords,
  resolveRecordAlert,
  restrictedCases,
  restrictedNotices,
  sendClassAudio,
  splitClassAudio,
  suggestFactOnly,
} from "@/data/audio-turma";
import { trailOf } from "@/data/caminho";
import type { Actor } from "@/data/meetings";
import { classPanel, studentYearPanel, teacherPanel } from "@/data/paineis";
import { PERMISSION_MSG, cellState } from "@/data/permissoes";
import { canOpenPath } from "@/data/pessoas";
import { familyPanel, isVisibleToFamily, releaseRecord, type FamilyActor } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { recordsOf, visibleAlerts } from "@/data/store";
import { suggestionBoard } from "@/data/sugestoes";
import type { DB } from "@/data/types";

const NOW = new Date(2026, 9, 10, 9, 30); // relógio da demonstração
const LATER = new Date(2026, 9, 10, 11, 0);
const KLASS = "turma-2";
const PROF: Actor = { role: "professora", userId: "prof-2" }; // professora@demo.kuida
const OTHER_PROF: Actor = { role: "professora", userId: "prof-3" };
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIRECAO: Actor = { role: "direcao", userId: "dir-1" };
const first = (name: string) => name.split(" ")[0]!;
const classOf = (db: DB) => db.students.filter((s) => s.klassId === KLASS);
/** As crianças da turma que dividem o mesmo primeiro nome (o do áudio de exemplo). */
const twins = (db: DB) => {
  const shared = classOf(db).map((s) => first(s.name)).find((n, i, all) => all.indexOf(n) !== i)!;
  return classOf(db).filter((s) => first(s.name) === shared);
};
/** Crianças da turma com primeiro nome único. */
const uniques = (db: DB) => classOf(db).filter((s) => classOf(db).filter((o) => first(o.name) === first(s.name)).length === 1);
const allText = (v: unknown) => JSON.stringify(v);

function sendExample(db: DB) {
  const audio = sendClassAudio(db, PROF, { klassId: KLASS, text: exampleClassAudio(db, KLASS).text, source: "exemplo" }, NOW);
  return { audio, view: classAudioView(db, PROF, audio.id)! };
}

describe("áudio de exemplo", () => {
  it("a turma do exemplo tem duas crianças com o mesmo primeiro nome", () => {
    const db = buildSeed();
    expect(twins(db).length).toBeGreaterThanOrEqual(2);
    expect(NAMESAKE_ID).toBe("al-xara");
    expect(exampleClassAudio(db, KLASS).text).toContain(`${first(twins(db)[0]!.name)} contou uma história`);
  });

  it("separa em quatro trechos: registro, dúvida, registro com alerta e restrito", () => {
    const db = buildSeed();
    const before = db.records.length;
    const { view } = sendExample(db);
    expect(view.durationSec).toBe(52);
    expect(view.segments.map((s) => s.outcome)).toEqual(["registro", "duvida", "registro", "restrito"]);
    expect(db.records.length).toBe(before + 2);
    expect(view.segments[2]!.alerts).toEqual(["Diagnóstico ou rótulo"]);
    db.records.slice(before).forEach((r) => expect(r.status).toBe("pendente"));
  });
});

describe("separação por criança: na dúvida, pergunta", () => {
  it("nome repetido não grava registro e pergunta de qual criança se fala", () => {
    const db = buildSeed();
    const name = first(twins(db)[0]!.name);
    const before = db.records.length;
    sendClassAudio(db, PROF, { klassId: KLASS, text: `${name} contou uma história linda na roda.`, source: "texto" }, NOW);
    expect(db.records.length).toBe(before);
    const [doubt] = openDoubts(db, PROF);
    expect(doubt!.question).toBe(`De qual ${name} você está falando?`);
    expect(doubt!.options.map((o) => o.name).sort()).toEqual(twins(db).map((s) => s.name).sort());
    // a dúvida é só de quem enviou
    expect(openDoubts(db, COORD)).toHaveLength(0);
    expect(openDoubts(db, OTHER_PROF)).toHaveLength(0);
  });

  it("nome completo ou sobrenome resolve a dúvida sem perguntar", () => {
    const db = buildSeed();
    const [a] = twins(db);
    const seg = splitClassAudio(db, PROF, KLASS, `${a!.name} contou uma história linda na roda.`);
    expect(seg[0]).toMatchObject({ kind: "unica", studentId: a!.id });
  });

  it("ignora acentos e maiúsculas e compara palavras inteiras", () => {
    const db = buildSeed();
    const child = uniques(db)[0]!;
    const plain = first(child.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
    expect(splitClassAudio(db, PROF, KLASS, `hoje ${plain} guardou os brinquedos.`)[0]).toMatchObject({ kind: "unica", studentId: child.id });
    // o nome dentro de outra palavra não conta
    expect(splitClassAudio(db, PROF, KLASS, `Hoje x${plain.toLowerCase()}zinho guardou os brinquedos.`)[0]!.kind).not.toBe("unica");
  });

  it("nome fora da turma não grava, mesmo que a criança exista em outra turma", () => {
    const db = buildSeed();
    const outsider = db.students.find((s) => s.klassId !== KLASS && !classOf(db).some((o) => first(o.name) === first(s.name)))!;
    const before = db.records.length;
    sendClassAudio(db, PROF, { klassId: KLASS, text: `Hoje ${first(outsider.name)} guardou os brinquedos sem ajuda.`, source: "texto" }, NOW);
    expect(db.records.length).toBe(before);
    const [doubt] = openDoubts(db, PROF);
    expect(doubt!.kind).toBe("fora_da_turma");
    expect(doubt!.question).toContain(CLASS_AUDIO_MSG.notFoundInClass);
    expect(doubt!.options.every((o) => classOf(db).some((s) => s.id === o.id))).toBe(true);
    // não aceita uma criança de outra turma como resposta
    expect(() => answerDoubt(db, PROF, doubt!.id, outsider.id, NOW)).toThrow(CLASS_AUDIO_MSG.doubtWrongChild);
  });

  it("trecho sem nome não grava e pede para escolher a criança", () => {
    const db = buildSeed();
    const before = db.records.length;
    sendClassAudio(db, PROF, { klassId: KLASS, text: "Hoje guardou os brinquedos sem ajuda.", source: "texto" }, NOW);
    expect(db.records.length).toBe(before);
    expect(openDoubts(db, PROF)[0]!.kind).toBe("sem_nome");
  });

  it("só separa em turma que a pessoa pode ver", () => {
    const db = buildSeed();
    expect(() => sendClassAudio(db, OTHER_PROF, { klassId: KLASS, text: "Hoje todos brincaram no parque.", source: "texto" }, NOW)).toThrow();
    expect(() => sendClassAudio(db, { role: "responsavel", userId: "x" }, { klassId: KLASS, text: "Hoje todos brincaram.", source: "texto" }, NOW)).toThrow();
  });

  it("a resposta à dúvida grava na criança certa, e a dúvida some das perguntas", () => {
    const db = buildSeed();
    const { view } = sendExample(db);
    const doubt = view.segments[1]!.doubt!;
    const chosen = doubt.options[1]!;
    const before = db.records.length;
    answerDoubt(db, PROF, doubt.id, chosen.id, LATER);
    expect(db.records.length).toBe(before + 1);
    const rec = db.records[db.records.length - 1]!;
    expect(rec.studentId).toBe(chosen.id);
    expect(rec.status).toBe("pendente");
    expect(trailOf(rec).map((s) => s.step)).toEqual(["falado", "separado", "em_duvida", "duvida_respondida", "conferido"]);
    expect(openDoubts(db, PROF)).toHaveLength(0);
    expect(() => answerDoubt(db, PROF, doubt.id, chosen.id, LATER)).toThrow(CLASS_AUDIO_MSG.doubtAnswered);
  });

  it("\"Não é nenhuma delas\" descarta o trecho sem gravar", () => {
    const db = buildSeed();
    const { view, audio } = sendExample(db);
    const before = db.records.length;
    answerDoubt(db, PROF, view.segments[1]!.doubt!.id, null, LATER);
    expect(db.records.length).toBe(before);
    expect(classAudioView(db, PROF, audio.id)!.segments[1]!.outcome).toBe("descartado");
  });

  it("só quem enviou responde à dúvida", () => {
    const db = buildSeed();
    const { view } = sendExample(db);
    const doubt = view.segments[1]!.doubt!;
    expect(() => answerDoubt(db, COORD, doubt.id, doubt.options[0]!.id, LATER)).toThrow(CLASS_AUDIO_MSG.doubtNotYours);
  });
});

describe("Guardião com regras fixas", () => {
  it("aponta diagnóstico, saúde, comparação, juízo sobre a família e suspeita de violência", () => {
    const types = (t: string) => guardianCheck(t).map((h) => h.type);
    expect(types("Chorou na chegada, acho que tem autismo.")).toEqual(["diagnostico"]);
    expect(types("Tomou o remédio depois do almoço.")).toEqual(["saude"]);
    expect(types("Escreve pior que os colegas.")).toEqual(["comparacao"]);
    expect(types("A mãe não cuida da lição de casa.")).toEqual(["juizo_familia"]);
    expect(types("Estava com uma marca roxa no braço.")).toEqual(["violencia"]);
    expect(types("Dividiu o lanche com a colega.")).toEqual([]);
  });

  it("sugere manter o fato e tirar o rótulo", () => {
    expect(suggestFactOnly("Bento chorou na chegada, acho que tem autismo.")).toBe("Bento chorou na chegada.");
  });

  it("aprovação com alerta exige texto com o que foi decidido", () => {
    const db = buildSeed();
    sendExample(db);
    const item = pendingRecords(db, COORD).find((r) => r.fromClassAudio && r.alerts.length)!;
    expect(item.suggestion).toMatch(/chorou na chegada\.$/);
    expect(() => approveRecord(db, COORD, item.id, { text: item.suggestion }, LATER)).toThrow(CLASS_AUDIO_MSG.decisionRequired);
    expect(() => approveRecord(db, COORD, item.id, { text: item.suggestion, decision: "  " }, LATER)).toThrow(CLASS_AUDIO_MSG.decisionRequired);
    // o rótulo não pode ficar no texto aprovado
    expect(() => approveRecord(db, COORD, item.id, { decision: "Conversei com a professora." }, LATER)).toThrow(CLASS_AUDIO_MSG.labelInText);
    const rec = approveRecord(db, COORD, item.id, { text: item.suggestion, decision: "Mantive o fato e tirei o rótulo." }, LATER);
    expect(rec.status).toBe("confirmado");
    expect(rec.text).not.toMatch(/autis/i);
    expect(rec.originalText).toMatch(/autis/i);
    expect(rec.guardianAlert).toMatchObject({ status: "resolvido", resolution: { note: "Mantive o fato e tirei o rótulo." } });
    expect(trailOf(rec).map((s) => s.step).slice(-2)).toEqual(["alerta_resolvido", "aprovado"]);
  });

  it("registro sem alerta é aprovado sem texto; professora e psicóloga não aprovam", () => {
    const db = buildSeed();
    sendExample(db);
    const item = pendingRecords(db, COORD).find((r) => r.fromClassAudio && !r.alerts.length)!;
    expect(() => approveRecord(db, OTHER_PROF, item.id, {}, LATER)).toThrow(CLASS_AUDIO_MSG.onlyManagers);
    expect(() => approveRecord(db, { role: "psicologa", userId: db.psychologist.id }, item.id, {}, LATER)).toThrow(CLASS_AUDIO_MSG.onlyManagers);
    expect(pendingRecords(db, PROF)).toHaveLength(0);
    expect(approveRecord(db, COORD, item.id, {}, LATER).status).toBe("confirmado");
  });

  it("quem escreveu não aprova o próprio registro, nem sendo da coordenação", () => {
    const db = buildSeed();
    const child = uniques(db)[0]!;
    sendClassAudio(db, COORD, { klassId: KLASS, text: `${first(child.name)} guardou os brinquedos sem ajuda.`, source: "texto" }, NOW);
    const mine = pendingRecords(db, COORD).find((r) => r.fromClassAudio)!;
    expect(mine.blocked).toBe(CLASS_AUDIO_MSG.ownRecord);
    expect(() => approveRecord(db, COORD, mine.id, {}, LATER)).toThrow(CLASS_AUDIO_MSG.ownRecord);
    expect(approveRecord(db, DIRECAO, mine.id, {}, LATER).status).toBe("confirmado");
  });

  it("a fila vem por turma e pelo nome da criança, sem campo de gravidade", () => {
    const db = buildSeed();
    const [a, b, c] = uniques(db);
    const text = [c!, a!, b!].map((s) => `${first(s.name)} guardou os brinquedos, acho que tem autismo.`).join(" ");
    sendClassAudio(db, PROF, { klassId: KLASS, text, source: "texto" }, NOW);
    const names = pendingRecords(db, COORD).map((r) => r.studentName);
    expect(names).toEqual([...names].sort((x, y) => x.localeCompare(y, "pt-BR")));
    expect(Object.keys(pendingRecords(db, COORD)[0]!)).not.toEqual(expect.arrayContaining(["score", "severity", "gravidade"]));
  });
});

describe("suspeita de violência fica restrita", () => {
  const setup = () => {
    const db = buildSeed();
    const { view, audio } = sendExample(db);
    const seg = view.segments[3]!;
    return { db, audio, studentId: seg.studentId!, phrase: "marca roxa" };
  };

  it("só a direção e quem relatou enxergam", () => {
    const { db, studentId, phrase } = setup();
    expect(restrictedCases(db, DIRECAO)).toHaveLength(1);
    expect(restrictedCases(db, DIRECAO)[0]).toMatchObject({ studentId, reporterName: expect.any(String), status: "aberto" });
    expect(restrictedCases(db, DIRECAO)[0]!.text).toContain(phrase);
    expect(openRestrictedCount(db, DIRECAO)).toBe(1);
    // autora: vê só o próprio relato, na ficha
    expect(restrictedNotices(db, PROF, studentId)[0]!.text).toContain(phrase);
    // os outros perfis: nada
    [COORD, OTHER_PROF, { role: "psicologa", userId: db.psychologist.id } as Actor].forEach((a) => {
      expect(restrictedCases(db, a)).toHaveLength(0);
      expect(openRestrictedCount(db, a)).toBe(0);
      expect(restrictedNotices(db, a, studentId)).toHaveLength(0);
    });
  });

  it("não entra na fila da coordenação, na ficha, na busca, nos painéis, nas sugestões nem nos alertas", () => {
    const { db, studentId, phrase } = setup();
    // fila e ficha/busca: o registro nem existe em `records`
    expect(allText(pendingRecords(db, COORD))).not.toContain(phrase);
    expect(allText(db.records)).not.toContain(phrase);
    (["coordenacao", "direcao", "professora", "psicologa"] as const).forEach((role) => {
      expect(allText(recordsOf({ db, role, currentTeacherId: "prof-2" }, studentId))).not.toContain(phrase);
      expect(allText(visibleAlerts({ db, role, currentTeacherId: "prof-2" }))).not.toContain(phrase);
    });
    // painéis: mesmos números com e sem o caso restrito
    const clean = buildSeed();
    const dirty = structuredClone(clean);
    const sample = exampleClassAudio(clean, KLASS).text;
    sendClassAudio(clean, PROF, { klassId: KLASS, text: sample.split(" E ")[0]!, source: "exemplo" }, NOW);
    sendClassAudio(dirty, PROF, { klassId: KLASS, text: sample, source: "exemplo" }, NOW);
    const count = (d: DB) => classPanel(d, COORD, { period: "30d" }, "2026-10-10").cards.map((c) => c.records);
    expect(count(dirty)).toEqual(count(clean));
    expect(allText(classPanel(db, COORD, { period: "30d" }, "2026-10-10"))).not.toContain(phrase);
    expect(allText(teacherPanel(db, COORD, { period: "30d" }, "2026-10-10"))).not.toContain(phrase);
    expect(allText(studentYearPanel(db, COORD, studentId, 2026, "2026-10-10"))).not.toContain(phrase);
    // sugestões
    (["novas", "decididas", "expiradas"] as const).forEach((tab) => expect(allText(suggestionBoard(db, COORD, { tab }))).not.toContain(phrase));
  });

  it("a família não vê nada do trecho restrito", () => {
    const db = buildSeed();
    const guardian = db.people.find((p) => p.email === "familia@demo.kuida")!;
    const child = db.students.find((s) => s.id === guardian.children[0]!.studentId)!;
    const fam: FamilyActor = { personId: guardian.id };
    const teacher = db.classes.find((k) => k.id === child.klassId)!.teacherId;
    sendClassAudio(db, { role: "professora", userId: teacher }, { klassId: child.klassId, text: `${child.name} estava com uma marca roxa no braço.`, source: "texto" }, NOW);
    expect(restrictedCases(db, DIRECAO)[0]!.studentId).toBe(child.id);
    expect(allText(familyPanel(db, fam, child.id, NOW))).not.toContain("marca roxa");
  });

  it("dúvida de nome com suspeita de violência avisa a direção na hora, sem gravar em ficha", () => {
    const db = buildSeed();
    const name = first(twins(db)[0]!.name);
    const before = db.records.length;
    const audio = sendClassAudio(db, PROF, { klassId: KLASS, text: `${name} estava com uma marca roxa no braço.`, source: "texto" }, NOW);
    expect(db.records.length).toBe(before);
    const [item] = restrictedCases(db, DIRECAO);
    expect(item).toMatchObject({ studentId: null, waitingAnswer: true });
    expect(item!.text).toContain("marca roxa");
    expect(item!.possibleNames.sort()).toEqual(twins(db).map((s) => s.name).sort());
    twins(db).forEach((s) => {
      expect(restrictedNotices(db, DIRECAO, s.id)).toHaveLength(0);
      expect(restrictedNotices(db, PROF, s.id)).toHaveLength(0);
    });
    // a professora confirma: o caso ganha a criança, e continua fora de `records`
    const doubt = openDoubts(db, PROF)[0]!;
    expect(doubt.restricted).toBe(true);
    const chosen = doubt.options[0]!;
    expect(answerDoubt(db, PROF, doubt.id, chosen.id, LATER)).toEqual({ restricted: true, studentId: chosen.id });
    expect(db.records.length).toBe(before);
    expect(restrictedCases(db, DIRECAO)[0]).toMatchObject({ studentId: chosen.id, waitingAnswer: false });
    expect(classAudioView(db, PROF, audio.id)!.segments[0]!.outcome).toBe("restrito");
  });

  it("a direção anota a providência e só então encerra; ninguém mais conduz", () => {
    const { db } = setup();
    const id = restrictedCases(db, DIRECAO)[0]!.id;
    expect(() => addCaseNote(db, COORD, id, "Liguei para a família.", LATER)).toThrow(CLASS_AUDIO_MSG.onlyDirection);
    expect(() => closeCase(db, DIRECAO, id, LATER)).toThrow(CLASS_AUDIO_MSG.caseCloseNeedsNote);
    addCaseNote(db, DIRECAO, id, "Conversei com a professora e acionei a rede de proteção.", LATER);
    closeCase(db, DIRECAO, id, LATER);
    const item = restrictedCases(db, DIRECAO)[0]!;
    expect(item.status).toBe("encerrado");
    expect(item.trail.map((s) => s.step)).toEqual(["falado", "separado", "restrito", "providencia", "encerrado"]);
    expect(db.accessLog.some((l) => l.what.includes("caso restrito"))).toBe(true);
  });

  it("a tela da direção é travada na matriz e fechada para os outros perfis", () => {
    (["coordenacao", "professora", "psicologa", "responsavel"] as const).forEach((role) => {
      expect(canOpenPath(role, "/casos-restritos")).toBe(false);
      expect(cellState(role, "casos_restritos", "ver").lock).toBeTruthy();
    });
    expect(canOpenPath("direcao", "/casos-restritos")).toBe(true);
    expect(cellState("direcao", "casos_restritos", "ver").lock).toBe(PERMISSION_MSG.lockRestricted);
    expect(canOpenPath("professora", "/audio-turma")).toBe(true);
    expect(canOpenPath("psicologa", "/audio-turma")).toBe(false);
    expect(canOpenPath("responsavel", "/audio-turma")).toBe(false);
  });
});

describe("recolhimento automático", () => {
  const released = (db: DB) => {
    const guardian = db.people.find((p) => p.email === "familia@demo.kuida")!;
    const childId = guardian.children[0]!.studentId;
    const fam: FamilyActor = { personId: guardian.id };
    const record = db.records.find((r) => r.studentId === childId && isVisibleToFamily(db, r))!;
    return { fam, childId, record };
  };

  it("alerta novo tira o texto do portal na hora, sem mostrar o motivo à família", () => {
    const db = buildSeed();
    const { fam, childId, record } = released(db);
    const text = record.familyRelease!.text;
    expect(allText(familyPanel(db, fam, childId, NOW))).toContain(text);
    const res = flagRecord(db, COORD, record.id, { type: "outro", note: "Conferir com a professora antes de seguir." }, LATER);
    expect(res).toEqual({ restricted: false, withdrawn: true });
    const panel = allText(familyPanel(db, fam, childId, LATER));
    expect(panel).not.toContain(text);
    expect(panel).not.toContain("Conferir com a professora");
    expect(panel).not.toMatch(/recolhid|alerta novo/i);
    const after = db.records.find((r) => r.id === record.id)!;
    expect(after.familyRelease).toBeUndefined();
    expect(after.familyWithdrawal).toMatchObject({ at: "2026-10-10T11:00", reason: "alerta novo" });
    expect(trailOf(after).map((s) => s.step).slice(-2)).toEqual(["alerta", "recolhido"]);
  });

  it("para liberar de novo é preciso resolver o alerta por escrito", () => {
    const db = buildSeed();
    const { record } = released(db);
    const text = record.familyRelease!.text;
    flagRecord(db, COORD, record.id, { type: "outro", note: "Conferir com a professora antes de seguir." }, LATER);
    const releaser: Actor = record.teacherId === COORD.userId || record.authorId === COORD.userId ? DIRECAO : COORD;
    expect(() => releaseRecord(db, releaser, record.id, text, LATER)).toThrow(/alerta/i);
    expect(() => resolveRecordAlert(db, releaser, record.id, " ", LATER)).toThrow(CLASS_AUDIO_MSG.resolveNote);
    resolveRecordAlert(db, releaser, record.id, "Conferido: o texto está correto.", LATER);
    releaseRecord(db, releaser, record.id, text, LATER);
    expect(isVisibleToFamily(db, db.records.find((r) => r.id === record.id)!)).toBe(true);
  });

  it("suspeita de violência marcada pela equipe recolhe e tira o registro da ficha", () => {
    const db = buildSeed();
    const { fam, childId, record } = released(db);
    const text = record.familyRelease!.text;
    expect(flagRecord(db, COORD, record.id, { type: "violencia", note: "A criança contou algo que preocupa." }, LATER)).toEqual({ restricted: true, withdrawn: true });
    expect(db.records.some((r) => r.id === record.id)).toBe(false);
    expect(text).toBeTruthy();
    expect(familyPanel(db, fam, childId, LATER).news.some((n) => n.id === record.id)).toBe(false);
    expect(restrictedCases(db, DIRECAO)[0]).toMatchObject({ studentId: childId });
    expect(restrictedCases(db, DIRECAO)[0]!.trail.map((s) => s.step).slice(-3)).toEqual(["alerta", "recolhido", "restrito"]);
  });

  it("só a coordenação e a direção marcam alerta, e sempre com o motivo escrito", () => {
    const db = buildSeed();
    const { record } = released(db);
    expect(() => flagRecord(db, PROF, record.id, { type: "outro", note: "Conferir de novo." }, LATER)).toThrow(CLASS_AUDIO_MSG.onlyManagers);
    expect(() => flagRecord(db, COORD, record.id, { type: "outro", note: "" }, LATER)).toThrow(CLASS_AUDIO_MSG.flagNote);
  });
});

describe("caminho do registro e sigilo dos dados", () => {
  it("mostra Falado → Separado → Conferido → Aprovado → Liberado com quem fez e quando", () => {
    const db = buildSeed();
    sendExample(db);
    const item = pendingRecords(db, COORD).find((r) => r.fromClassAudio && !r.alerts.length)!;
    approveRecord(db, COORD, item.id, {}, LATER);
    releaseRecord(db, DIRECAO, item.id, "Uma novidade para contar: dividiu o lanche com muito carinho.", LATER);
    const steps = trailOf(db.records.find((r) => r.id === item.id)!);
    expect(steps.map((s) => s.step)).toEqual(["falado", "separado", "conferido", "aprovado", "liberado"]);
    steps.forEach((s) => {
      expect(s.by).toBeTruthy();
      expect(s.at).toMatch(/^2026-10-10T/);
    });
  });

  it("registro antigo também tem caminho", () => {
    const db = buildSeed();
    expect(trailOf(db.records[0]!).length).toBeGreaterThan(0);
  });

  it("dados novos começam vazios (restaurar a demonstração limpa tudo)", () => {
    const db = buildSeed();
    expect(db.classAudios).toEqual([]);
    expect(db.classAudioDoubts).toEqual([]);
    expect(db.restrictedCases).toEqual([]);
  });

  it("só audio-turma.ts (e seed/store, para as listas vazias) toca nos áudios, dúvidas e casos restritos", () => {
    const allowed = ["src/data/audio-turma.ts", "src/data/seed.ts", "src/data/types.ts"];
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
    const offenders = walk("src")
      .filter((p) => !p.startsWith("src/test") && !allowed.includes(p))
      .filter((p) => /\.(classAudios|classAudioDoubts|restrictedCases)\b/.test(readFileSync(p, "utf8")));
    expect(offenders).toEqual([]);
  });
});
