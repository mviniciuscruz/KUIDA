import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import * as academico from "@/data/academico";
import {
  ACADEMIC_MSG as MSG,
  SEED_PENDING_CODES,
  academicSettingsView,
  attendanceRate,
  canSeeAcademic,
  confirmSpreadsheet,
  isBelowMinimum,
  linkStudentToCode,
  parseAcademicCsv,
  previewSpreadsheet,
  setAcademicSystem,
  studentAcademicView,
  studentsWithoutLink,
} from "@/data/academico";
import type { Actor } from "@/data/meetings";
import { buildSeed } from "@/data/seed";
import * as store from "@/data/store";
import type { DB, Role } from "@/data/types";

const COORD: Actor = { role: "coordenacao", userId: "coord" };
const DIR: Actor = { role: "direcao", userId: "dir" };
const PROF: Actor = { role: "professora", userId: "prof-2" };
const PSI: Actor = { role: "psicologa", userId: "psi" };
const AT = new Date(2026, 9, 10, 14, 5);

const fresh = (): DB => buildSeed();
const stageOf = (db: DB, studentId: string) =>
  db.classes.find((k) => k.id === db.students.find((s) => s.id === studentId)?.klassId)?.stage;
const fundamental = (db: DB) => db.students.filter((s) => stageOf(db, s.id) === "Ensino Fundamental");
const infantil = (db: DB) => db.students.filter((s) => stageOf(db, s.id) === "Educação Infantil");
const linkedStudent = (db: DB) => {
  const link = db.academicLinks[0];
  if (!link) throw new Error("seed sem vínculos");
  return link;
};

describe("Regra 1 — só coordenação e direção veem", () => {
  it("coordenação e direção podem; professora e psicóloga não", () => {
    expect((["coordenacao", "direcao", "professora", "psicologa"] as Role[]).map((role) => canSeeAcademic({ role }))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });

  it("professora e psicóloga não leem notas, faltas, vínculos nem importações", () => {
    const db = fresh();
    const id = linkedStudent(db).studentId;
    for (const actor of [PROF, PSI]) {
      expect(() => studentAcademicView(db, actor, id)).toThrow(MSG.noAccess);
      expect(() => academicSettingsView(db, actor)).toThrow(MSG.noAccess);
      expect(() => studentsWithoutLink(db, actor)).toThrow(MSG.noAccess);
      expect(() => linkStudentToCode(db, actor, id, "999", AT)).toThrow(MSG.noAccess);
      expect(() => previewSpreadsheet(db, actor, "RA;Disciplina;Etapa;Nota\n1;Arte;1;8")).toThrow(MSG.noAccess);
      expect(() => confirmSpreadsheet(db, actor, "RA;Disciplina;Etapa;Nota\n1;Arte;1;8", AT)).toThrow(MSG.noAccess);
      expect(() => setAcademicSystem(db, actor, "planilha")).toThrow(MSG.noAccess);
    }
    expect(studentAcademicView(db, COORD, id).kind).toBe("fundamental");
    expect(studentAcademicView(db, DIR, id).kind).toBe("fundamental");
  });
});

describe("Regra 2 — ninguém edita nota pelo Kuida", () => {
  const EDIT = /(update|edit|change|save|set|delete|remove|alter|corrig|editar|alterar)\w*(grade|result|nota|absence|falta)/i;

  it("não existe função de alterar resultado nas regras nem na camada usada pelas telas", () => {
    expect(Object.keys(academico).filter((k) => EDIT.test(k))).toEqual([]);
    expect(Object.keys(store).filter((k) => EDIT.test(k))).toEqual([]);
  });

  it("vincular um RA e trocar o sistema não mexem em nenhum resultado", () => {
    const db = fresh();
    const before = JSON.stringify(db.academicResults);
    const free = studentsWithoutLink(db, COORD)[0];
    linkStudentToCode(db, COORD, free!.id, SEED_PENDING_CODES[0]!, AT);
    setAcademicSystem(db, DIR, "sponte");
    expect(JSON.stringify(db.academicResults)).toBe(before);
  });

  it("a tela mostra de onde vem o dado e onde corrigir", () => {
    const db = fresh();
    const view = studentAcademicView(db, COORD, linkedStudent(db).studentId);
    expect(view.kind === "fundamental" && view.sourceLine).toBe(
      "Dados do TOTVS Educacional, atualizados hoje às 2h. Para corrigir uma nota, corrija no sistema da escola.",
    );
  });
});

describe("Regra 3 — vínculo com o RA", () => {
  it("coordenação vincula e a pendência some da lista", () => {
    const db = fresh();
    expect(academicSettingsView(db, COORD).pending.map((p) => p.externalCode)).toEqual(SEED_PENDING_CODES);
    const free = studentsWithoutLink(db, COORD)[0]!;
    linkStudentToCode(db, COORD, free.id, SEED_PENDING_CODES[0]!, AT);
    expect(academicSettingsView(db, COORD).pending.map((p) => p.externalCode)).toEqual(SEED_PENDING_CODES.slice(1));
    expect(studentsWithoutLink(db, COORD).some((s) => s.id === free.id)).toBe(false);
  });

  it("o mesmo RA não fica em dois alunos", () => {
    const db = fresh();
    const taken = linkedStudent(db);
    const free = studentsWithoutLink(db, DIR)[0]!;
    expect(() => linkStudentToCode(db, DIR, free.id, taken.externalCode, AT)).toThrow(MSG.codeTaken);
    expect(() => linkStudentToCode(db, DIR, free.id, ` ${taken.externalCode} `, AT)).toThrow(MSG.codeTaken);
    expect(new Set(db.academicLinks.map((l) => l.externalCode)).size).toBe(db.academicLinks.length);
  });

  it("RA em branco e aluno que já tem RA são recusados", () => {
    const db = fresh();
    expect(() => linkStudentToCode(db, DIR, linkedStudent(db).studentId, "  ", AT)).toThrow(MSG.codeRequired);
    expect(() => linkStudentToCode(db, DIR, linkedStudent(db).studentId, "novo-ra", AT)).toThrow(MSG.studentLinked);
  });
});

describe("Regra 4 — sem ranking", () => {
  const SRC = join(process.cwd(), "src");
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
  const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");

  /** Junta todos os ids de aluno que aparecem num valor devolvido. */
  function studentIdsIn(value: unknown, ids: Set<string>, found = new Set<string>()) {
    if (typeof value === "string") {
      if (ids.has(value)) found.add(value);
    } else if (Array.isArray(value)) value.forEach((v) => studentIdsIn(v, ids, found));
    else if (value && typeof value === "object") Object.values(value).forEach((v) => studentIdsIn(v, ids, found));
    return found;
  }
  const hasGradeOrAbsence = (value: unknown): boolean =>
    Array.isArray(value)
      ? value.some(hasGradeOrAbsence)
      : !!value &&
        typeof value === "object" &&
        (Object.keys(value).some((k) => /^(grade|absences|rate|concept)$/.test(k)) || Object.values(value).some(hasGradeOrAbsence));

  it("nenhuma função devolve nota ou falta de mais de um aluno, muito menos em ordem", () => {
    const db = fresh();
    const ids = new Set(db.students.map((s) => s.id));
    const outputs: unknown[] = [
      academicSettingsView(db, COORD),
      studentsWithoutLink(db, COORD),
      ...fundamental(db).map((s) => studentAcademicView(db, COORD, s.id)),
    ];
    for (const out of outputs) {
      if (hasGradeOrAbsence(out)) expect(studentIdsIn(out, ids).size).toBe(0); // a ficha de um aluno não traz id de ninguém
      else expect(JSON.stringify(out)).not.toMatch(/"(grade|absences|rate)"/);
    }
    // a única lista de alunos (para vincular RA) vem em ordem alfabética e sem nota nem falta
    const names = studentsWithoutLink(db, COORD).map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });

  it("nenhuma função exportada tem nome de ranking e o código não ordena por nota, falta ou frequência", () => {
    const RANK = /rank|ranking|top\d|melhores|piores|classifica|ordenad[oa]sPor|byGrade|byAbsence/i;
    expect(Object.keys(academico).filter((k) => RANK.test(k))).toEqual([]);
    expect(Object.keys(store).filter((k) => RANK.test(k))).toEqual([]);
    const SORT_BY_RESULT = /\.(sort|toSorted)\([^;]*\b(grade|absences|rate|classesGiven|belowMinimum)\b/;
    const offenders = files(SRC)
      .map((p) => relative(SRC, p).replaceAll("\\", "/"))
      .filter((rel) => !rel.startsWith("test/"))
      .filter((rel) => SORT_BY_RESULT.test(read(rel)));
    expect(offenders).toEqual([]);
  });

  it("só as regras, os dados fictícios e a camada local tocam nos resultados", () => {
    const ALLOWED = new Set(["data/academico.ts", "data/seed.ts", "data/store.ts", "data/types.ts"]);
    const offenders = files(SRC)
      .map((p) => relative(SRC, p).replaceAll("\\", "/"))
      .filter((rel) => !rel.startsWith("test/") && !ALLOWED.has(rel))
      .filter((rel) => /academicResults|academicLinks|academicImports/.test(read(rel)));
    expect(offenders).toEqual([]);
    ["routes/radar.tsx", "routes/index.tsx", "routes/mcp.ts", "routes/alertas.tsx", "data/commute.ts"].forEach((rel) =>
      expect(read(rel)).not.toMatch(/academic|academico/i),
    );
  });
});

describe("Regra 5 — frequência e aviso dos 75%", () => {
  it("frequência = (aulas dadas − faltas) / aulas dadas", () => {
    expect(attendanceRate(200, 20)).toBe(90);
    expect(attendanceRate(40, 10)).toBe(75);
    expect(attendanceRate(40, 11)).toBeCloseTo(72.5);
    expect(attendanceRate(0, 0)).toBeNull();
  });

  it("75% exatos não avisam; abaixo disso, avisa", () => {
    expect(isBelowMinimum(75)).toBe(false);
    expect(isBelowMinimum(74.9)).toBe(true);
    expect(isBelowMinimum(null)).toBe(false);
  });

  it("a ficha soma as disciplinas e mostra o aviso", () => {
    const db = fresh();
    const link = linkedStudent(db);
    db.academicResults = [
      { id: "a", studentId: link.studentId, year: 2026, stage: "1º bimestre", subject: "Matemática", grade: 8, absences: 20, classesGiven: 50, source: "totvs_rm", importedAt: "2026-10-10T02:00" },
      { id: "b", studentId: link.studentId, year: 2026, stage: "1º bimestre", subject: "Arte", grade: 9, absences: 10, classesGiven: 50, source: "totvs_rm", importedAt: "2026-10-10T02:00" },
    ];
    const view = studentAcademicView(db, COORD, link.studentId);
    if (view.kind !== "fundamental") throw new Error("esperava Fundamental");
    expect(view.attendance).toMatchObject({ classesGiven: 100, absences: 30, rate: 70, belowMinimum: true });
    expect(view.attendance.warning).toBe("Frequência abaixo do mínimo legal (75%)");
    expect(view.subjects.map((s) => s.subject)).toEqual(["Matemática", "Arte"]); // ordem do currículo, não da nota
  });

  it("os dados fictícios têm exatamente 2 alunos abaixo de 75%", () => {
    const db = fresh();
    const below = db.academicLinks.filter((l) => {
      const v = studentAcademicView(db, DIR, l.studentId);
      return v.kind === "fundamental" && v.attendance.belowMinimum;
    });
    expect(below).toHaveLength(2);
  });
});

describe("Educação Infantil sem nota", () => {
  it("os dados fictícios não têm resultado nem vínculo para a Educação Infantil", () => {
    const db = fresh();
    const kids = new Set(infantil(db).map((s) => s.id));
    expect(kids.size).toBeGreaterThan(0);
    expect(db.academicResults.some((r) => kids.has(r.studentId))).toBe(false);
  });

  it("a ficha do Infantil traz só a frase, sem nota nem falta", () => {
    const db = fresh();
    const kid = infantil(db)[0]!;
    expect(studentAcademicView(db, COORD, kid.id)).toEqual({
      kind: "infantil",
      message: "Na Educação Infantil a avaliação é feita pelos registros, sem nota.",
    });
  });

  it("planilha com nota para aluno do Infantil é recusada", () => {
    const db = fresh();
    const kid = infantil(db)[0]!;
    linkStudentToCode(db, DIR, kid.id, "INF-1", AT);
    const p = previewSpreadsheet(db, DIR, "RA;Disciplina;Etapa;Nota\nINF-1;Arte;1;9");
    expect(p.accepted).toEqual([]);
    expect(p.rejected[0]?.reason).toMatch(/Educação Infantil/);
  });

  it("o Fundamental tem 4 bimestres e 7 disciplinas", () => {
    const db = fresh();
    const view = studentAcademicView(db, COORD, linkedStudent(db).studentId);
    if (view.kind !== "fundamental") throw new Error("esperava Fundamental");
    expect(view.stages).toEqual(["1º bimestre", "2º bimestre", "3º bimestre", "4º bimestre"]);
    expect(view.subjects.map((s) => s.subject)).toEqual([
      "Língua Portuguesa",
      "Matemática",
      "Ciências",
      "História",
      "Geografia",
      "Arte",
      "Educação Física",
    ]);
  });
});

describe("Leitura do CSV", () => {
  it('separador ";" com vírgula decimal', () => {
    const p = parseAcademicCsv("RA;Disciplina;Etapa;Nota;Conceito;Faltas;Aulas dadas\n123;Matemática;1º bimestre;7,5;;2;50\n");
    expect(p.error).toBeNull();
    expect(p.separator).toBe(";");
    expect(p.rows).toEqual([
      { line: 2, externalCode: "123", subject: "Matemática", stage: "1º bimestre", grade: 7.5, absences: 2, classesGiven: 50 },
    ]);
  });

  it('separador "," com vírgula decimal entre aspas e nomes alternativos de coluna', () => {
    const p = parseAcademicCsv('Matrícula,Matéria,Bimestre,Média,Faltas\n123,Ciências,2,"8,25",3\n124,Arte,3,9.5,0\n');
    expect(p.error).toBeNull();
    expect(p.separator).toBe(",");
    expect(p.rows.map((r) => [r.externalCode, r.subject, r.stage, r.grade, r.absences])).toEqual([
      ["123", "Ciências", "2º bimestre", 8.25, 3],
      ["124", "Arte", "3º bimestre", 9.5, 0],
    ]);
  });

  it("coluna obrigatória faltando interrompe a leitura", () => {
    const p = parseAcademicCsv("RA;Etapa;Nota\n123;1;8");
    expect(p.error).toBe("Falta a coluna obrigatória: Disciplina/Matéria.");
    expect(p.rows).toEqual([]);
    expect(parseAcademicCsv("Nota;Faltas\n8;1").error).toMatch(/Faltam as colunas obrigatórias: RA\/Matrícula, Disciplina\/Matéria, Etapa\/Bimestre/);
    expect(parseAcademicCsv("  \n").error).toBe(MSG.emptyFile);
  });

  it("linhas mal formadas são recusadas com o motivo e o número da linha", () => {
    const p = parseAcademicCsv(
      ["RA;Disciplina;Etapa;Nota;Faltas;Aulas dadas", ";Arte;1;8;0;20", "1;Arte;1;onze;0;20", "1;Arte;1;11;0;20", "1;Arte;1;8;30;20", "1;Arte;1;;;", "1;Arte;1;8;1;20"].join("\n"),
    );
    expect(p.rejections.map((r) => [r.line, r.reason])).toEqual([
      [2, "RA em branco"],
      [3, 'Nota "onze" não é um número'],
      [4, "Nota fora da escala (0 a 10)"],
      [5, "Faltas maiores que as aulas dadas"],
      [6, "Linha sem nota, conceito nem faltas"],
    ]);
    expect(p.rows).toHaveLength(1);
  });

  it("a prévia separa o que entra do que é recusado e nada é gravado antes de confirmar", () => {
    const db = fresh();
    setAcademicSystem(db, COORD, "planilha");
    const link = linkedStudent(db);
    const csv = `RA;Disciplina;Etapa;Nota;Faltas;Aulas dadas\n${link.externalCode};Matemática;1º bimestre;9,5;1;50\n0000;Arte;1;8;0;20`;
    const before = JSON.stringify(db.academicResults);
    const p = previewSpreadsheet(db, COORD, csv);
    expect(p.accepted.map((r) => r.grade)).toEqual([9.5]);
    expect(p.rejected).toEqual([{ line: 3, externalCode: "0000", reason: "RA sem aluno vinculado" }]);
    expect(JSON.stringify(db.academicResults)).toBe(before);

    const imp = confirmSpreadsheet(db, COORD, csv, AT);
    expect(imp).toMatchObject({ okCount: 1, rejectedCount: 1, source: "planilha" });
    const view = studentAcademicView(db, COORD, link.studentId);
    if (view.kind !== "fundamental") throw new Error("esperava Fundamental");
    expect(view.subjects.find((s) => s.subject === "Matemática")?.cells[0]?.grade).toBe(9.5);
    expect(academicSettingsView(db, COORD).pending.map((x) => x.externalCode)).toContain("0000");
  });

  it("planilha só é aceita quando a escola usa planilha", () => {
    const db = fresh();
    expect(() => confirmSpreadsheet(db, COORD, "RA;Disciplina;Etapa;Nota\n1;Arte;1;8", AT)).toThrow(MSG.onlySpreadsheet);
  });
});
