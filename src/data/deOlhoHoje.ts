// "De olho hoje": antes de a aula começar, o Kuida sugere à professora 5 crianças da turma para
// observar com mais atenção e registrar naquele dia, em rodízio.
// Regras puras, por turma e por dia. O rodízio NÃO usa humor, alertas, saúde, notas nem
// comportamento: só há quanto tempo a criança não é sugerida. Não há motivo, gravidade nem ranking.
//
// Banco real: tabela `de_olho_hoje` (turma, dia, alunos) preenchida pela função
// `de_olho_hoje(turma, dia)`, que devolve a lista salva ou cria a do dia.
import type { Actor } from "./meetings";
import type { DB, WatchList } from "./types";

export const WATCH_SIZE = 5;
export const WATCH_TITLE = "De olho hoje";
export const WATCH_TEXT = "É a vez destas crianças no rodízio. Todas passam por aqui.";

type WatchDb = Pick<DB, "students" | "classes" | "records" | "audioSubmissions" | "attendance" | "watchLists">;

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parse = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
};
const WEEKDAY = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Só de segunda a sexta: no fim de semana, vale o próximo dia letivo. */
export function schoolDayFor(today: string): string {
  const d = parse(today);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return ymd(d);
}

/** "segunda-feira, 12/10" */
export function watchDayLabel(day: string) {
  return `${WEEKDAY[parse(day).getDay()]}, ${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/** Crianças ativas da turma, na ordem estável do cadastro. */
const classStudents = (db: Pick<DB, "students">, klassId: string) => db.students.filter((s) => s.klassId === klassId);

const wasAbsent = (db: Pick<DB, "attendance">, studentId: string, date: string) => db.attendance.some((m) => m.studentId === studentId && m.date === date && !m.present);

/** Quantos registros e envios da rodada existem sobre a criança (o que vier depois da lista conta como "Registrado"). */
const marks = (db: Pick<DB, "records" | "audioSubmissions">, studentId: string) =>
  db.records.filter((r) => r.studentId === studentId).length + db.audioSubmissions.filter((s) => s.studentId === studentId).length;

/**
 * Quem entra na lista de um dia: primeiro quem está há mais tempo sem ser sugerido (nunca sugerido
 * antes de todos); empate, quem está há mais tempo sem registro; depois, a ordem do cadastro.
 * O dia em que a criança foi sugerida mas faltou não conta: ela volta na próxima lista.
 */
export function pickWatchList(db: WatchDb, klassId: string, date: string): string[] {
  const earlier = db.watchLists.filter((l) => l.klassId === klassId && l.date < date);
  const students = classStudents(db, klassId);
  const lastSuggested = (id: string) => earlier.filter((l) => l.studentIds.includes(id) && !wasAbsent(db, id, l.date)).reduce((max, l) => (l.date > max ? l.date : max), "");
  const lastRecord = (id: string) => db.records.filter((r) => r.studentId === id && r.date < date).reduce((max, r) => (r.date > max ? r.date : max), "");
  return students
    .map((s, order) => ({ id: s.id, order, suggested: lastSuggested(s.id), record: lastRecord(s.id) }))
    .sort((x, y) => x.suggested.localeCompare(y.suggested) || x.record.localeCompare(y.record) || x.order - y.order)
    .slice(0, WATCH_SIZE)
    .map((x) => x.id);
}

/**
 * A lista do dia letivo de uma turma. Depois de salva, NÃO muda ao longo do dia, mesmo que a
 * página seja recarregada ou um registro seja feito. Devolve a lista salva ou cria e salva.
 */
export function ensureWatchList(db: WatchDb, klassId: string, today: string, at: Date = parse(today)): WatchList | null {
  if (!db.classes.some((k) => k.id === klassId)) return null;
  const date = schoolDayFor(today);
  const saved = db.watchLists.find((l) => l.klassId === klassId && l.date === date);
  if (saved) return saved;
  const studentIds = pickWatchList(db, klassId, date);
  const list: WatchList = { klassId, date, studentIds, baseline: Object.fromEntries(studentIds.map((id) => [id, marks(db, id)])), createdAt: at.toISOString() };
  db.watchLists.push(list);
  return list;
}

/** Professora e auxiliar da turma registram; direção e coordenação só leem. Família e psicóloga não veem. */
export function watchAccess(db: Pick<DB, "classes">, a: Actor, klassId: string): "registrar" | "ler" | null {
  if (a.role === "direcao" || a.role === "coordenacao") return "ler";
  const k = db.classes.find((c) => c.id === klassId);
  return a.role === "professora" && !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId) ? "registrar" : null;
}

export interface WatchView {
  klassId: string;
  klassName: string;
  date: string;
  dateLabel: string;
  /** false quando a lista é do próximo dia letivo (hoje não tem aula) */
  isToday: boolean;
  text: string;
  /** na ordem do rodízio; sem motivo, sem pontuação */
  items: { studentId: string; name: string; status: "a_registrar" | "registrado" | "faltou" }[];
  done: number;
  total: number;
  readOnly: boolean;
}

/** O cartão "De olho hoje" de uma turma; null para quem não pode ver. Não grava nada: mostra a lista salva (ou a que seria salva). */
export function watchView(db: WatchDb, a: Actor, klassId: string, today: string): WatchView | null {
  const access = watchAccess(db, a, klassId);
  const klass = db.classes.find((k) => k.id === klassId);
  if (!access || !klass) return null;
  const date = schoolDayFor(today);
  const saved = db.watchLists.find((l) => l.klassId === klassId && l.date === date);
  const ids = saved?.studentIds ?? pickWatchList(db, klassId, date);
  const items = ids.flatMap((id) => {
    const st = db.students.find((s) => s.id === id);
    if (!st) return [];
    const registered = !!saved && marks(db, id) > (saved.baseline[id] ?? 0);
    const status = registered ? ("registrado" as const) : wasAbsent(db, id, date) ? ("faltou" as const) : ("a_registrar" as const);
    return [{ studentId: id, name: st.name, status }];
  });
  return {
    klassId,
    klassName: klass.name,
    date,
    dateLabel: watchDayLabel(date),
    isToday: date === today,
    text: WATCH_TEXT,
    items,
    done: items.filter((i) => i.status === "registrado").length,
    total: items.length,
    readOnly: access === "ler",
  };
}

export function withWatchDefaults(db: DB): DB {
  db.watchLists = db.watchLists ?? [];
  return db;
}
