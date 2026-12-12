// Painéis (só direção e coordenação) — regras puras, sem UI e sem estado global.
// Regra da casa: NADA de ranking de pior para melhor. Toda lista sai em ordem alfabética;
// o destaque vem em selos com o motivo escrito. Nenhuma função daqui ordena por resultado.
// Banco real: funções `painel_turmas`, `painel_professoras`, `painel_familias` e `painel_aluno`,
// todas com RLS só para direção e coordenação.
import { averageGradeOfClass, studentStageAverages } from "./academico";
import { DEMO_TODAY } from "./depoimentos";
import { isDiaryOn } from "./diario";
import type { ArrivalMood, DB, Role } from "./types";
import { INCLUSION_TRACK_LABEL, TRACKS } from "./types";

export type PanelPeriodId = "30d" | "mes" | "bimestre" | "ano";

export const PANEL_PERIODS: { id: PanelPeriodId; label: string }[] = [
  { id: "30d", label: "Últimos 30 dias" },
  { id: "mes", label: "Mês" },
  { id: "bimestre", label: "Bimestre" },
  { id: "ano", label: "Ano" },
];

export const PANEL_MSG = {
  notAllowed: "Os painéis são só para a direção e a coordenação.",
  studentNotFound: "Aluno não encontrado.",
  teachersNote: "Mostra o uso do Kuida, não avalia a qualidade da aula.",
  lowUse: "vale conversar sobre o que está difícil",
  order: "em ordem alfabética",
} as const;

export const canSeePanels = (role: Role) => role === "direcao" || role === "coordenacao";

const assertSee = (a: { role: Role }) => {
  if (!canSeePanels(a.role)) throw new Error(PANEL_MSG.notAllowed);
};

// ---------- datas ----------

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parseDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const addDays = (iso: string, n: number) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
const monthStart = (y: number, m: number) => ymd(new Date(y, m, 1));
const monthEnd = (y: number, m: number) => ymd(new Date(y, m + 1, 0));
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export interface PanelRange {
  from: string;
  to: string;
  label: string;
}

export interface PanelPeriod {
  id: PanelPeriodId;
  label: string;
  current: PanelRange;
  previous: PanelRange;
}

/** Período escolhido e o período anterior de mesmo tamanho, até a data de hoje. */
export function panelPeriod(id: string | undefined, today: string = DEMO_TODAY): PanelPeriod {
  const d = parseDay(today);
  const y = d.getFullYear();
  const m = d.getMonth();
  if (id === "mes") {
    return {
      id, label: "Mês",
      current: { from: monthStart(y, m), to: today, label: `${MONTH_NAMES[m]} de ${y}` },
      previous: { from: monthStart(y, m - 1), to: monthEnd(y, m - 1), label: `${MONTH_NAMES[(m + 11) % 12]}` },
    };
  }
  if (id === "bimestre") {
    return {
      id, label: "Bimestre",
      current: { from: monthStart(y, m - 1), to: today, label: `${MONTH_NAMES[(m + 11) % 12]} e ${MONTH_NAMES[m]}` },
      previous: { from: monthStart(y, m - 3), to: monthEnd(y, m - 2), label: `${MONTH_NAMES[(m + 9) % 12]} e ${MONTH_NAMES[(m + 10) % 12]}` },
    };
  }
  if (id === "ano") {
    return {
      id, label: "Ano",
      current: { from: `${y}-01-01`, to: today, label: `${y}` },
      previous: { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, label: `${y - 1}` },
    };
  }
  const from = addDays(today, -29);
  return {
    id: "30d", label: "Últimos 30 dias",
    current: { from, to: today, label: `${br(from)} a ${br(today)}` },
    previous: { from: addDays(from, -30), to: addDays(from, -1), label: "30 dias anteriores" },
  };
}

const within = (day: string, r: PanelRange) => day.slice(0, 10) >= r.from && day.slice(0, 10) <= r.to;

/** Dias letivos (segunda a sexta) de um período. */
export function schoolDaysIn(r: PanelRange): number {
  let n = 0;
  for (let day = r.from; day <= r.to; day = addDays(day, 1)) {
    const wd = parseDay(day).getDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

const pct = (part: number, total: number) => (total ? Math.round((part / total) * 100) : null);
const byName = <T extends { name: string }>(list: T[]) => [...list].sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
const WELL: (ArrivalMood | null)[] = ["feliz", "falante"];

// ---------- a) Turmas ----------

export type ClassBadge = "avancou" | "apoio";
export const CLASS_BADGE_LABEL: Record<ClassBadge, string> = { avancou: "Avançou", apoio: "Precisa de apoio" };
export const LOW_FREQUENCY = 80;
export const FREQUENCY_STEP = 5;
export const WELL_STEP = 10;

/** Selo de uma turma e o motivo escrito. "Precisa de apoio" vem antes quando os dois valem. */
export function classBadge(n: { frequency: number | null; frequencyBefore: number | null; well: number | null; wellBefore: number | null }): { badge: ClassBadge; reasons: string[] } | null {
  const fDelta = n.frequency !== null && n.frequencyBefore !== null ? n.frequency - n.frequencyBefore : null;
  const wDelta = n.well !== null && n.wellBefore !== null ? n.well - n.wellBefore : null;
  const support: string[] = [];
  if (n.frequency !== null && n.frequency < LOW_FREQUENCY) support.push(`Frequência em ${n.frequency}%, abaixo de ${LOW_FREQUENCY}%.`);
  if (fDelta !== null && fDelta <= -FREQUENCY_STEP) support.push(`Frequência caiu ${-fDelta} pontos (de ${n.frequencyBefore}% para ${n.frequency}%).`);
  if (wDelta !== null && wDelta <= -WELL_STEP) support.push(`"Chegaram bem" caiu ${-wDelta} pontos (de ${n.wellBefore}% para ${n.well}%).`);
  if (support.length) return { badge: "apoio", reasons: support };
  const advanced: string[] = [];
  if (fDelta !== null && fDelta >= FREQUENCY_STEP) advanced.push(`Frequência subiu ${fDelta} pontos (de ${n.frequencyBefore}% para ${n.frequency}%).`);
  if (wDelta !== null && wDelta >= WELL_STEP) advanced.push(`"Chegaram bem" subiu ${wDelta} pontos (de ${n.wellBefore}% para ${n.well}%).`);
  return advanced.length ? { badge: "avancou", reasons: advanced } : null;
}

export interface ClassCard {
  klassId: string;
  name: string;
  students: number;
  records: number;
  /** % de alunos com pelo menos um registro no período */
  coverage: number | null;
  frequency: number | null;
  frequencyBefore: number | null;
  /** % de chegadas feliz/falante */
  well: number | null;
  wellBefore: number | null;
  sadArrivals: number;
  averageGrade: number | null;
  newSuggestions: number;
  agreementsDone: number;
  agreementsTotal: number;
  badge: { badge: ClassBadge; reasons: string[] } | null;
  /** mês a mês do ano: frequência e chegaram bem */
  monthly: { month: string; label: string; frequency: number | null; well: number | null }[];
}

function attendanceNumbers(db: Pick<DB, "attendance">, ids: Set<string>, r: PanelRange) {
  const marks = db.attendance.filter((m) => ids.has(m.studentId) && within(m.date, r));
  const present = marks.filter((m) => m.present);
  return {
    total: marks.length,
    present: present.length,
    late: present.filter((m) => m.late).length,
    frequency: pct(present.length, marks.length),
    well: pct(present.filter((m) => WELL.includes(m.mood)).length, present.length),
    sad: marks.filter((m) => m.mood === "triste").length,
    marks,
  };
}

function monthsOfYear(today: string): PanelRange[] {
  const d = parseDay(today);
  return Array.from({ length: d.getMonth() + 1 }, (_, m) => ({
    from: monthStart(d.getFullYear(), m),
    to: m === d.getMonth() ? today : monthEnd(d.getFullYear(), m),
    label: MONTH_SHORT[m] ?? "",
  }));
}

/** Um cartão por turma, em ordem alfabética. */
export function classPanel(db: DB, a: { role: Role }, f: { period?: string | undefined; klassId?: string | undefined }, today: string = DEMO_TODAY): { period: PanelPeriod; cards: ClassCard[] } {
  assertSee(a);
  const period = panelPeriod(f.period, today);
  const cards = byName(db.classes.filter((k) => !f.klassId || k.id === f.klassId)).map((k): ClassCard => {
    const ids = new Set(db.students.filter((s) => s.klassId === k.id).map((s) => s.id));
    const recs = db.records.filter((r) => ids.has(r.studentId) && within(r.date, period.current));
    const now = attendanceNumbers(db, ids, period.current);
    const before = attendanceNumbers(db, ids, period.previous);
    const sugs = db.weeklySuggestions.filter((s) => ids.has(s.studentId) && within(s.week, period.current));
    const agreements = sugs.flatMap((s) => s.agreements);
    const numbers = { frequency: now.frequency, frequencyBefore: before.frequency, well: now.well, wellBefore: before.well };
    return {
      klassId: k.id,
      name: k.name,
      students: ids.size,
      records: recs.length,
      coverage: pct(new Set(recs.map((r) => r.studentId)).size, ids.size),
      ...numbers,
      sadArrivals: now.sad,
      averageGrade: averageGradeOfClass(db, a, k.id),
      newSuggestions: sugs.filter((s) => s.status === "nova").length,
      agreementsDone: agreements.filter((c) => c.doneAt).length,
      agreementsTotal: agreements.length,
      badge: classBadge(numbers),
      monthly: monthsOfYear(today)
        .map((r) => ({ r, n: attendanceNumbers(db, ids, r) }))
        .filter(({ n }) => n.total > 0)
        .map(({ r, n }) => ({ month: r.from.slice(0, 7), label: r.label, frequency: n.frequency, well: n.well })),
    };
  });
  return { period, cards };
}

// ---------- b) Professoras (uso da ferramenta) ----------

export interface TeacherRow {
  teacherId: string;
  name: string;
  classes: string[];
  records: number;
  daysWithRecord: number;
  schoolDays: number;
  /** % dos alunos dela com pelo menos um registro dela no período */
  coverage: number | null;
  rollCalls: number;
  agreementsDone: number;
  audioMinutes: number;
  diaryItems: number;
  lastRecord: string | null;
  badge: { kind: "engajada" | "pouco_uso"; label: string; reason: string } | null;
}

/** Uma linha por professora, em ordem alfabética. Os selos têm sempre o motivo. */
export function teacherPanel(db: DB, a: { role: Role }, f: { period?: string | undefined; klassId?: string | undefined }, today: string = DEMO_TODAY): { period: PanelPeriod; rows: TeacherRow[]; note: string } {
  assertSee(a);
  const period = panelPeriod(f.period, today);
  const r = period.current;
  const schoolDays = schoolDaysIn(r);
  const rows = byName(db.teachers.filter((t) => t.role === "professora")).flatMap((t): TeacherRow[] => {
    const klasses = db.classes.filter((k) => k.teacherId === t.id || k.assistantTeacherId === t.id);
    if (klasses.length === 0 || (f.klassId && !klasses.some((k) => k.id === f.klassId))) return [];
    const klassIds = new Set(klasses.map((k) => k.id));
    const students = db.students.filter((s) => klassIds.has(s.klassId));
    const mine = db.records.filter((x) => (x.authorId ?? x.teacherId) === t.id);
    const recs = mine.filter((x) => within(x.date, r));
    const titular = new Set(klasses.filter((k) => k.teacherId === t.id).map((k) => k.id));
    const audioSec =
      db.audioSubmissions.filter((s) => s.teacherId === t.id && within(s.at, r)).reduce((n, s) => n + (s.durationSec ?? 0), 0) +
      recs.reduce((n, x) => n + (x.audio?.durationSec ?? 0), 0);
    const last = mine.filter((x) => x.date <= today).reduce<string | null>((max, x) => (max === null || x.date > max ? x.date : max), null);
    return [{
      teacherId: t.id,
      name: t.name,
      classes: klasses.map((k) => k.name),
      records: recs.length,
      daysWithRecord: new Set(recs.map((x) => x.date)).size,
      schoolDays,
      coverage: pct(new Set(recs.filter((x) => klassIds.has(x.klassId)).map((x) => x.studentId)).size, students.length),
      rollCalls: new Set(db.attendance.filter((m) => titular.has(m.klassId) && within(m.date, r)).map((m) => `${m.klassId}|${m.date}`)).size,
      agreementsDone: db.weeklySuggestions.flatMap((s) => s.agreements).filter((c) => c.doneBy === t.name && !!c.doneAt && within(c.doneAt, r)).length,
      audioMinutes: Math.round(audioSec / 60),
      diaryItems: db.diaryEntries.filter((e) => e.authorId === t.id && within(e.date, r)).length,
      lastRecord: last,
      badge: null,
    }];
  });
  // selos: quem registrou em pelo menos metade dos dias e tem mais dias ou maior cobertura
  const eligible = rows.filter((x) => x.daysWithRecord * 2 >= schoolDays && schoolDays > 0);
  const maxDays = Math.max(0, ...eligible.map((x) => x.daysWithRecord));
  const maxCoverage = Math.max(0, ...eligible.map((x) => x.coverage ?? 0));
  rows.forEach((x) => {
    if (eligible.includes(x) && x.daysWithRecord === maxDays) {
      x.badge = { kind: "engajada", label: "Mais engajada", reason: `Registrou em ${x.daysWithRecord} dos ${schoolDays} dias letivos do período.` };
    } else if (eligible.includes(x) && (x.coverage ?? 0) === maxCoverage && maxCoverage > 0) {
      x.badge = { kind: "engajada", label: "Mais engajada", reason: `Comentou ${x.coverage}% dos alunos e registrou em ${x.daysWithRecord} dos ${schoolDays} dias letivos.` };
    } else if (schoolDays > 0 && x.daysWithRecord * 4 < schoolDays) {
      x.badge = { kind: "pouco_uso", label: "Pouco uso", reason: `Registrou em ${x.daysWithRecord} dos ${schoolDays} dias letivos: ${PANEL_MSG.lowUse}.` };
    }
  });
  return { period, rows, note: PANEL_MSG.teachersNote };
}

// ---------- c) Famílias ----------

export interface FamilyClassRow {
  klassId: string;
  name: string;
  families: number;
  withAccess: number;
  accessed: number;
  notes: number;
  testimonials: number;
  summariesSent: number;
  summariesRead: number;
  replies: number;
  meetings: number;
  pendingInvites: number;
  /** "Famílias para aproximar": sem acesso, recado ou depoimento no período, por nome */
  toApproach: { studentId: string; name: string; guardianName: string }[];
}

/** Uma linha por turma, em ordem alfabética; "Famílias para aproximar" por turma e nome. */
export function familiesPanel(db: DB, a: { role: Role }, f: { period?: string | undefined; klassId?: string | undefined }, today: string = DEMO_TODAY): { period: PanelPeriod; rows: FamilyClassRow[] } {
  assertSee(a);
  const period = panelPeriod(f.period, today);
  const r = period.current;
  const guardians = db.people.filter((p) => p.active && p.roles.includes("responsavel"));
  const rows = byName(db.classes.filter((k) => !f.klassId || k.id === f.klassId)).map((k): FamilyClassRow => {
    const students = db.students.filter((s) => s.klassId === k.id);
    const ids = new Set(students.map((s) => s.id));
    const access = (studentId: string) =>
      guardians.filter((p) => p.children.some((c) => c.studentId === studentId)).map((p) => db.familyAccess.find((x) => x.personId === p.id && x.studentId === studentId) ?? { personId: p.id, studentId });
    const hasAccess = (id: string) => access(id).some((x) => !x.suspended);
    const accessedNow = (id: string) => access(id).some((x) => !x.suspended && !!x.lastAccessAt && within(x.lastAccessAt, r));
    const notes = db.dailyNotes.filter((n) => ids.has(n.studentId) && within(n.sentAt, r));
    const testimonials = db.testimonials.filter((t) => ids.has(t.studentId) && within(t.receivedAt, r));
    const summaries = db.summaries.filter((s) => ids.has(s.studentId) && s.status === "aprovado" && within(s.sentAt ?? `${s.month}-28`, r));
    const spoke = new Set([...notes.map((n) => n.studentId), ...testimonials.map((t) => t.studentId)]);
    return {
      klassId: k.id,
      name: k.name,
      families: students.length,
      withAccess: students.filter((s) => hasAccess(s.id)).length,
      accessed: students.filter((s) => accessedNow(s.id)).length,
      notes: notes.length,
      testimonials: testimonials.length,
      summariesSent: summaries.length,
      summariesRead: summaries.filter((s) => s.readAt).length,
      replies: summaries.filter((s) => s.familyReply).length + db.familyForm.responses.filter((x) => ids.has(x.studentId) && within(x.submittedAt, r)).length,
      meetings: db.meetings.filter((m) => ids.has(m.studentId) && m.status !== "cancelada" && within(m.scheduledAt, r)).length,
      pendingInvites: db.invites.filter((i) => i.status === "pendente" && i.roles.includes("responsavel") && i.children.some((c) => ids.has(c.studentId))).length,
      toApproach: byName(students.filter((s) => !accessedNow(s.id) && !spoke.has(s.id))).map((s) => ({ studentId: s.id, name: s.name, guardianName: s.guardianName })),
    };
  });
  return { period, rows };
}

// ---------- d) Aluno ----------

const MOODS: { mood: ArrivalMood; emoji: string; label: string }[] = [
  { mood: "feliz", emoji: "😊", label: "Feliz" },
  { mood: "falante", emoji: "🗣️", label: "Falante" },
  { mood: "neutro", emoji: "😐", label: "Tranquilo" },
  { mood: "pensativo", emoji: "🤔", label: "Pensativo" },
  { mood: "triste", emoji: "😢", label: "Triste" },
];

export interface StudentYearPanel {
  studentId: string;
  name: string;
  klassName: string;
  year: number;
  years: number[];
  attendance: { present: number; absent: number; late: number; frequency: number | null };
  moods: { emoji: string; label: string; count: number }[];
  recordsByTrack: { track: string; count: number }[];
  /** null para quem não é direção nem coordenação */
  health: { sick: number; notices: number; leaves: number; leaveDays: number; medications: number } | null;
  occurrences: number;
  family: { notes: number; testimonials: number; meetings: number; summariesRead: number; summariesSent: number };
  /** média das disciplinas por etapa; null na Educação Infantil ou sem notas */
  grades: { stage: string; average: number }[] | null;
  diary: { on: boolean; items: number; averageSleepMinutes: number | null };
  acceptedSuggestions: number;
  monthly: { month: string; label: string; frequency: number | null; well: number | null; records: number; sick: number }[];
}

/** Lista para escolher o aluno: por nome, com a turma. */
export function panelStudents(db: Pick<DB, "students" | "classes">, a: { role: Role }, klassId?: string): { id: string; name: string; klassName: string }[] {
  assertSee(a);
  return byName(db.students.filter((s) => !klassId || s.klassId === klassId)).map((s) => ({ id: s.id, name: s.name, klassName: db.classes.find((k) => k.id === s.klassId)?.name ?? "" }));
}

/** O ano de UM aluno. A parte de saúde só sai para direção e coordenação. */
export function studentYearPanel(db: DB, a: { role: Role }, studentId: string, year?: number, today: string = DEMO_TODAY): StudentYearPanel {
  assertSee(a);
  const student = db.students.find((s) => s.id === studentId);
  if (!student) throw new Error(PANEL_MSG.studentNotFound);
  const thisYear = Number(today.slice(0, 4));
  const y = year && year <= thisYear && year >= thisYear - 3 ? year : thisYear;
  const r: PanelRange = { from: `${y}-01-01`, to: y === thisYear ? today : `${y}-12-31`, label: `${y}` };
  const ids = new Set([studentId]);
  const att = attendanceNumbers(db, ids, r);
  const recs = db.records.filter((x) => x.studentId === studentId && within(x.date, r));
  const diary = db.diaryEntries.filter((e) => e.studentId === studentId && within(e.date, r));
  const sick = diary.filter((e) => e.item === "passou_mal");
  const care = db.healthCares.find((c) => c.studentId === studentId);
  const leaves = (care?.leaves ?? []).filter((l) => l.from <= r.to && l.to >= r.from);
  const leaveDays = leaves.reduce((n, l) => {
    const from = l.from < r.from ? r.from : l.from;
    const to = l.to > r.to ? r.to : l.to;
    return n + Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000) + 1;
  }, 0);
  const summaries = db.summaries.filter((s) => s.studentId === studentId && s.status === "aprovado" && s.month.startsWith(`${y}-`));
  const sleepDays = new Map<string, number>();
  diary.forEach((e) => {
    if (e.sleep) sleepDays.set(e.date, (sleepDays.get(e.date) ?? 0) + e.sleep.minutes);
  });
  const sleepTotal = [...sleepDays.values()].reduce((n, v) => n + v, 0);
  const isInfantil = db.classes.find((k) => k.id === student.klassId)?.stage === "Educação Infantil";
  const stages = isInfantil ? [] : studentStageAverages(db, a, studentId, y);
  const trackCounts = [...TRACKS.map((t) => ({ id: t.id as string, label: t.label })), { id: "inclusao", label: INCLUSION_TRACK_LABEL }]
    .map((t) => ({ track: t.label, count: recs.filter((x) => x.track === t.id).length }))
    .filter((t, i) => i < TRACKS.length || t.count > 0);
  return {
    studentId,
    name: student.name,
    klassName: db.classes.find((k) => k.id === student.klassId)?.name ?? "",
    year: y,
    years: [thisYear, thisYear - 1],
    attendance: { present: att.present, absent: att.total - att.present, late: att.late, frequency: att.frequency },
    moods: MOODS.map((m) => ({ emoji: m.emoji, label: m.label, count: att.marks.filter((x) => x.mood === m.mood).length })),
    recordsByTrack: trackCounts,
    health: canSeePanels(a.role)
      ? {
          sick: sick.length,
          notices:
            db.alerts.filter((x) => x.studentId === studentId && (x.rule === "passou_mal" || x.rule === "crise_saude") && within(x.createdAt, r)).length +
            (care?.emergencyNotices ?? []).filter((n) => within(n.at, r)).length,
          leaves: leaves.length,
          leaveDays,
          medications: (care?.medications ?? []).reduce((n, m) => n + m.administrations.filter((x) => within(x.at, r)).length, 0),
        }
      : null,
    occurrences: db.occurrences.filter((o) => o.studentId === studentId && within(o.date, r)).length,
    family: {
      notes: db.dailyNotes.filter((n) => n.studentId === studentId && within(n.sentAt, r)).length,
      testimonials: db.testimonials.filter((t) => t.studentId === studentId && within(t.receivedAt, r)).length,
      meetings: db.meetings.filter((m) => m.studentId === studentId && m.status !== "cancelada" && within(m.scheduledAt, r)).length,
      summariesRead: summaries.filter((s) => s.readAt).length,
      summariesSent: summaries.length,
    },
    grades: stages.length ? stages : null,
    diary: { on: isDiaryOn(db, studentId), items: diary.length, averageSleepMinutes: sleepDays.size ? Math.round(sleepTotal / sleepDays.size) : null },
    acceptedSuggestions: db.weeklySuggestions.filter((s) => s.studentId === studentId && (s.status === "aceita" || s.status === "ajustada") && within(s.week, r)).length,
    monthly: (y === thisYear ? monthsOfYear(today) : monthsOfYear(`${y}-12-31`))
      .map((m) => {
        const n = attendanceNumbers(db, ids, m);
        return {
          month: m.from.slice(0, 7),
          label: m.label,
          frequency: n.frequency,
          well: n.well,
          records: recs.filter((x) => within(x.date, m)).length,
          sick: sick.filter((e) => within(e.date, m)).length,
          hasData: n.total > 0,
        };
      })
      .filter((m) => m.hasData || m.records > 0 || m.sick > 0)
      .map(({ hasData: _hasData, ...m }) => m),
  };
}
