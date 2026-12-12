// Notas e faltas: regras puras, sem UI.
// O sistema acadêmico da escola (TOTVS Educacional RM, Sponte, Lyceum ou planilha) é o dono
// das notas e faltas. O Kuida guarda uma cópia SÓ PARA LEITURA: aqui não existe função que
// altere um resultado, e nenhuma função devolve alunos ordenados por nota ou por falta.
// Banco real: tabelas `academico_fontes`, `academico_vinculos`, `academico_resultados` e
// `academico_importacoes`; a importação roda no n8n e só coordenação e direção leem (RLS).
import { DEMO_TODAY } from "./depoimentos";
import type { Actor } from "./meetings";
import {
  ACADEMIC_SYSTEM_LABEL,
  type AcademicImport,
  type AcademicLink,
  type AcademicRejection,
  type AcademicResult,
  type AcademicSource,
  type AcademicSystem,
  type DB,
  type Klass,
  type Role,
  type Student,
} from "./types";

/** Frequência mínima legal (LDB): 75% das aulas dadas. */
export const MIN_ATTENDANCE = 75;
export const ACADEMIC_YEAR = 2026;
export const STAGES = ["1º bimestre", "2º bimestre", "3º bimestre", "4º bimestre"] as const;
export const SUBJECTS = [
  "Língua Portuguesa",
  "Matemática",
  "Ciências",
  "História",
  "Geografia",
  "Arte",
  "Educação Física",
] as const;

export const ACADEMIC_MSG = {
  noAccess: "Só a coordenação e a direção veem notas, faltas, vínculos e importações.",
  studentNotFound: "Aluno não encontrado.",
  codeRequired: "Informe o RA ou a matrícula.",
  codeTaken: "Este RA já está vinculado a outro aluno. O mesmo RA não pode ficar em dois alunos.",
  studentLinked: "Este aluno já está vinculado a outro RA.",
  belowMinimum: "Frequência abaixo do mínimo legal (75%)",
  infantil: "Na Educação Infantil a avaliação é feita pelos registros, sem nota.",
  fixAtSource: "Para corrigir uma nota, corrija no sistema da escola.",
  onlySpreadsheet: "O envio de planilha só vale quando a escola usa planilha como sistema acadêmico.",
  emptyFile: "A planilha está vazia.",
  unlinkedCode: "RA sem aluno vinculado",
} as const;

type AcademicDb = Pick<
  DB,
  "students" | "classes" | "teachers" | "academicSources" | "academicLinks" | "academicResults" | "academicImports"
>;

export function canSeeAcademic(a: { role: Role }) {
  return a.role === "coordenacao" || a.role === "direcao";
}

function assertAccess(a: { role: Role }) {
  if (!canSeeAcademic(a)) throw new Error(ACADEMIC_MSG.noAccess);
}

const pad = (n: number) => String(n).padStart(2, "0");
/** ISO local sem fuso, igual no servidor e no navegador. */
export function academicStamp(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "hoje às 2h", "hoje às 14h05" ou "em 09/10/2026 às 2h" (só corta o texto). */
export function formatSync(iso: string | null, today: string = DEMO_TODAY) {
  if (!iso) return "ainda não sincronizado";
  const date = iso.slice(0, 10);
  const h = Number(iso.slice(11, 13));
  const min = iso.slice(14, 16);
  const hour = `${h}h${min && min !== "00" ? min : ""}`;
  if (date === today) return `hoje às ${hour}`;
  const [y, m, d] = date.split("-");
  return `em ${d}/${m}/${y} às ${hour}`;
}

export function activeSource(db: Pick<DB, "academicSources">): AcademicSource | null {
  return db.academicSources.find((s) => s.active) ?? null;
}

/**
 * Regra 5: frequência = (aulas dadas − faltas) / aulas dadas, em %.
 * null quando não há aulas dadas (nada a calcular).
 */
export function attendanceRate(classesGiven: number, absences: number): number | null {
  if (!(classesGiven > 0)) return null;
  return ((classesGiven - absences) / classesGiven) * 100;
}

export function isBelowMinimum(rate: number | null) {
  return rate !== null && rate < MIN_ATTENDANCE;
}

export interface AcademicCell {
  stage: string;
  grade?: number;
  concept?: string;
  absences?: number;
  classesGiven?: number;
}

export interface AcademicAttendance {
  classesGiven: number;
  absences: number;
  /** % de frequência; null sem aulas dadas */
  rate: number | null;
  belowMinimum: boolean;
  /** "Frequência abaixo do mínimo legal (75%)" quando for o caso */
  warning: string | null;
}

export type StudentAcademicView =
  /** Educação Infantil: sem nota, só a frase. */
  | { kind: "infantil"; message: string }
  | {
      kind: "fundamental";
      externalCode: string | null;
      year: number;
      stages: string[];
      /** disciplinas na ordem do currículo (nunca por nota) */
      subjects: { subject: string; cells: AcademicCell[] }[];
      attendance: AcademicAttendance;
      gradeScaleMax: number;
      /** "Dados do TOTVS Educacional, atualizados hoje às 2h. Para corrigir uma nota, corrija no sistema da escola." */
      sourceLine: string;
    };

function isInfantil(db: Pick<DB, "classes">, student: Pick<Student, "klassId">) {
  return db.classes.find((k) => k.id === student.klassId)?.stage === "Educação Infantil";
}

const curriculumOrder = (subject: string) => {
  const i = (SUBJECTS as readonly string[]).indexOf(subject);
  return i === -1 ? SUBJECTS.length : i;
};

/**
 * Notas e faltas de UM aluno (regra 1: só coordenação e direção).
 * Banco real: SELECT em `academico_resultados` WHERE aluno = $1 — a RLS recusa os outros perfis.
 */
export function studentAcademicView(db: AcademicDb, actor: { role: Role }, studentId: string, today: string = DEMO_TODAY): StudentAcademicView {
  assertAccess(actor);
  return buildStudentView(db, studentId, today);
}

/**
 * Portal da família: as notas e faltas de UM filho. Só é chamada por portal.ts, depois de
 * conferir que a criança é do responsável logado.
 * Banco real: parte da função `familia_painel(aluno)`; o responsável não lê `academico_resultados`.
 */
export function familyAcademicView(db: AcademicDb, studentId: string, today: string = DEMO_TODAY): StudentAcademicView {
  return buildStudentView(db, studentId, today);
}

/**
 * Painéis (só coordenação e direção): média das notas de UMA turma no ano; null na Educação
 * Infantil ou sem notas. Devolve um número só, nunca uma lista de alunos.
 * Banco real: `painel_turma_media(turma)`.
 */
export function averageGradeOfClass(db: AcademicDb, actor: { role: Role }, klassId: string): number | null {
  assertAccess(actor);
  const ids = new Set(db.students.filter((s) => s.klassId === klassId).map((s) => s.id));
  const grades = db.academicResults.flatMap((r) => (ids.has(r.studentId) && typeof r.grade === "number" ? [r.grade] : []));
  return grades.length ? Math.round((grades.reduce((n, g) => n + g, 0) / grades.length) * 10) / 10 : null;
}

/** Painel do aluno: média das disciplinas em cada etapa do ano, na ordem das etapas. */
export function studentStageAverages(db: AcademicDb, actor: { role: Role }, studentId: string, year: number): { stage: string; average: number }[] {
  assertAccess(actor);
  return STAGES.flatMap((stage) => {
    const grades = db.academicResults.flatMap((r) => (r.studentId === studentId && r.year === year && r.stage === stage && typeof r.grade === "number" ? [r.grade] : []));
    return grades.length ? [{ stage, average: Math.round((grades.reduce((n, g) => n + g, 0) / grades.length) * 10) / 10 }] : [];
  });
}

function buildStudentView(db: AcademicDb, studentId: string, today: string): StudentAcademicView {
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error(ACADEMIC_MSG.studentNotFound);
  if (isInfantil(db, student)) return { kind: "infantil", message: ACADEMIC_MSG.infantil };

  const source = activeSource(db);
  const results = db.academicResults.filter((r) => r.studentId === studentId && r.year === ACADEMIC_YEAR);
  const stages = [...new Set([...STAGES, ...results.map((r) => r.stage)])].filter((st) => results.some((r) => r.stage === st));
  const subjectNames = [...new Set(results.map((r) => r.subject))].sort(
    (a, b) => curriculumOrder(a) - curriculumOrder(b) || a.localeCompare(b, "pt-BR"),
  );

  let classesGiven = 0;
  let absences = 0;
  const subjects = subjectNames.map((subject) => ({
    subject,
    cells: stages.map((stage): AcademicCell => {
      const r = results.find((x) => x.subject === subject && x.stage === stage);
      const cell: AcademicCell = { stage };
      if (!r) return cell;
      if (r.grade !== undefined) cell.grade = r.grade;
      if (r.concept !== undefined) cell.concept = r.concept;
      if (r.absences !== undefined) cell.absences = r.absences;
      if (r.classesGiven !== undefined) cell.classesGiven = r.classesGiven;
      if (r.classesGiven !== undefined) {
        classesGiven += r.classesGiven;
        absences += r.absences ?? 0;
      }
      return cell;
    }),
  }));

  const rate = attendanceRate(classesGiven, absences);
  const below = isBelowMinimum(rate);
  const label = source ? ACADEMIC_SYSTEM_LABEL[source.system] : "sistema da escola";
  const from = source?.system === "planilha" ? "da planilha da escola" : `do ${label}`;
  return {
    kind: "fundamental",
    externalCode: db.academicLinks.find((l) => l.studentId === studentId)?.externalCode ?? null,
    year: ACADEMIC_YEAR,
    stages,
    subjects,
    attendance: { classesGiven, absences, rate, belowMinimum: below, warning: below ? ACADEMIC_MSG.belowMinimum : null },
    gradeScaleMax: source?.gradeScaleMax ?? 10,
    sourceLine: `Dados ${from}, atualizados ${formatSync(source?.lastSyncAt ?? null, today)}. ${ACADEMIC_MSG.fixAtSource}`,
  };
}

export interface PendingCode {
  externalCode: string;
  /** linha da importação em que o RA apareceu */
  line: number;
  importAt: string;
}

export interface AcademicSettingsView {
  source: AcademicSource | null;
  /** últimas importações, da mais recente para a mais antiga */
  imports: AcademicImport[];
  /** RAs recusados por não terem aluno e que continuam sem vínculo */
  pending: PendingCode[];
}

/** Banco real: SELECT em `academico_fontes` e `academico_importacoes` (só coordenação e direção). */
export function academicSettingsView(db: AcademicDb, actor: { role: Role }): AcademicSettingsView {
  assertAccess(actor);
  const imports = [...db.academicImports].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const linked = new Set(db.academicLinks.map((l) => l.externalCode));
  const seen = new Set<string>();
  const pending: PendingCode[] = [];
  for (const imp of [...db.academicImports].sort((a, b) => b.at.localeCompare(a.at))) {
    for (const r of imp.rejections) {
      if (r.reason !== ACADEMIC_MSG.unlinkedCode || !r.externalCode) continue;
      if (linked.has(r.externalCode) || seen.has(r.externalCode)) continue;
      seen.add(r.externalCode);
      pending.push({ externalCode: r.externalCode, line: r.line, importAt: imp.at });
    }
  }
  return { source: activeSource(db), imports, pending };
}

/**
 * Alunos ainda sem RA, para a busca por nome do "Vincular a um aluno".
 * Em ordem alfabética de nome; não carrega nota nem falta.
 */
export function studentsWithoutLink(db: AcademicDb, actor: { role: Role }, search = "") {
  assertAccess(actor);
  const norm = (t: string) => normalize(t);
  const q = norm(search);
  const linked = new Set(db.academicLinks.map((l) => l.studentId));
  return db.students
    .filter((s) => !linked.has(s.id) && (!q || norm(s.name).includes(q)))
    .map((s) => ({ id: s.id, name: s.name, klassName: db.classes.find((k) => k.id === s.klassId)?.name ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function actorName(db: Pick<DB, "teachers">, actor: Actor) {
  return db.teachers.find((t) => t.id === actor.userId)?.name ?? (actor.role === "direcao" ? "Direção" : "Coordenação");
}

/**
 * Regra 3: vincula um aluno ao RA. Só coordenação/direção; o mesmo RA não fica em dois alunos.
 * Banco real: INSERT em `academico_vinculos` (UNIQUE em escola + código externo).
 */
export function linkStudentToCode(db: AcademicDb, actor: Actor, studentId: string, externalCode: string, at: Date): AcademicLink {
  assertAccess(actor);
  const code = externalCode.trim();
  if (!code) throw new Error(ACADEMIC_MSG.codeRequired);
  if (!db.students.some((s) => s.id === studentId)) throw new Error(ACADEMIC_MSG.studentNotFound);
  const sameCode = db.academicLinks.find((l) => l.externalCode.toLowerCase() === code.toLowerCase());
  if (sameCode && sameCode.studentId !== studentId) throw new Error(ACADEMIC_MSG.codeTaken);
  if (sameCode) return sameCode;
  if (db.academicLinks.some((l) => l.studentId === studentId)) throw new Error(ACADEMIC_MSG.studentLinked);
  const link: AcademicLink = { studentId, externalCode: code, linkedBy: actorName(db, actor), linkedAt: academicStamp(at) };
  db.academicLinks.push(link);
  return link;
}

/** Qual sistema a escola usa. Banco real: UPDATE em `academico_fontes.ativa`. */
export function setAcademicSystem(db: AcademicDb, actor: { role: Role }, system: AcademicSystem) {
  assertAccess(actor);
  let found = false;
  db.academicSources.forEach((s) => {
    s.active = s.system === system;
    if (s.active) found = true;
  });
  if (!found) db.academicSources.push({ system, active: true, gradeScaleMax: 10, lastSyncAt: null });
}

// ---------- Planilha (CSV lido no navegador) ----------

export interface SpreadsheetRow {
  line: number;
  externalCode: string;
  subject: string;
  stage: string;
  grade?: number;
  concept?: string;
  absences?: number;
  classesGiven?: number;
}

export interface ParsedSpreadsheet {
  /** erro que impede a leitura (coluna obrigatória faltando, arquivo vazio) */
  error: string | null;
  separator: ";" | ",";
  rows: SpreadsheetRow[];
  rejections: AcademicRejection[];
}

const normalize = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const COLUMNS = {
  code: { names: ["ra", "matricula", "ra matricula"], label: "RA/Matrícula", required: true },
  subject: { names: ["disciplina", "materia"], label: "Disciplina/Matéria", required: true },
  stage: { names: ["etapa", "bimestre"], label: "Etapa/Bimestre", required: true },
  grade: { names: ["nota", "media"], label: "Nota/Média", required: false },
  concept: { names: ["conceito"], label: "Conceito", required: false },
  absences: { names: ["faltas"], label: "Faltas", required: false },
  classesGiven: { names: ["aulas dadas", "aulas"], label: "Aulas dadas", required: false },
} as const;
type ColumnKey = keyof typeof COLUMNS;

/** Separa uma linha respeitando aspas ("7,5" continua um campo só quando o separador é vírgula). */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === sep && !quoted) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Número com vírgula ou ponto decimal; NaN se não for número. */
function parseNumber(raw: string): number {
  const t = raw.trim().replace(/\s/g, "");
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return Number.NaN;
  return Number(t.replace(",", "."));
}

/** "1", "1º", "1o bim", "1º Bimestre" → "1º bimestre"; outros textos ficam como vieram. */
function normalizeStage(raw: string) {
  const m = /^(\d)\s*(º|o|°)?\s*(bim\w*\.?)?$/i.exec(raw.trim());
  return m ? `${m[1]}º bimestre` : raw.trim();
}

/**
 * Lê o CSV: separador ";" ou ",", vírgula decimal, cabeçalho com os nomes aceitos.
 * Não consulta o banco: só diz o que cada linha traz e o que está mal formado.
 */
export function parseAcademicCsv(text: string, gradeScaleMax = 10): ParsedSpreadsheet {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const headerIndex = lines.findIndex((l) => l.trim() !== "");
  const header = lines[headerIndex];
  const empty: ParsedSpreadsheet = { error: ACADEMIC_MSG.emptyFile, separator: ";", rows: [], rejections: [] };
  if (headerIndex === -1 || header === undefined) return empty;

  const separator: ";" | "," = header.includes(";") ? ";" : ",";
  const heads = splitLine(header, separator).map(normalize);
  const index: Partial<Record<ColumnKey, number>> = {};
  (Object.keys(COLUMNS) as ColumnKey[]).forEach((key) => {
    const i = heads.findIndex((h) => (COLUMNS[key].names as readonly string[]).includes(h));
    if (i !== -1) index[key] = i;
  });
  const missing = (Object.keys(COLUMNS) as ColumnKey[]).filter((k) => COLUMNS[k].required && index[k] === undefined);
  if (missing.length) {
    const names = missing.map((k) => COLUMNS[k].label).join(", ");
    return { ...empty, separator, error: `${missing.length > 1 ? "Faltam as colunas obrigatórias" : "Falta a coluna obrigatória"}: ${names}.` };
  }

  const rows: SpreadsheetRow[] = [];
  const rejections: AcademicRejection[] = [];
  lines.forEach((raw, i) => {
    if (i <= headerIndex || raw.trim() === "") return;
    const line = i + 1;
    const cols = splitLine(raw, separator);
    const get = (k: ColumnKey) => {
      const at = index[k];
      return at === undefined ? "" : (cols[at] ?? "");
    };
    const externalCode = get("code");
    const reject = (reason: string): void => {
      rejections.push({ line, externalCode, reason });
    };

    if (!externalCode) return reject("RA em branco");
    const subject = get("subject");
    if (!subject) return reject("Disciplina em branco");
    const stageRaw = get("stage");
    if (!stageRaw) return reject("Etapa em branco");

    const row: SpreadsheetRow = { line, externalCode, subject, stage: normalizeStage(stageRaw) };
    const gradeRaw = get("grade");
    if (gradeRaw) {
      const g = parseNumber(gradeRaw);
      if (Number.isNaN(g)) return reject(`Nota "${gradeRaw}" não é um número`);
      if (g < 0 || g > gradeScaleMax) return reject(`Nota fora da escala (0 a ${gradeScaleMax})`);
      row.grade = g;
    }
    const concept = get("concept");
    if (concept) row.concept = concept;
    const absRaw = get("absences");
    if (absRaw) {
      const a = parseNumber(absRaw);
      if (!Number.isInteger(a) || a < 0) return reject(`Faltas "${absRaw}" não é um número inteiro`);
      row.absences = a;
    }
    const givenRaw = get("classesGiven");
    if (givenRaw) {
      const c = parseNumber(givenRaw);
      if (!Number.isInteger(c) || c < 0) return reject(`Aulas dadas "${givenRaw}" não é um número inteiro`);
      row.classesGiven = c;
    }
    if (row.absences !== undefined && row.classesGiven !== undefined && row.absences > row.classesGiven) {
      return reject("Faltas maiores que as aulas dadas");
    }
    if (row.grade === undefined && row.concept === undefined && row.absences === undefined) {
      return reject("Linha sem nota, conceito nem faltas");
    }
    rows.push(row);
  });
  return { error: null, separator, rows, rejections };
}

export interface SpreadsheetPreview {
  error: string | null;
  /** linhas que entrariam, na ordem da planilha */
  accepted: (SpreadsheetRow & { studentName: string })[];
  /** linhas recusadas, com o motivo de cada uma, na ordem da planilha */
  rejected: AcademicRejection[];
}

/** Prévia antes de confirmar: confere cada RA com os vínculos e a etapa de ensino do aluno. */
export function previewSpreadsheet(db: AcademicDb, actor: { role: Role }, text: string): SpreadsheetPreview {
  assertAccess(actor);
  const source = activeSource(db);
  const parsed = parseAcademicCsv(text, source?.gradeScaleMax ?? 10);
  if (parsed.error) return { error: parsed.error, accepted: [], rejected: [] };
  const accepted: SpreadsheetPreview["accepted"] = [];
  const rejected = [...parsed.rejections];
  for (const row of parsed.rows) {
    const link = db.academicLinks.find((l) => l.externalCode.toLowerCase() === row.externalCode.toLowerCase());
    const student = link && db.students.find((s) => s.id === link.studentId);
    if (!link || !student) {
      rejected.push({ line: row.line, externalCode: row.externalCode, reason: ACADEMIC_MSG.unlinkedCode });
    } else if (isInfantil(db, student)) {
      rejected.push({ line: row.line, externalCode: row.externalCode, reason: "Aluno da Educação Infantil: não há nota" });
    } else accepted.push({ ...row, studentName: student.name });
  }
  rejected.sort((a, b) => a.line - b.line);
  return { error: null, accepted, rejected };
}

/**
 * Confirma o envio da planilha: grava a cópia dos resultados e o histórico da importação.
 * É o único caminho de escrita em `academico_resultados` — o dado continua sendo o da planilha.
 * Banco real: o n8n faz o mesmo com a resposta do sistema acadêmico.
 */
export function confirmSpreadsheet(db: AcademicDb, actor: { role: Role }, text: string, at: Date): AcademicImport {
  assertAccess(actor);
  const source = activeSource(db);
  if (source?.system !== "planilha") throw new Error(ACADEMIC_MSG.onlySpreadsheet);
  const preview = previewSpreadsheet(db, actor, text);
  if (preview.error) throw new Error(preview.error);
  const stamp = academicStamp(at);
  let n = db.academicResults.length;
  for (const row of preview.accepted) {
    const link = db.academicLinks.find((l) => l.externalCode.toLowerCase() === row.externalCode.toLowerCase());
    if (!link) continue;
    const i = db.academicResults.findIndex(
      (r) => r.studentId === link.studentId && r.year === ACADEMIC_YEAR && r.stage === row.stage && normalize(r.subject) === normalize(row.subject),
    );
    const result: AcademicResult = {
      id: i === -1 ? `acad-${++n}` : (db.academicResults[i]?.id ?? `acad-${++n}`),
      studentId: link.studentId,
      year: ACADEMIC_YEAR,
      stage: row.stage,
      subject: i === -1 ? row.subject : (db.academicResults[i]?.subject ?? row.subject),
      source: "planilha",
      importedAt: stamp,
    };
    if (row.grade !== undefined) result.grade = row.grade;
    if (row.concept !== undefined) result.concept = row.concept;
    if (row.absences !== undefined) result.absences = row.absences;
    if (row.classesGiven !== undefined) result.classesGiven = row.classesGiven;
    if (i === -1) db.academicResults.push(result);
    else db.academicResults[i] = result;
  }
  const imp: AcademicImport = {
    id: `imp-${db.academicImports.length + 1}`,
    at: stamp,
    source: "planilha",
    okCount: preview.accepted.length,
    rejectedCount: preview.rejected.length,
    rejections: preview.rejected,
  };
  db.academicImports.push(imp);
  source.lastSyncAt = stamp;
  return imp;
}

// ---------- Dados fictícios ----------

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** aulas dadas por bimestre em cada disciplina */
const CLASSES_PER_STAGE: Record<(typeof SUBJECTS)[number], number> = {
  "Língua Portuguesa": 50,
  Matemática: 50,
  Ciências: 30,
  História: 20,
  Geografia: 20,
  Arte: 20,
  "Educação Física": 20,
};

/** posição (na turma) dos alunos fictícios com frequência abaixo de 75% */
const LOW_ATTENDANCE: [klassIndex: number, position: number][] = [
  [0, 2],
  [2, 5],
];
/** RAs que vieram na última importação sem aluno vinculado */
export const SEED_PENDING_CODES = ["2026407", "2026412", "2026431"];

export function buildAcademicSeed(
  students: Pick<Student, "id" | "klassId">[],
  classes: Pick<Klass, "id" | "stage">[],
): Pick<DB, "academicSources" | "academicLinks" | "academicResults" | "academicImports"> {
  const rand = rng(20261010);
  const syncAt = `${DEMO_TODAY}T02:00`;
  const fundamental = classes.filter((k) => k.stage === "Ensino Fundamental");
  const academicLinks: AcademicLink[] = [];
  const academicResults: AcademicResult[] = [];
  let id = 1;

  fundamental.forEach((klass, ki) => {
    const group = students.filter((s) => s.klassId === klass.id);
    group.forEach((st, pos) => {
      // o último aluno de cada turma ainda não tem RA vinculado (matrícula recente)
      if (pos === group.length - 1 && group.length > 1) return;
      academicLinks.push({
        studentId: st.id,
        externalCode: `2026${ki + 1}${pad(pos + 1)}`,
        linkedBy: "Importação inicial",
        linkedAt: "2026-02-02T08:00",
      });
      const low = LOW_ATTENDANCE.some(([k, p]) => k === ki && p === pos);
      const base = 6.5 + rand() * 3;
      STAGES.forEach((stage, si) => {
        const running = si === STAGES.length - 1; // 4º bimestre em andamento: ainda sem nota
        SUBJECTS.forEach((subject) => {
          const full = CLASSES_PER_STAGE[subject];
          const classesGiven = running ? Math.round(full * 0.2) : full;
          const share = low ? 0.27 + rand() * 0.08 : rand() * 0.07;
          const result: AcademicResult = {
            id: `acad-${id++}`,
            studentId: st.id,
            year: ACADEMIC_YEAR,
            stage,
            subject,
            absences: Math.min(classesGiven, Math.round(classesGiven * share)),
            classesGiven,
            source: "totvs_rm",
            importedAt: syncAt,
          };
          if (!running) {
            const g = Math.max(4, Math.min(10, base + (rand() - 0.5) * 2.4));
            result.grade = Math.round(g * 2) / 2;
          }
          academicResults.push(result);
        });
      });
    });
  });

  const okCount = academicResults.length;
  const rejections: AcademicRejection[] = SEED_PENDING_CODES.map((externalCode, i) => ({
    line: okCount + 2 + i,
    externalCode,
    reason: ACADEMIC_MSG.unlinkedCode,
  }));
  const academicImports: AcademicImport[] = [
    { id: "imp-1", at: "2026-10-08T02:00", source: "totvs_rm", okCount, rejectedCount: 0, rejections: [] },
    {
      id: "imp-2",
      at: "2026-10-09T02:00",
      source: "totvs_rm",
      okCount: okCount - 1,
      rejectedCount: 1,
      rejections: [{ line: 214, externalCode: "2026207", reason: "Nota fora da escala (0 a 10)" }],
    },
    { id: "imp-3", at: syncAt, source: "totvs_rm", okCount, rejectedCount: rejections.length, rejections },
  ];
  return {
    academicSources: [{ system: "totvs_rm", active: true, gradeScaleMax: 10, lastSyncAt: syncAt }],
    academicLinks,
    academicResults,
    academicImports,
  };
}

/** Dados salvos antes desta área ganham os valores fictícios, sem trocar a chave do navegador. */
export function withAcademicDefaults(db: DB): DB {
  if (db.academicSources && db.academicLinks && db.academicResults && db.academicImports) return db;
  const seed = buildAcademicSeed(db.students, db.classes);
  db.academicSources ??= seed.academicSources;
  db.academicLinks ??= seed.academicLinks;
  db.academicResults ??= seed.academicResults;
  db.academicImports ??= seed.academicImports;
  return db;
}
