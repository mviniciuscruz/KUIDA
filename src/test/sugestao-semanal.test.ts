import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Actor } from "@/data/meetings";
import { PERMISSION_ACTIONS, PERMISSION_MODULES, PERMISSION_MSG, PERMISSION_ROLES, cellState, setPermission } from "@/data/permissoes";
import { accessNotice, canOpenPath } from "@/data/pessoas";
import { familyChildren, familyPanel } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { canSeeWeeklySuggestions, getClassAgreements, getNewSuggestionsCount, getStudentSuggestions, getSuggestionBoard } from "@/data/store";
import {
  DISCARD_REASON_LABEL,
  SIGNAL_LABEL,
  SUGGESTION_FOOTER,
  SUGGESTION_MSG,
  acceptSuggestion,
  adjustSuggestion,
  classAgreements,
  discardSuggestion,
  expireSuggestions,
  guideQuestions,
  markAgreementDone,
  newSuggestionsCount,
  nextFriday,
  studentSuggestions,
  suggestionBoard,
  weekLabel,
  weekOf,
  type AdjustedAction,
} from "@/data/sugestoes";
import type { DB, PermissionOverride, Role } from "@/data/types";

const NOW = new Date(2026, 9, 10, 9, 0); // sábado, 10/10/2026 (relógio da demonstração)
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIRECAO: Actor = { role: "direcao", userId: "dir-1" };
const PROF: Actor = { role: "professora", userId: "prof-2" }; // professora@demo.kuida, Infantil 4
const OTHER_PROF: Actor = { role: "professora", userId: "prof-3" };
const as = (db: DB, role: Role) => ({ db, role, currentTeacherId: "prof-2" });
const firstNew = (db: DB) => db.weeklySuggestions.find((s) => s.status === "nova")!;
const action = (text: string): AdjustedAction => ({ text, forWhom: "professora", dueDate: "2026-10-16" });

describe("dados de exemplo", () => {
  it("traz a semana atual e a anterior, com todas as situações pedidas", () => {
    const db = buildSeed();
    const count = (status: string) => db.weeklySuggestions.filter((s) => s.status === status).length;
    expect(new Set(db.weeklySuggestions.map((s) => s.week))).toEqual(new Set(["2026-10-05", "2026-09-28"]));
    expect(count("nova")).toBeGreaterThanOrEqual(6);
    expect(new Set(db.weeklySuggestions.filter((s) => s.status === "nova").map((s) => s.klassId)).size).toBe(2);
    expect(count("aceita")).toBe(2);
    expect(count("ajustada")).toBe(1);
    expect(count("expirada")).toBe(1);
    const discarded = db.weeklySuggestions.filter((s) => s.status === "descartada");
    expect(discarded).toHaveLength(1);
    expect(DISCARD_REASON_LABEL[discarded[0]!.decision!.reason!]).toBe("Já estamos cuidando");
    const done = db.weeklySuggestions.flatMap((s) => s.agreements).filter((c) => c.doneAt);
    expect(done).toHaveLength(1);
    expect(done[0]!.howItWent).toBeTruthy();
  });

  it("cada sugestão tem 1 a 3 frases vistas, até 3 ações com porquê e fonte, e os registros citados são da própria criança", () => {
    const db = buildSeed();
    db.weeklySuggestions.forEach((s) => {
      expect(s.seen.length).toBeGreaterThanOrEqual(1);
      expect(s.seen.length).toBeLessThanOrEqual(3);
      expect(s.actions.length).toBeGreaterThanOrEqual(1);
      expect(s.actions.length).toBeLessThanOrEqual(3);
      expect(s.question.trim().endsWith("?")).toBe(true);
      expect(weekOf(s.week)).toBe(s.week);
      s.actions.forEach((a) => {
        expect(a.why).toBeTruthy();
        expect(a.source.startsWith("Como apoiar → ") || a.source === "Protocolo Para acolher da escola").toBe(true);
      });
      const cited = s.seen.flatMap((v) => v.recordIds).map((id) => db.records.find((r) => r.id === id));
      cited.forEach((r) => expect(r?.studentId).toBe(s.studentId));
      expect(s.usesPendingRecords).toBe(cited.some((r) => r?.status === "pendente"));
    });
    expect(db.weeklySuggestions.some((s) => s.usesPendingRecords)).toBe(true);
  });

  it("os textos não trazem rótulo, comparação nem as palavras proibidas", () => {
    const db = buildSeed();
    const texts = db.weeklySuggestions.flatMap((s) => [s.question, ...s.seen.map((v) => v.text), ...s.actions.flatMap((a) => [a.text, a.why, a.source]), ...s.agreements.flatMap((c) => [c.text, c.howItWent ?? ""])]);
    const banned = /diagn[oó]stic|risco|gravidade|alerta vermelho|ranking|laudo|transtorno|autis|tdah|hiperativ|pior que|melhor que|os outros colegas|neglig|culpa/i;
    texts.forEach((t) => expect(t).not.toMatch(banned));
    expect(Object.values(SIGNAL_LABEL)).toEqual(["Mesmo tema várias vezes", "Para acolher", "Frequência abaixo de 75%", "Frequência caindo", "Acompanhar combinado"]);
  });

  it("a interface desta função só usa “diagnóstico” no rodapé", () => {
    const files = ["src/components/suggestions/Suggestions.tsx", "src/routes/sugestoes.tsx"].map((f) => readFileSync(f, "utf8")).join("\n");
    expect(files).not.toMatch(/diagn[oó]stic|risco|gravidade|alerta vermelho|ranking/i);
    expect(SUGGESTION_FOOTER).toBe("Sugestões geradas pelo Kuida a partir dos registros. Não são diagnóstico. Uma pessoa decide.");
    expect(Object.values(SUGGESTION_MSG).join(" ")).not.toMatch(/diagn[oó]stic|risco|gravidade|ranking/i);
  });
});

describe("tela Sugestões da semana", () => {
  it("agrupa por turma e ordena pelo nome da criança, nunca por sinal ou quantidade", () => {
    const db = buildSeed();
    const board = suggestionBoard(db, COORD, { tab: "novas" });
    expect(board.week).toBe("2026-10-05"); // a semana mais recente é o padrão
    expect(board.groups.length).toBe(2);
    // turmas na ordem da escola
    const order = db.classes.map((k) => k.id);
    const idx = board.groups.map((g) => order.indexOf(g.klassId));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
    board.groups.forEach((g) => {
      const names = g.items.map((v) => v.studentName);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt-BR")));
      g.items.forEach((v) => expect(v.klassId).toBe(g.klassId));
    });
    // mesmo dando mais sinais e mais registros à última criança, a ordem continua a do nome
    const last = board.groups[0]!.items.at(-1)!;
    const raw = db.weeklySuggestions.find((s) => s.id === last.id)!;
    raw.signals = ["para_acolher", "frequencia_abaixo_75", "frequencia_caindo", "trilha_repetida"];
    const again = suggestionBoard(db, COORD, { tab: "novas" });
    expect(again.groups[0]!.items.map((v) => v.id)).toEqual(board.groups[0]!.items.map((v) => v.id));
    // a visão não carrega nenhum campo de pontuação ou posição
    expect(Object.keys(last).some((k) => /score|pontu|rank|grav|prioridade/i.test(k))).toBe(false);
  });

  it("filtra por semana e turma; semana inválida cai na mais recente; numera os registros em sequência", () => {
    const db = buildSeed();
    expect(suggestionBoard(db, COORD, { tab: "novas", week: "1999-01-04" }).week).toBe("2026-10-05");
    const previous = suggestionBoard(db, DIRECAO, { tab: "expiradas", week: "2026-09-28" });
    expect(previous.counts).toEqual({ novas: 0, decididas: 3, expiradas: 1 });
    const oneClass = suggestionBoard(db, COORD, { tab: "novas", klassId: db.classes[3]!.id });
    expect(oneClass.groups.map((g) => g.klassId)).toEqual([db.classes[3]!.id]);
    const withRecords = suggestionBoard(db, COORD, { tab: "novas" }).groups.flatMap((g) => g.items).find((v) => v.seen.flatMap((x) => x.records).length >= 3)!;
    expect(withRecords.seen.flatMap((x) => x.records).map((r) => r.n)).toEqual(withRecords.seen.flatMap((x) => x.records).map((_, i) => i + 1));
    expect(weekLabel("2026-12-07")).toBe("semana 7 a 11/12");
    expect(weekLabel("2026-09-28")).toBe("semana 28/09 a 2/10");
  });

  it("o número do menu conta as sugestões novas, só para direção e coordenação", () => {
    const db = buildSeed();
    const news = db.weeklySuggestions.filter((s) => s.status === "nova").length;
    expect(getNewSuggestionsCount(as(db, "coordenacao"))).toBe(news);
    expect(getNewSuggestionsCount(as(db, "direcao"))).toBe(news);
    expect(getNewSuggestionsCount(as(db, "professora"))).toBe(0);
    expect(newSuggestionsCount(db, "psicologa")).toBe(0);
    acceptSuggestion(db, COORD, firstNew(db).id, NOW);
    expect(getNewSuggestionsCount(as(db, "coordenacao"))).toBe(news - 1);
  });
});

describe("quem vê", () => {
  it("a professora não abre /sugestoes, nem com a matriz adulterada, e vê o aviso de acesso", () => {
    const db = buildSeed();
    const everything: PermissionOverride[] = PERMISSION_ROLES.flatMap((role) => PERMISSION_MODULES.flatMap((m) => PERMISSION_ACTIONS.map((a) => ({ role, module: m.id, action: a, allowed: true }))));
    expect(canOpenPath("professora", "/sugestoes")).toBe(false);
    expect(canOpenPath("professora", "/sugestoes", { roles: ["professora"], overrides: everything })).toBe(false);
    expect(canOpenPath("psicologa", "/sugestoes", { roles: ["psicologa"], overrides: everything })).toBe(false);
    expect(canOpenPath("responsavel", "/sugestoes")).toBe(false);
    expect(canOpenPath("coordenacao", "/sugestoes")).toBe(true);
    expect(canOpenPath("direcao", "/sugestoes")).toBe(true);
    expect(accessNotice({ personId: "prof-2", role: "professora" }, "/sugestoes")).toEqual({ module: "sugestoes" });
    expect(canSeeWeeklySuggestions(as(db, "professora"))).toBe(false);
    // nem a tela, nem a ficha, nem as regras entregam sugestões à professora
    expect(getSuggestionBoard({ tab: "novas" }, as(db, "professora")).groups).toEqual([]);
    expect(suggestionBoard(db, PROF, { tab: "novas" }).groups).toEqual([]);
    expect(getStudentSuggestions(firstNew(db).studentId, as(db, "professora"))).toEqual([]);
    expect(studentSuggestions(db, PROF, firstNew(db).studentId)).toEqual([]);
    expect(() => acceptSuggestion(db, PROF, firstNew(db).id, NOW)).toThrow(SUGGESTION_MSG.notAllowed);
    expect(() => discardSuggestion(db, PROF, firstNew(db).id, { reason: "outro", text: "teste" }, NOW)).toThrow(SUGGESTION_MSG.notAllowed);
  });

  it("o módulo fica travado na matriz para direção e coordenação", () => {
    const db = buildSeed();
    PERMISSION_ROLES.forEach((role) =>
      (["ver", "editar"] as const).forEach((a) => {
        const cell = cellState(role, "sugestoes", a);
        expect(cell.byDefault).toBe(role === "direcao" || role === "coordenacao");
        expect(cell.lock).toBeTruthy();
      }),
    );
    expect(() => setPermission(db, { roles: ["direcao"], name: "Diretora" }, "professora", "sugestoes", "ver", true, NOW)).toThrow(PERMISSION_MSG.lockSuggestions);
  });

  it("a família não recebe nada desta função", () => {
    const db = buildSeed();
    const marker = "MARCADOR-SUGESTAO";
    db.weeklySuggestions.forEach((s) => {
      s.question = `${marker} ${s.question}`;
      s.seen.forEach((v) => (v.text = `${marker} ${v.text}`));
      s.actions.forEach((a) => (a.text = `${marker} ${a.text}`));
      s.agreements.forEach((c) => (c.text = `${marker} ${c.text}`));
    });
    const ids = new Set(db.weeklySuggestions.flatMap((s) => s.seen.flatMap((v) => v.recordIds)));
    db.records.forEach((r) => {
      if (ids.has(r.id)) r.text = `${marker} ${r.text}`;
    });
    db.people.filter((p) => p.roles.includes("responsavel")).forEach((p) => {
      const actor = { personId: p.id, name: p.name };
      const children = familyChildren(db, actor);
      const dump = JSON.stringify([children, ...children.map((c) => familyPanel(db, actor, c.studentId, NOW))]);
      expect(dump).not.toContain(marker);
      expect(dump).not.toContain("weeklySuggestions");
    });
  });
});

describe("decisões", () => {
  it("aceitar vira combinados com prazo na próxima sexta-feira", () => {
    const db = buildSeed();
    const s = firstNew(db);
    acceptSuggestion(db, COORD, s.id, new Date(2026, 9, 7, 10, 0)); // quarta-feira
    expect(s.status).toBe("aceita");
    expect(s.agreements.map((c) => c.text)).toEqual(s.actions.map((a) => a.text));
    s.agreements.forEach((c) => expect(c.dueDate).toBe("2026-10-09"));
    expect(nextFriday("2026-10-09")).toBe("2026-10-09");
    expect(nextFriday("2026-10-10")).toBe("2026-10-16");
    expect(() => acceptSuggestion(db, COORD, s.id, NOW)).toThrow(SUGGESTION_MSG.alreadyDecided);
  });

  it("ajuste com mais de 3 ações é bloqueado; com nenhuma também", () => {
    const db = buildSeed();
    const s = firstNew(db);
    const four = ["Primeira ação combinada", "Segunda ação combinada", "Terceira ação combinada", "Quarta ação combinada"].map(action);
    expect(() => adjustSuggestion(db, COORD, s.id, four, NOW)).toThrow(SUGGESTION_MSG.maxActions);
    expect(() => adjustSuggestion(db, COORD, s.id, [], NOW)).toThrow(SUGGESTION_MSG.minActions);
    expect(s.status).toBe("nova");
    expect(s.agreements).toEqual([]);
    adjustSuggestion(db, COORD, s.id, four.slice(0, 3), NOW);
    expect(s.status).toBe("ajustada");
    expect(s.agreements).toHaveLength(3);
  });

  it("o ajuste guarda texto, para quem e prazo, e recusa rótulo no texto", () => {
    const db = buildSeed();
    const s = firstNew(db);
    expect(() => adjustSuggestion(db, DIRECAO, s.id, [action("Tratar como criança hiperativa na roda")], NOW)).toThrow(SUGGESTION_MSG.actionLabel);
    expect(() => adjustSuggestion(db, DIRECAO, s.id, [{ ...action("Combinar a função na roda"), dueDate: "" }], NOW)).toThrow(SUGGESTION_MSG.dueDate);
    adjustSuggestion(db, DIRECAO, s.id, [{ text: "  Combinar a função na roda de terça  ", forWhom: "coordenacao", dueDate: "2026-10-14", originalIndex: 0 }], NOW);
    expect(s.agreements).toEqual([{ id: `${s.id}-c1`, text: "Combinar a função na roda de terça", forWhom: "coordenacao", dueDate: "2026-10-14", why: s.actions[0]!.why, source: s.actions[0]!.source }]);
    expect(s.decision?.role).toBe("direcao");
  });

  it("descartar exige motivo; “Outro” exige texto", () => {
    const db = buildSeed();
    const s = firstNew(db);
    expect(() => discardSuggestion(db, COORD, s.id, {}, NOW)).toThrow(SUGGESTION_MSG.reasonRequired);
    expect(() => discardSuggestion(db, COORD, s.id, { reason: "outro", text: " " }, NOW)).toThrow(SUGGESTION_MSG.reasonText);
    expect(s.status).toBe("nova");
    discardSuggestion(db, COORD, s.id, { reason: "nao_faz_sentido" }, NOW);
    expect(s.status).toBe("descartada");
    expect(s.decision?.reason).toBe("nao_faz_sentido");
    expect(s.agreements).toEqual([]);
  });

  it("sugestão sem decisão expira quando a semana seguinte começa", () => {
    const db = buildSeed();
    const news = db.weeklySuggestions.filter((s) => s.status === "nova").length;
    expect(expireSuggestions(db, NOW)).toBe(0); // ainda na mesma semana
    expect(expireSuggestions(db, new Date(2026, 9, 12, 7, 0))).toBe(news); // segunda-feira seguinte
    expect(db.weeklySuggestions.some((s) => s.status === "nova")).toBe(false);
  });
});

describe("combinados na Rodada (professora)", () => {
  it("a professora da demonstração vê só os combinados dela, ainda não feitos, da própria turma", () => {
    const db = buildSeed();
    const klassId = db.classes[1]!.id;
    const mine = classAgreements(db, PROF, klassId);
    expect(mine.length).toBeGreaterThanOrEqual(1);
    mine.forEach((c) => {
      expect(c.forWhom).toBe("professora");
      expect(c.doneAt).toBeUndefined();
      expect(db.students.find((s) => s.id === c.studentId)?.klassId).toBe(klassId);
    });
    expect(getClassAgreements(klassId, as(db, "professora")).map((c) => c.id)).toEqual(mine.map((c) => c.id));
    // outra professora, a psicóloga e outra turma: nada
    expect(classAgreements(db, OTHER_PROF, klassId)).toEqual([]);
    expect(classAgreements(db, { role: "psicologa", userId: db.psychologist.id }, klassId)).toEqual([]);
    expect(classAgreements(db, PROF, db.classes[3]!.id)).toEqual([]);
    // o que a professora recebe não traz sinais nem o que o Kuida viu
    expect(Object.keys(mine[0]!).some((k) => ["signals", "seen", "actions"].includes(k))).toBe(false);
  });

  it("sugestão ainda sem decisão não chega à professora; depois de aceita, chega", () => {
    const db = buildSeed();
    const klassId = db.classes[1]!.id;
    const pending = db.weeklySuggestions.find((s) => s.status === "nova" && s.klassId === klassId && s.actions.some((a) => a.forWhom === "professora"))!;
    const hasGuide = () => guideQuestions(db, PROF, klassId, NOW)[pending.studentId] === pending.question;
    const before = classAgreements(db, PROF, klassId).length;
    expect(classAgreements(db, PROF, klassId).some((c) => c.suggestionId === pending.id)).toBe(false);
    expect(hasGuide()).toBe(false);
    acceptSuggestion(db, COORD, pending.id, NOW);
    expect(classAgreements(db, PROF, klassId).length).toBeGreaterThan(before);
    expect(hasGuide()).toBe(true);
  });

  it("“Feito” guarda o “Como foi?” opcional e só vale para o combinado da própria turma", () => {
    const db = buildSeed();
    const klassId = db.classes[1]!.id;
    const [c] = classAgreements(db, PROF, klassId);
    expect(() => markAgreementDone(db, OTHER_PROF, c!.suggestionId, c!.id, "", NOW)).toThrow(SUGGESTION_MSG.agreementNotYours);
    const done = markAgreementDone(db, PROF, c!.suggestionId, c!.id, "  Ajudou a arrumar a mesa e comeu a fruta.  ", NOW);
    expect(done.doneAt).toBe("2026-10-10T09:00");
    expect(done.howItWent).toBe("Ajudou a arrumar a mesa e comeu a fruta.");
    expect(classAgreements(db, PROF, klassId).some((x) => x.id === c!.id)).toBe(false);
    expect(() => markAgreementDone(db, PROF, c!.suggestionId, c!.id, "", NOW)).toThrow(SUGGESTION_MSG.agreementDone);
    // combinado da coordenação: a professora não marca
    const coordAgreement = db.weeklySuggestions.flatMap((s) => s.agreements.map((a) => ({ s, a }))).find((x) => x.a.forWhom === "coordenacao" && x.s.klassId === klassId && !x.a.doneAt)!;
    expect(() => markAgreementDone(db, PROF, coordAgreement.s.id, coordAgreement.a.id, "", NOW)).toThrow(SUGGESTION_MSG.agreementNotYours);
    expect(markAgreementDone(db, COORD, coordAgreement.s.id, coordAgreement.a.id, "", NOW).howItWent).toBeUndefined();
  });
});
