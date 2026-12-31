import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { commuteReport } from "@/data/commute";
import {
  FAMILY_MSG as MSG,
  PICKUP_WARNING,
  commemorativeOccasion,
  communicationRecipients,
  datesPlanning,
  familyCircleOf,
  familyFormDraft,
  familyTextForDocument,
  logDatesPlanningOpened,
  logFamilyCircleOpened,
  recordFamilySawDocumentUse,
  registerCourtRestriction,
  removeCourtRestriction,
  resolveFamilySuggestion,
  saveFamilyCircleByFamily,
  saveFamilyCircleByOffice,
  suggestFamilyCorrection,
  type FamilyCircleInput,
} from "@/data/familia";
import type { Actor } from "@/data/meetings";
import { buildSeed } from "@/data/seed";
import type { DB } from "@/data/types";

const NOW = new Date(2026, 9, 10, 8, 30);
const MAIO = new Date(2026, 4, 4, 9, 0);

const PROF: Actor = { role: "professora", userId: "prof-2" }; // Infantil 4
const OUTRA_PROF: Actor = { role: "professora", userId: "prof-3" };
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
const PSI: Actor = { role: "psicologa", userId: "psi-1" };

/** Ids fixos do seed (os nomes dos alunos mudam a cada geração; as famílias não). */
const COUPLE = "fam-1";
const TWO_HOMES = "fam-2";
const TWO_MOTHERS = "fam-3";
const RESTRICTION = "fam-4";
const GRANDMA = "fam-5";
const FATHER_DIED = "fam-6";

const seed = () => buildSeed();
const sid = (db: DB, famId: string) => db.familyCircles.find((c) => c.id === famId)!.studentId;
const raw = (db: DB, studentId: string) => db.familyCircles.find((c) => c.studentId === studentId)!;

function input(extra: Partial<FamilyCircleInput> = {}): FamilyCircleInput {
  return {
    livesWith: "Com a mãe e a avó",
    people: [
      { name: "Ana Souza", howChildCalls: "mamãe", relation: "mãe", isLegalGuardian: true, canPickUp: true },
      { name: "Rita Souza", howChildCalls: "vó Rita", relation: "avó", isLegalGuardian: false, canPickUp: false },
    ],
    commemorativeDates: "comemora_normalmente",
    ...extra,
  };
}

describe("dados fictícios", () => {
  it("8 famílias variadas, com as palavras da família e 1 restrição judicial", () => {
    const db = seed();
    expect(db.familyCircles).toHaveLength(11);
    expect(db.familyCircles.filter((c) => c.courtRestriction)).toHaveLength(1);
    expect(raw(db, sid(db, TWO_MOTHERS)).livesWith).toBe("Com as mães, Carla e Renata");
    expect(raw(db, sid(db, GRANDMA)).livesWith).toBe("Com a avó Lúcia");
    expect(raw(db, sid(db, FATHER_DIED)).notesForTeacher).toContain("O pai faleceu em 2024");
    expect(raw(db, sid(db, TWO_HOMES)).custody).toBe("compartilhada");
    // nenhum campo de "tipo de família"
    db.familyCircles.forEach((c) => expect(Object.keys(c)).not.toEqual(expect.arrayContaining(["type", "kind", "category"])));
  });
});

describe("regra 1 — quem preenche", () => {
  it("a família preenche; só quem pode buscar é obrigatório", () => {
    const db = seed();
    const st = db.students.find((s) => !db.familyCircles.some((c) => c.studentId === s.id))!;
    expect(() =>
      saveFamilyCircleByFamily(db, st.id, input({ people: [{ name: "Ana", howChildCalls: "", relation: "", isLegalGuardian: true, canPickUp: false }] }), NOW),
    ).toThrow(MSG.needPickup);
    const c = saveFamilyCircleByFamily(db, st.id, { livesWith: "", people: [{ name: "Ana", howChildCalls: "", relation: "", isLegalGuardian: false, canPickUp: true }], commemorativeDates: "comemora_normalmente" }, NOW);
    expect(c.filledBy).toBe("familia");
    expect(c.people).toHaveLength(1);
  });

  it("recado da família tem no máximo 300 caracteres", () => {
    const db = seed();
    expect(() => saveFamilyCircleByFamily(db, sid(db, COUPLE), input({ notesForTeacher: "a".repeat(301) }), NOW)).toThrow(MSG.longNote);
  });

  it("a professora não edita; só sugere a correção para a coordenação", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    expect(() => saveFamilyCircleByOffice(db, PROF, s, input(), NOW)).toThrow(MSG.teacherCannotEdit);
    expect(() => familyFormDraft(db, PROF, s)).toThrow(MSG.teacherCannotEdit);
    const before = JSON.stringify(raw(db, s).people);
    const sug = suggestFamilyCorrection(db, PROF, s, "A avó também passou a buscar às sextas.", NOW);
    expect(sug.status).toBe("aberta");
    expect(JSON.stringify(raw(db, s).people)).toBe(before);
    expect(familyCircleOf(db, COORD, s)!.suggestions!.some((x) => x.id === sug.id)).toBe(true);
    expect(() => resolveFamilySuggestion(db, PROF, s, sug.id, NOW)).toThrow(MSG.onlyManagementResolves);
    expect(resolveFamilySuggestion(db, COORD, s, sug.id, NOW).status).toBe("resolvida");
  });

  it("professora de outra turma não sugere; coordenação e psicóloga não editam", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    expect(() => suggestFamilyCorrection(db, OUTRA_PROF, s, "Corrigir o nome da avó.", NOW)).toThrow(MSG.onlyClassTeacherSuggests);
    expect(() => saveFamilyCircleByOffice(db, COORD, s, input(), NOW)).toThrow(MSG.onlyOffice);
    expect(() => saveFamilyCircleByOffice(db, PSI, s, input(), NOW)).toThrow(MSG.onlyOffice);
  });

  it("a secretaria/direção preenche e registra a guarda; a família nunca altera guarda nem restrição", () => {
    const db = seed();
    const s = sid(db, RESTRICTION);
    const c = saveFamilyCircleByOffice(db, DIR, sid(db, COUPLE), { ...input(), custody: "compartilhada" }, NOW);
    expect(c.filledBy).toBe("secretaria");
    expect(c.custody).toBe("compartilhada");
    const after = saveFamilyCircleByFamily(db, s, input(), NOW);
    expect(after.custody).toBe("unilateral");
    expect(after.courtRestriction?.documentRef).toBeTruthy();
  });
});

describe("regra 2 — quem vê", () => {
  it("professora da turma vê nomes, como a criança chama, quem busca, datas e a nota", () => {
    const db = seed();
    const v = familyCircleOf(db, PROF, sid(db, TWO_MOTHERS))!;
    expect(v.people.map((p) => p.howChildCalls)).toEqual(["mamãe", "mãe Renata"]);
    expect(v.people.every((p) => p.canPickUp)).toBe(true);
    expect(v.commemorativeDates).toBe("prefere_dia_da_familia");
    expect(v.notesForTeacher).toContain("dois presentes");
    // não recebe contatos, vínculo legal, guarda, histórico nem sugestões
    const json = JSON.stringify(v);
    ["whatsapp", "email", "isLegalGuardian", "relation", "custody", "history", "suggestions", "courtRestriction"].forEach((k) =>
      expect(json).not.toContain(`"${k}"`),
    );
  });

  it("restrição judicial: professora e coordenação veem só o aviso; a direção vê os detalhes", () => {
    const db = seed();
    const s = sid(db, RESTRICTION);
    const secret = raw(db, s).courtRestriction!;
    for (const a of [PROF, COORD]) {
      const v = familyCircleOf(db, a, s)!;
      expect(v.pickupWarning).toBe(true);
      const json = JSON.stringify(v);
      expect(json).not.toContain(secret.documentRef);
      expect(json).not.toContain(secret.description);
      expect(json).not.toContain(secret.person);
    }
    expect(PICKUP_WARNING).toBe("Atenção na saída: confira a lista de quem pode buscar");
    expect(familyCircleOf(db, DIR, s)!.courtRestriction).toEqual(secret);
  });

  it("coordenação e direção veem vínculo, contatos e guarda", () => {
    const db = seed();
    const v = familyCircleOf(db, COORD, sid(db, TWO_HOMES))!;
    expect(v.custody).toBe("compartilhada");
    expect(v.people[0]!.relation).toBe("mãe");
    expect(v.people[0]!.whatsapp).toBeTruthy();
  });

  it("psicóloga e professora de outra turma não veem", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    expect(() => familyCircleOf(db, PSI, s)).toThrow(MSG.noAccess);
    expect(() => familyCircleOf(db, OUTRA_PROF, s)).toThrow(MSG.noAccess);
    expect(() => logFamilyCircleOpened(db, PSI, s, NOW)).toThrow(MSG.noAccess);
  });
});

describe("regra 3 — comunicados", () => {
  it("vão para todas as pessoas com receivesCommunications = true", () => {
    const db = seed();
    const s = sid(db, TWO_HOMES);
    const to = communicationRecipients(db, s).map((p) => p.id);
    expect(to).toEqual(raw(db, s).people.filter((p) => p.receivesCommunications).map((p) => p.id));
    expect(to).toHaveLength(2); // mãe e pai, em casas diferentes
  });

  it("por padrão todo responsável legal recebe, mesmo se a família desmarcar", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    const c = saveFamilyCircleByFamily(
      db,
      s,
      input({
        people: [
          { name: "Ana", howChildCalls: "mamãe", relation: "mãe", isLegalGuardian: true, canPickUp: true },
          { name: "Caio", howChildCalls: "papai", relation: "pai, mora em outra casa", isLegalGuardian: true, canPickUp: false, receivesCommunications: false },
          { name: "Rita", howChildCalls: "vó", relation: "avó", isLegalGuardian: false, canPickUp: true },
        ],
      }),
      NOW,
    );
    expect(c.people.map((p) => p.receivesCommunications)).toEqual([true, true, false]);
  });

  it("só com decisão judicial registrada a direção tira o comunicado de um responsável legal", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    const people = [
      { name: "Ana", howChildCalls: "mamãe", relation: "mãe", isLegalGuardian: true, canPickUp: true },
      { name: "Caio", howChildCalls: "papai", relation: "pai", isLegalGuardian: true, canPickUp: false, receivesCommunications: false },
    ];
    expect(() => saveFamilyCircleByOffice(db, DIR, s, input({ people }), NOW)).toThrow(MSG.guardianAlwaysReceives);
    registerCourtRestriction(db, DIR, s, { person: "Caio", description: "Decisão suspende o envio.", documentRef: "Proc. 1/2026" }, NOW);
    const c = saveFamilyCircleByOffice(db, DIR, s, input({ people }), NOW);
    expect(communicationRecipients(db, s).map((p) => p.name)).toEqual(["Ana"]);
    expect(c.people[1]!.receivesCommunications).toBe(false);
  });
});

describe("regra 4 — sem filtros nem relatórios por tipo de família", () => {
  const SRC = join(process.cwd(), "src");
  /** Os únicos arquivos que podem tocar na família da criança. */
  const ALLOWED = new Set([
    "data/familia.ts",
    // cadastro recebe apenas nomes/contatos por registrySourceRows, nunca composição familiar
    "data/cadastro.ts",
    "test/cadastro-e-trajetoria.test.ts",
    "data/types.ts",
    "data/seed.ts",
    "data/store.ts",
    "components/family/FamilyCircleSection.tsx",
    "routes/alunos.$id.tsx",
    "routes/turmas.tsx",
    "test/familia-da-crianca.test.ts",
    "test/login-e-perfis.test.ts",
    // só registra uma restrição judicial para provar que ela bloqueia o portal da família
    "test/portal-familia.test.ts",
    // idem: prova que a matriz de permissões não derruba a restrição judicial
    "test/permissoes.test.ts",
    // idem: prova que a restrição judicial também bloqueia os indicadores de evolução
    "test/evolucao-portal.test.ts",
  ]);
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
  const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");

  it("nenhuma função de relatório lê FamilyCircle (Deslocamento, Radar, Visão geral, Rodada, MCP…)", () => {
    const offenders = files(SRC)
      .map((p) => relative(SRC, p).replaceAll("\\", "/"))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => /familyCircles|FamilyCircle|data\/familia"|getDatesPlanning|communicationRecipients/.test(read(rel)));
    expect(offenders).toEqual([]);
    // relatórios checados pelo nome, para o teste falhar se alguém mover a lista acima
    ["data/commute.ts", "routes/radar.tsx", "routes/deslocamento.tsx", "routes/index.tsx", "routes/rodada.tsx"].forEach((rel) =>
      expect(read(rel)).not.toMatch(/familyCircles|FamilyCircle/),
    );
  });

  it("o store não lê as famílias diretamente e as telas só usam o componente da ficha e o cartão de datas", () => {
    expect(read("data/store.ts")).not.toContain("familyCircles");
    expect(read("data/seed.ts").match(/familyCircles/g)).toHaveLength(1);
    expect(read("routes/alunos.$id.tsx")).not.toContain("familyCircles");
    expect(read("routes/turmas.tsx")).not.toContain("familyCircles");
  });

  it("o painel de Deslocamento dá o mesmo resultado com ou sem as famílias", () => {
    const db = seed();
    const filters = { days: 40 as const };
    const withFamilies = JSON.stringify(commuteReport(db, DIR, filters));
    db.familyCircles = [];
    expect(JSON.stringify(commuteReport(db, DIR, filters))).toBe(withFamilies);
  });

  it("não existe função que liste ou conte crianças por quem mora com quem, guarda ou pessoas", async () => {
    const api = await import("@/data/familia");
    const names = Object.keys(api).filter((k) => typeof (api as Record<string, unknown>)[k] === "function");
    names.forEach((n) => expect(n).not.toMatch(/report|stat|count|filter|group|byType|byKind|search|list/i));
    const db = seed();
    const plan = datesPlanning(db, PROF, "turma-2", MAIO)!;
    expect(Object.keys(plan).sort()).toEqual(["familyDay", "klassId", "occasion", "talkFirst"]);
  });
});

describe("regra 5 — restrição judicial", () => {
  it("só a direção registra", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    const r = { person: "Tio", description: "Não pode retirar a criança.", documentRef: "Proc. 9/2026" };
    for (const a of [PROF, COORD, PSI]) {
      expect(() => registerCourtRestriction(db, a, s, r, NOW)).toThrow(MSG.onlyDirectionRestriction);
    }
    const c = registerCourtRestriction(db, DIR, s, r, NOW);
    expect(c.courtRestriction).toMatchObject({ ...r, registeredBy: "Regina Salles" });
    expect(() => removeCourtRestriction(db, COORD, s, NOW)).toThrow(MSG.onlyDirectionRestriction);
    expect(removeCourtRestriction(db, DIR, s, NOW).courtRestriction).toBeUndefined();
  });

  it("exige a referência do documento", () => {
    const db = seed();
    expect(() =>
      registerCourtRestriction(db, DIR, sid(db, COUPLE), { person: "Tio", description: "Não pode retirar.", documentRef: "  " }, NOW),
    ).toThrow(MSG.needDocumentRef);
    expect(raw(db, sid(db, COUPLE)).courtRestriction).toBeUndefined();
  });
});

describe("regra 6 — histórico de acesso e de alterações", () => {
  it("toda leitura entra no accessLog", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    const before = db.accessLog.length;
    logFamilyCircleOpened(db, PROF, s, NOW);
    logDatesPlanningOpened(db, PROF, "turma-2", NOW);
    expect(db.accessLog.length).toBe(before + 2);
    expect(db.accessLog[1]!.what).toContain("Abriu a família da criança");
    expect(db.accessLog[1]!.role).toBe("professora");
    expect(db.accessLog[0]!.what).toContain("datas comemorativas");
  });

  it("toda alteração guarda quem mudou e quando", () => {
    const db = seed();
    const s = sid(db, COUPLE);
    const n = raw(db, s).history.length;
    saveFamilyCircleByOffice(db, DIR, s, input(), NOW);
    const c = raw(db, s);
    expect(c.updatedBy).toBe("Regina Salles");
    expect(c.updatedAt).toBe("2026-10-10T08:30");
    expect(c.history).toHaveLength(n + 1);
    expect(c.history[0]).toMatchObject({ by: "Regina Salles", role: "direcao", at: "2026-10-10T08:30" });
    saveFamilyCircleByFamily(db, s, input({ livesWith: "Com a mãe" }), new Date(2026, 9, 11, 19, 0));
    expect(raw(db, s).history[0]).toMatchObject({ by: "Ana Souza", role: "familia", at: "2026-10-11T19:00" });
    registerCourtRestriction(db, DIR, s, { person: "Tio", description: "Não pode retirar.", documentRef: "Proc. 2" }, NOW);
    expect(raw(db, s).history[0]!.what).toBe("Registrou restrição judicial");
  });
});

describe("regra 7 — texto da família fora de documentos", () => {
  it("só entra em documento depois que a família vê; texto novo pede novo aceite", () => {
    const db = seed();
    const s = sid(db, FATHER_DIED);
    expect(() => familyTextForDocument(db, s)).toThrow(MSG.familyMustSeeFirst);
    recordFamilySawDocumentUse(db, s, NOW);
    expect(familyTextForDocument(db, s).notesForTeacher).toContain("O pai faleceu em 2024");
    saveFamilyCircleByFamily(db, s, input({ notesForTeacher: "Texto novo da família." }), new Date(2026, 9, 12, 9, 0));
    expect(() => familyTextForDocument(db, s)).toThrow(MSG.familyMustSeeFirst);
  });

  it("resumos, pareceres, atas e conversas do seed não trazem o texto da família", () => {
    const db = seed();
    const docs = JSON.stringify([db.summaries, db.pareceres, db.meetingMinutes, db.conversations, db.records, db.occurrences]);
    db.familyCircles.forEach((c) => {
      if (c.notesForTeacher) expect(docs).not.toContain(c.notesForTeacher);
      expect(docs).not.toContain(c.livesWith);
    });
  });
});

describe("Turmas → Datas comemorativas", () => {
  it("só aparece em abril/maio e julho/agosto", () => {
    expect(commemorativeOccasion(new Date(2026, 3, 1))).toBe("Dia das Mães");
    expect(commemorativeOccasion(MAIO)).toBe("Dia das Mães");
    expect(commemorativeOccasion(new Date(2026, 6, 15))).toBe("Dia dos Pais");
    expect(commemorativeOccasion(new Date(2026, 7, 31))).toBe("Dia dos Pais");
    expect(commemorativeOccasion(NOW)).toBeNull();
    expect(datesPlanning(seed(), PROF, "turma-2", NOW)).toBeNull();
  });

  it("a professora vê, só da turma dela, quem prefere Dia da Família ou conversar antes", () => {
    const db = seed();
    const plan = datesPlanning(db, PROF, "turma-2", MAIO)!;
    const name = (famId: string) => db.students.find((x) => x.id === sid(db, famId))!.name;
    expect(plan.occasion).toBe("Dia das Mães");
    expect([...plan.familyDay].sort()).toEqual([name(TWO_MOTHERS), name(FATHER_DIED)].sort());
    expect([...plan.talkFirst].sort()).toEqual([name(RESTRICTION), name(GRANDMA)].sort());
    const mine = new Set(db.students.filter((x) => x.klassId === "turma-2").map((x) => x.name));
    [...plan.familyDay, ...plan.talkFirst].forEach((n) => expect(mine.has(n)).toBe(true));
    // nada de quem mora com quem, nota ou restrição
    const json = JSON.stringify(plan);
    db.familyCircles.forEach((c) => expect(json).not.toContain(c.livesWith));
    expect(() => datesPlanning(db, PROF, "turma-3", MAIO)).toThrow(MSG.noAccess);
    expect(() => datesPlanning(db, PSI, "turma-2", MAIO)).toThrow(MSG.noAccess);
  });
});
