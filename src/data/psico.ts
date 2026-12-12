// Psicóloga: avaliações resumidas e sugestão de acompanhamento — regras puras.
// A psicóloga registra na ficha um resumo (instrumento, área, resultado, indicação). Só ela,
// a coordenação e a direção leem; a família e a professora nunca. O Kuida sugere acompanhamento
// quando a indicação é "Acompanhar", ou "Observar" com mais um sinal. Uma pessoa decide, e nada
// vai direto para a família. O Caderno da psicóloga (sigiloso, só dela) não é lido aqui.
// Banco real: tabelas `psico_avaliacoes` e `psico_acompanhamentos`, RLS só para os três perfis.
import { DEMO_TODAY } from "./depoimentos";
import type { Actor } from "./meetings";
import { reportAuthorName } from "./relatos";
import { hasLabelOrDiagnosis } from "./rounds";
import type { DB, PsyArea, PsyEvaluation, PsyFollowUp, PsyIndication, Record_, Role } from "./types";

export const PSY_AREAS: PsyArea[] = ["emocional", "comportamental", "social", "aprendizagem", "atencao", "outra"];
export const PSY_AREA_LABEL: Record<PsyArea, string> = {
  emocional: "Emocional",
  comportamental: "Comportamental",
  social: "Social",
  aprendizagem: "Aprendizagem",
  atencao: "Atenção",
  outra: "Outra",
};
export const PSY_INDICATIONS: PsyIndication[] = ["esperado", "observar", "acompanhar"];
export const PSY_INDICATION_LABEL: Record<PsyIndication, string> = {
  esperado: "Dentro do esperado",
  observar: "Observar",
  acompanhar: "Acompanhar",
};

export const PSY_NOTICE = "Sugestão do Kuida. A psicóloga e a coordenação decidem.";
export const PSY_SUMMARY_MIN = 10;
export const PSY_SUMMARY_MAX = 600;
export const PSY_PLAN_MIN = 10;
export const SAD_DAYS = 14;
export const SAD_MIN = 3;
export const RECORD_DAYS = 30;
export const RECORD_MIN = 2;
export const NOTE_DAYS = 30;
export const NOTE_MIN = 2;

export const PSY_MSG = {
  notAllowed: "As avaliações e o acompanhamento psicológico são só para a psicóloga, a coordenação e a direção.",
  onlyPsychologist: "Só a psicóloga escolar registra avaliações.",
  studentNotFound: "Aluno não encontrado.",
  date: "Informe a data da avaliação.",
  instrument: "Informe o instrumento usado.",
  summary: `Escreva o resultado resumido (de ${PSY_SUMMARY_MIN} a ${PSY_SUMMARY_MAX} caracteres).`,
  label: "Descreva o que foi observado, sem rótulo sobre a criança.",
  notFound: "Sugestão não encontrada.",
  decided: "Esta sugestão já foi decidida.",
  plan: "Escreva o plano de acompanhamento para aceitar.",
  reason: "Escreva o motivo para descartar.",
  talkDate: "A data da conversa com a família não é válida.",
} as const;

const fail = (msg: string): never => {
  throw new Error(msg);
};

type PsyDb = Pick<DB, "students" | "classes" | "psyEvaluations" | "psyFollowUps" | "attendance" | "records" | "dailyNotes" | "people" | "teachers" | "psychologist">;

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const stamp = (d: Date) => `${ymd(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const isDay = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso);
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return ymd(new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + n));
};
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Psicóloga, coordenação e direção. Trava fixa: a matriz não amplia. */
export const canSeePsy = (role: Role) => role === "psicologa" || role === "coordenacao" || role === "direcao";
export const canRegisterEvaluation = (role: Role) => role === "psicologa";

const assertSee = (a: Pick<Actor, "role">) => {
  if (!canSeePsy(a.role)) fail(PSY_MSG.notAllowed);
};

// ---------- sinais ----------

const FOLLOW_TRACKS: Record_["track"][] = ["emocional", "comportamental", "social"];
const NOTE_REASONS = ["triste_chateado", "sem_animo", "aconteceu_algo"];

/** Sinais além da avaliação, cada um já escrito como frase. */
export function extraSignals(db: Pick<DB, "attendance" | "records" | "dailyNotes">, studentId: string, today: string): string[] {
  const out: string[] = [];
  const sadSince = addDays(today, -SAD_DAYS);
  const sad = db.attendance.filter((m) => m.studentId === studentId && m.mood === "triste" && m.date > sadSince && m.date <= today).length;
  if (sad >= SAD_MIN) out.push(`Chegou triste ${sad} vezes nos últimos ${SAD_DAYS} dias.`);
  const recSince = addDays(today, -RECORD_DAYS);
  const recs = db.records.filter((r) => r.studentId === studentId && FOLLOW_TRACKS.includes(r.track) && r.date > recSince && r.date <= today).length;
  if (recs >= RECORD_MIN) out.push(`${recs} registros nas trilhas emocional, comportamental ou social nos últimos ${RECORD_DAYS} dias.`);
  const noteSince = addDays(today, -NOTE_DAYS);
  const notes = db.dailyNotes.filter(
    (n) => n.studentId === studentId && n.routedTo !== "direcao" && n.forDate > noteSince && n.forDate <= today && n.reasons.some((r) => NOTE_REASONS.includes(r)),
  ).length;
  if (notes >= NOTE_MIN) out.push(`${notes} recados da família sobre como a criança está nos últimos ${NOTE_DAYS} dias.`);
  return out;
}

/**
 * Motivos para sugerir acompanhamento a partir de uma avaliação; null = não sugere.
 * "Acompanhar" sempre sugere; "Observar" só com mais um sinal; "Dentro do esperado" nunca.
 */
export function followUpReasons(db: Pick<DB, "attendance" | "records" | "dailyNotes">, ev: PsyEvaluation, today: string): string[] | null {
  if (ev.indication === "esperado") return null;
  const head = `Avaliação de ${br(ev.date)} (${PSY_AREA_LABEL[ev.area].toLowerCase()}) com indicação "${PSY_INDICATION_LABEL[ev.indication]}".`;
  const extra = extraSignals(db, ev.studentId, today);
  if (ev.indication === "observar" && extra.length === 0) return null;
  return [head, ...extra];
}

/** Cria a sugestão quando há motivo e o aluno ainda não tem uma aberta. Uma sugestão aberta por aluno. */
export function suggestFollowUp(db: PsyDb, ev: PsyEvaluation, at: Date): PsyFollowUp | null {
  if (db.psyFollowUps.some((f) => f.studentId === ev.studentId && f.status === "nova")) return null;
  const reasons = followUpReasons(db, ev, ymd(at));
  if (!reasons) return null;
  const f: PsyFollowUp = { id: `acomp-${db.psyFollowUps.length + 1}-${ev.id}`, studentId: ev.studentId, evaluationId: ev.id, createdAt: stamp(at), reasons, status: "nova" };
  db.psyFollowUps.push(f);
  return f;
}

// ---------- avaliações ----------

export interface EvaluationInput {
  date: string;
  instrument: string;
  area: PsyArea;
  summary: string;
  indication: PsyIndication;
}

/** Banco real: função `psico_registrar_avaliacao(aluno, …)` — só a psicóloga. */
export function addEvaluation(db: PsyDb, a: Actor, studentId: string, input: EvaluationInput, at: Date): { evaluation: PsyEvaluation; followUp: PsyFollowUp | null } {
  if (!canRegisterEvaluation(a.role)) fail(PSY_MSG.onlyPsychologist);
  if (!db.students.some((s) => s.id === studentId)) fail(PSY_MSG.studentNotFound);
  if (!isDay(input.date)) fail(PSY_MSG.date);
  const instrument = input.instrument.trim();
  if (instrument.length < 2) fail(PSY_MSG.instrument);
  const summary = input.summary.trim();
  if (summary.length < PSY_SUMMARY_MIN || summary.length > PSY_SUMMARY_MAX) fail(PSY_MSG.summary);
  if (hasLabelOrDiagnosis(summary)) fail(PSY_MSG.label);
  const evaluation: PsyEvaluation = {
    id: `psi-av-${db.psyEvaluations.length + 1}-${Math.abs(at.getTime() % 100000)}`,
    studentId,
    date: input.date,
    instrument,
    area: PSY_AREAS.includes(input.area) ? input.area : "outra",
    summary,
    indication: PSY_INDICATIONS.includes(input.indication) ? input.indication : "esperado",
    byId: a.userId,
    byName: reportAuthorName(db, a),
    createdAt: stamp(at),
  };
  db.psyEvaluations.push(evaluation);
  return { evaluation, followUp: suggestFollowUp(db, evaluation, at) };
}

// ---------- leitura ----------

export interface FollowUpView extends PsyFollowUp {
  studentName: string;
  klassName: string;
}

const toView = (db: Pick<DB, "students" | "classes">, f: PsyFollowUp): FollowUpView => {
  const st = db.students.find((s) => s.id === f.studentId);
  return { ...f, studentName: st?.name ?? "Aluno", klassName: db.classes.find((k) => k.id === st?.klassId)?.name ?? "" };
};

/** Avaliações (mais nova primeiro) e sugestões de UM aluno. */
export function studentPsyView(db: PsyDb, a: Pick<Actor, "role">, studentId: string): { evaluations: PsyEvaluation[]; followUps: FollowUpView[] } {
  assertSee(a);
  return {
    evaluations: db.psyEvaluations.filter((e) => e.studentId === studentId).sort((x, y) => y.date.localeCompare(x.date)),
    followUps: db.psyFollowUps.filter((f) => f.studentId === studentId).sort((x, y) => y.createdAt.localeCompare(x.createdAt)).map((f) => toView(db, f)),
  };
}

/** Tela "Acompanhamento psicológico": novas e decididas, sempre por nome da criança. */
export function followUpBoard(db: PsyDb, a: Pick<Actor, "role">): { open: FollowUpView[]; decided: FollowUpView[] } {
  assertSee(a);
  const all = db.psyFollowUps.map((f) => toView(db, f)).sort((x, y) => x.studentName.localeCompare(y.studentName, "pt-BR"));
  return { open: all.filter((f) => f.status === "nova"), decided: all.filter((f) => f.status !== "nova") };
}

export const newFollowUpsCount = (db: Pick<DB, "psyFollowUps">, role: Role) => (canSeePsy(role) ? db.psyFollowUps.filter((f) => f.status === "nova").length : 0);

// ---------- decisão ----------

function openFollowUp(db: PsyDb, a: Actor, id: string): PsyFollowUp {
  assertSee(a);
  const f = db.psyFollowUps.find((x) => x.id === id);
  if (!f) return fail(PSY_MSG.notFound);
  if (f.status !== "nova") fail(PSY_MSG.decided);
  return f;
}

/** Aceitar exige o plano de acompanhamento; a data da conversa com a família é opcional. */
export function acceptFollowUp(db: PsyDb, a: Actor, id: string, input: { plan: string; familyTalkDate?: string | undefined }, at: Date): PsyFollowUp {
  const f = openFollowUp(db, a, id);
  const plan = input.plan.trim();
  if (plan.length < PSY_PLAN_MIN) fail(PSY_MSG.plan);
  if (input.familyTalkDate && !isDay(input.familyTalkDate)) fail(PSY_MSG.talkDate);
  f.status = "aceita";
  f.decision = { by: reportAuthorName(db, a), role: a.role, at: stamp(at), plan, ...(input.familyTalkDate ? { familyTalkDate: input.familyTalkDate } : {}) };
  return f;
}

/** Descartar exige o motivo. */
export function discardFollowUp(db: PsyDb, a: Actor, id: string, reason: string, at: Date): PsyFollowUp {
  const f = openFollowUp(db, a, id);
  const text = reason.trim();
  if (text.length < 3) fail(PSY_MSG.reason);
  f.status = "descartada";
  f.decision = { by: reportAuthorName(db, a), role: a.role, at: stamp(at), reason: text };
  return f;
}

// ---------- dados de exemplo ----------

const SEED_EVALS: { klass: number; pos: number; daysAgo: number; instrument: string; area: PsyArea; summary: string; indication: PsyIndication; suggest: boolean }[] = [
  { klass: 1, pos: 2, daysAgo: 4, instrument: "Observação em sala e no recreio", area: "social", indication: "acompanhar", suggest: true,
    summary: "Em três observações, procurou os adultos e ficou perto da professora na hora das brincadeiras em grupo. Participou quando recebeu um convite direto." },
  { klass: 2, pos: 1, daysAgo: 6, instrument: "Entrevista lúdica", area: "emocional", indication: "observar", suggest: true,
    summary: "Contou que anda com saudade de casa e desenhou a família separada em duas casas. Brincou bem depois de conversar." },
  { klass: 0, pos: 2, daysAgo: 9, instrument: "Roteiro de observação da atenção", area: "atencao", indication: "esperado", suggest: false,
    summary: "Manteve a atenção nas atividades propostas pelo tempo esperado para a idade, com uma pausa combinada no meio." },
  { klass: 3, pos: 0, daysAgo: 12, instrument: "Conversa com a professora e observação", area: "aprendizagem", indication: "observar", suggest: false,
    summary: "Fez as atividades de leitura com apoio de figuras. Vale olhar de novo no fim do bimestre, depois das atividades de reforço." },
];

/** 4 avaliações e 2 sugestões novas. Os alunos são escolhidos por turma e posição (os nomes mudam a cada sorteio). */
export function seedPsy(db: DB, today: string = DEMO_TODAY): void {
  db.psyEvaluations = [];
  db.psyFollowUps = [];
  SEED_EVALS.forEach((item, i) => {
    const klass = db.classes[item.klass % Math.max(db.classes.length, 1)];
    const mates = klass ? db.students.filter((s) => s.klassId === klass.id) : [];
    const student = mates.length ? mates[item.pos % mates.length] : undefined;
    if (!klass || !student) return;
    const date = addDays(today, -item.daysAgo);
    const ev: PsyEvaluation = {
      id: `psi-av-${i + 1}`, studentId: student.id, date, instrument: item.instrument, area: item.area, summary: item.summary,
      indication: item.indication, byId: db.psychologist.id, byName: db.psychologist.name, createdAt: `${date}T15:00`,
    };
    db.psyEvaluations.push(ev);
    if (!item.suggest) return;
    if (item.indication === "observar") {
      // dois registros de exemplo garantem o "mais um sinal" da regra
      ["Ficou quieto na roda e pediu colo na hora da saída.", "Chorou ao se despedir e se acalmou com a história."].forEach((text, j) =>
        db.records.push({ id: `reg-psi-${i + 1}-${j + 1}`, studentId: student.id, klassId: klass.id, teacherId: klass.teacherId, date: addDays(today, -(3 + j * 4)), text, track: "emocional", isSupportData: false, status: "confirmado" }),
      );
    }
    const reasons = followUpReasons(db, ev, today);
    if (reasons) db.psyFollowUps.push({ id: `acomp-${i + 1}`, studentId: student.id, evaluationId: ev.id, createdAt: `${date}T15:05`, reasons, status: "nova" });
  });
}

export function withPsyDefaults(db: DB): DB {
  if (!db.psyEvaluations || !db.psyFollowUps) seedPsy(db);
  return db;
}
