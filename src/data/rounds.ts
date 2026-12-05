// Rodada de áudios e perguntas de recorrência — regras puras, sem UI e sem estado global.
// O store (src/data/store.ts) só embrulha estas funções; no banco real elas viram SQL.
import {
  SUGGESTED_QUESTIONS,
  TRACKS,
  type AudioSubmission,
  type DB,
  type QuestionSettings,
  type QuestionTrack,
  type RecurrenceCycle,
  type Role,
  type SchoolQuestion,
  type Student,
} from "./types";

export const QUESTION_TRACKS = TRACKS.filter((t) => t.id !== "casa") as {
  id: QuestionTrack;
  label: string;
  description: string;
}[];

export const QUESTION_MIN = 5;
export const QUESTION_MAX = 200;
export const PER_STUDENT_MIN = 1;
export const PER_STUDENT_MAX = 5;
export const MAX_AUDIO_SECONDS = 120;

export const QUESTION_TIP =
  "Boas perguntas pedem fatos observados: o que a criança fez, disse ou como reagiu.";
export const LABEL_ERROR =
  "Pergunte sobre o que a criança fez ou disse. Rótulos e diagnósticos não entram no Kuida.";

const BLOCKED = [
  "autis",
  "tdah",
  "hiperativ",
  "diagnóstic",
  "laudo",
  "transtorno",
  "deficien",
  "doença",
  "remédio",
];

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Rótulos e diagnósticos não entram em texto nenhum que a escola escreve. */
export function hasLabelOrDiagnosis(text: string) {
  const p = plain(text);
  return BLOCKED.some((w) => p.includes(plain(w)));
}

/** Devolve a mensagem de erro, ou null quando a pergunta pode ser salva. */
export function validateQuestionText(text: string): string | null {
  const t = text.trim();
  if (t.length < QUESTION_MIN || t.length > QUESTION_MAX) {
    return `A pergunta precisa ter entre ${QUESTION_MIN} e ${QUESTION_MAX} caracteres.`;
  }
  const p = plain(t);
  if (BLOCKED.some((w) => p.includes(plain(w)))) return LABEL_ERROR;
  return null;
}

export function isQuestionTrack(track: string): track is QuestionTrack {
  return QUESTION_TRACKS.some((t) => t.id === track);
}

export function clampPerStudent(n: number) {
  if (!Number.isFinite(n)) return 3;
  return Math.min(PER_STUDENT_MAX, Math.max(PER_STUDENT_MIN, Math.round(n)));
}

export function canEditQuestions(s: { role: Role }) {
  return s.role === "direcao" || s.role === "coordenacao";
}

export function defaultQuestionSettings(): QuestionSettings {
  return { cycle: "semanal", perStudent: 3 };
}

export function defaultSchoolQuestions(): SchoolQuestion[] {
  return SUGGESTED_QUESTIONS.filter((q) => q.isDefault).map((q, i) => ({
    id: `perg-${i + 1}`,
    text: q.text,
    track: q.track,
    active: true,
    order: i + 1,
    suggestionId: q.id,
  }));
}

/** Dados salvos antes deste módulo ganham os valores iniciais, sem perder o resto. */
export function withRoundDefaults(db: DB): DB {
  if (!db.questionSettings) db.questionSettings = defaultQuestionSettings();
  if (!db.schoolQuestions) db.schoolQuestions = defaultSchoolQuestions();
  if (!db.audioSubmissions) db.audioSubmissions = [];
  return db;
}

// ---------- ciclo ----------

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function mondayOf(d: Date) {
  return addDays(startOfDay(d), -((d.getDay() + 6) % 7));
}

/** Número da semana ISO (segunda a domingo; a semana 1 contém a primeira quinta-feira do ano). */
export function isoWeek(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(t.getUTCFullYear(), 0, 1);
  return Math.ceil(((t.getTime() - yearStart) / 86400000 + 1) / 7);
}

/**
 * Início do ciclo atual: diário = hoje 00h; semanal = segunda-feira 00h;
 * quinzenal = segunda-feira da semana ISO ímpar; mensal = dia 1.
 */
export function cycleStart(cycle: RecurrenceCycle, now: Date): Date {
  if (cycle === "diario") return startOfDay(now);
  if (cycle === "mensal") return new Date(now.getFullYear(), now.getMonth(), 1);
  const monday = mondayOf(now);
  if (cycle === "semanal") return monday;
  return isoWeek(monday) % 2 === 1 ? monday : addDays(monday, -7);
}

export function nextCycleStart(cycle: RecurrenceCycle, now: Date): Date {
  const start = cycleStart(cycle, now);
  if (cycle === "diario") return addDays(start, 1);
  if (cycle === "mensal") return new Date(start.getFullYear(), start.getMonth() + 1, 1);
  if (cycle === "semanal") return addDays(start, 7);
  let next = addDays(start, 7);
  while (isoWeek(next) % 2 === 0) next = addDays(next, 7);
  return next;
}

export function localDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const ROUND_TITLE: Record<RecurrenceCycle, string> = {
  diario: "Rodada do dia",
  semanal: "Rodada da semana",
  quinzenal: "Rodada da quinzena",
  mensal: "Rodada do mês",
};

// ---------- rodada ----------

export interface RoundDone {
  student: Student;
  /** envio da rodada neste ciclo, quando houve */
  submission?: AudioSubmission;
  /** data do registro que contou, quando não houve envio */
  recordDate?: string;
}

export interface Round {
  cycle: RecurrenceCycle;
  start: Date;
  nextStart: Date;
  total: number;
  pending: Student[];
  done: RoundDone[];
}

/**
 * Alunos da turma separados em pendentes e já comentados pela professora no ciclo atual.
 * Conta como comentado: um envio da rodada OU um registro dela sobre o aluno dentro do ciclo.
 */
export function roundStudents(db: DB, klassId: string, teacherId: string, now: Date): Round {
  const cycle = db.questionSettings.cycle;
  const start = cycleStart(cycle, now);
  const startDay = localDate(start);
  const students = db.students
    .filter((s) => s.klassId === klassId)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const pending: Student[] = [];
  const done: RoundDone[] = [];
  students.forEach((student) => {
    const submission = db.audioSubmissions
      .filter(
        (a) =>
          a.studentId === student.id &&
          a.teacherId === teacherId &&
          new Date(a.at).getTime() >= start.getTime(),
      )
      .sort((a, b) => b.at.localeCompare(a.at))[0];
    if (submission) {
      done.push({ student, submission });
      return;
    }
    const record = db.records
      .filter((r) => r.studentId === student.id && r.teacherId === teacherId && r.date >= startDay)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    if (record) done.push({ student, recordDate: record.date });
    else pending.push(student);
  });
  return {
    cycle,
    start,
    nextStart: nextCycleStart(cycle, now),
    total: students.length,
    pending,
    done,
  };
}

/**
 * Perguntas da vez (rodízio): perguntas ativas em ordem, começando em
 * (envios anteriores sobre o aluno × perguntas por aluno), com volta ao começo da lista.
 */
export function questionsForStudent(db: DB, studentId: string): SchoolQuestion[] {
  const active = db.schoolQuestions.filter((q) => q.active).sort((a, b) => a.order - b.order);
  if (!active.length) return [];
  const n = Math.min(clampPerStudent(db.questionSettings.perStudent), active.length);
  const previous = db.audioSubmissions.filter((a) => a.studentId === studentId).length;
  const offset = (previous * db.questionSettings.perStudent) % active.length;
  const out: SchoolQuestion[] = [];
  for (let i = 0; i < n; i++) {
    const q = active[(offset + i) % active.length];
    if (q) out.push(q);
  }
  return out;
}
