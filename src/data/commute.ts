// Deslocamento até a escola: regras puras, sem UI.
// Banco real: função `painel_deslocamento(periodo, turma)` sobre `alunos.faixa_distancia`
// e `chamada_marcacoes`. Só sai número agrupado por faixa; nome, CEP e endereço nunca saem daqui.
import { roleAllows } from "./permissoes";
import {
  DISTANCE_BANDS,
  DISTANCE_BAND_LABEL,
  type ArrivalMood,
  type AttendanceMark,
  type DB,
  type DistanceBand,
  type Role,
  type Student,
} from "./types";

/** Uma faixa só mostra números com pelo menos este número de alunos (vale depois dos filtros). */
export const MIN_GROUP = 10;
/** Diferença mínima, em pontos percentuais, para virar ponto de atenção. */
export const MIN_DIFF = 5;
export const MAX_HIGHLIGHTS = 3;

export const COMMUTE_MSG = {
  onlyDirection: "Só a direção pode ver o painel de deslocamento.",
  fewStudents: "Poucos alunos para comparar (menos de 10)",
  noDifference: "Nenhuma diferença relevante entre as faixas neste período.",
} as const;

export const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"] as const;
const WEEKDAY_PHRASE = [
  "às segundas-feiras",
  "às terças-feiras",
  "às quartas-feiras",
  "às quintas-feiras",
  "às sextas-feiras",
] as const;
const BAND_PHRASE: Record<DistanceBand, string> = {
  ate_1km: "Alunos a até 1 km",
  "1_3km": "Alunos entre 1 e 3 km",
  "3_5km": "Alunos entre 3 e 5 km",
  mais_5km: "Alunos a mais de 5 km",
};

export interface CommuteFilters {
  /** últimos dias letivos */
  days: 20 | 40;
  /** undefined = todas as turmas */
  klassId?: string;
}

export interface CommuteNumbers {
  students: number;
  /** % de presença */
  presence: number;
  /** % de atrasos entre os presentes */
  late: number;
  /** % de chegadas "triste" entre os presentes */
  sad: number;
  /** % de presença de segunda a sexta */
  byWeekday: [number, number, number, number, number];
}

export interface CommuteBandResult {
  band: DistanceBand;
  label: string;
  /** null quando a faixa tem menos de 10 alunos: nenhum número é mostrado */
  numbers: CommuteNumbers | null;
}

export interface CommuteReport {
  period: { from: string; to: string; days: number } | null;
  bands: CommuteBandResult[];
  /** média dos alunos com faixa informada; null se forem menos de 10 */
  school: CommuteNumbers | null;
  /** alunos sem CEP informado, fora do cálculo */
  withoutBand: number;
  /** no máximo 3 frases; vazio = nenhuma diferença relevante */
  highlights: string[];
}

/** No padrão, só a direção; a matriz de permissões da escola pode liberar a outros perfis. */
export function canSeeCommute(a: { role: Role }, db: Pick<Partial<DB>, "permissionOverrides"> = {}) {
  return roleAllows(db.permissionOverrides, a.role, "deslocamento", "ver");
}

/** 0 = segunda … 4 = sexta; -1 para fim de semana. Usa UTC para dar igual no servidor e no navegador. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return wd >= 1 && wd <= 5 ? wd - 1 : -1;
}

const pct = (part: number, total: number) => (total === 0 ? 0 : (part / total) * 100);
const fmt = (n: number) => `${Math.round(n)}%`;

function numbersOf(studentIds: Set<string>, marks: AttendanceMark[]): CommuteNumbers {
  let total = 0;
  let present = 0;
  let late = 0;
  let sad = 0;
  const dayTotal = [0, 0, 0, 0, 0];
  const dayPresent = [0, 0, 0, 0, 0];
  for (const m of marks) {
    if (!studentIds.has(m.studentId)) continue;
    total++;
    const wd = weekdayIndex(m.date);
    if (wd >= 0) dayTotal[wd] = (dayTotal[wd] ?? 0) + 1;
    if (!m.present) continue;
    present++;
    if (wd >= 0) dayPresent[wd] = (dayPresent[wd] ?? 0) + 1;
    if (m.late) late++;
    if (m.mood === "triste") sad++;
  }
  const day = (i: number) => pct(dayPresent[i] ?? 0, dayTotal[i] ?? 0);
  return {
    students: studentIds.size,
    presence: pct(present, total),
    late: pct(late, present),
    sad: pct(sad, present),
    byWeekday: [day(0), day(1), day(2), day(3), day(4)],
  };
}

/**
 * Calcula o painel. Lança erro se quem pede não é da direção.
 * O resultado não carrega id nem nome de aluno, só contagens e percentuais por faixa.
 */
export function commuteReport(
  db: Pick<DB, "students" | "attendance"> & Pick<Partial<DB>, "permissionOverrides">,
  actor: { role: Role },
  filters: CommuteFilters,
): CommuteReport {
  if (!canSeeCommute(actor, db)) throw new Error(COMMUTE_MSG.onlyDirection);

  const inScope = db.students.filter((s) => !filters.klassId || s.klassId === filters.klassId);
  const withBand = inScope.filter((s) => s.distanceBand);
  const withoutBand = inScope.length - withBand.length;

  const dates = [...new Set(db.attendance.map((m) => m.date))].sort().slice(-filters.days);
  const dateSet = new Set(dates);
  const marks = db.attendance.filter((m) => dateSet.has(m.date));
  const first = dates[0];
  const last = dates[dates.length - 1];

  const school =
    withBand.length >= MIN_GROUP ? numbersOf(new Set(withBand.map((s) => s.id)), marks) : null;

  const bands: CommuteBandResult[] = DISTANCE_BANDS.map((band) => {
    const ids = new Set(withBand.filter((s) => s.distanceBand === band).map((s) => s.id));
    return {
      band,
      label: DISTANCE_BAND_LABEL[band],
      numbers: ids.size >= MIN_GROUP ? numbersOf(ids, marks) : null,
    };
  });

  return {
    period: first && last ? { from: first, to: last, days: dates.length } : null,
    bands,
    school,
    withoutBand,
    highlights: school ? buildHighlights(bands, school) : [],
  };
}

function buildHighlights(bands: CommuteBandResult[], school: CommuteNumbers): string[] {
  const found: { diff: number; text: string }[] = [];
  for (const b of bands) {
    const n = b.numbers;
    if (!n) continue; // menos de 10 alunos: nunca vira ponto de atenção
    const who = BAND_PHRASE[b.band];

    // dia da semana com a maior queda de presença (só o pior dia de cada faixa)
    let worst = -1;
    let worstDiff = 0;
    n.byWeekday.forEach((v, i) => {
      const diff = (school.byWeekday[i] ?? 0) - v;
      if (diff > worstDiff) {
        worstDiff = diff;
        worst = i;
      }
    });
    const presenceDiff = school.presence - n.presence;
    if (worst >= 0 && worstDiff >= MIN_DIFF && worstDiff > presenceDiff) {
      found.push({
        diff: worstDiff,
        text: `${who} faltam mais ${WEEKDAY_PHRASE[worst]} (${fmt(n.byWeekday[worst] ?? 0)} de presença contra ${fmt(school.byWeekday[worst] ?? 0)} na escola). Vale conversar com as famílias sobre transporte.`,
      });
    } else if (presenceDiff >= MIN_DIFF) {
      found.push({
        diff: presenceDiff,
        text: `${who} faltam mais no período (${fmt(n.presence)} de presença contra ${fmt(school.presence)} na escola). Vale conversar com as famílias sobre transporte.`,
      });
    }

    const lateDiff = n.late - school.late;
    if (lateDiff >= MIN_DIFF) {
      found.push({
        diff: lateDiff,
        text: `${who} chegam atrasados com mais frequência (${fmt(n.late)} das chegadas contra ${fmt(school.late)} na escola). Vale rever o horário de entrada ou a rota do transporte.`,
      });
    }

    const sadDiff = n.sad - school.sad;
    if (sadDiff >= MIN_DIFF) {
      found.push({
        diff: sadDiff,
        text: `${who} chegam tristes com mais frequência (${fmt(n.sad)} das chegadas contra ${fmt(school.sad)} na escola). Vale combinar um acolhimento na chegada e ouvir as famílias sobre o trajeto.`,
      });
    }
  }
  return found
    .sort((a, b) => b.diff - a.diff)
    .slice(0, MAX_HIGHLIGHTS)
    .map((f) => f.text);
}

// ---------- dados fictícios ----------

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Último dia letivo da demonstração (uma sexta-feira). */
const LAST_SCHOOL_DAY = "2026-10-09";
const SEED_DAYS = 40;
const WITHOUT_BAND = 5;
const SHARE: [DistanceBand, number][] = [
  ["ate_1km", 0.3],
  ["1_3km", 0.35],
  ["3_5km", 0.2],
  ["mais_5km", 0.15],
];
const MOODS: [ArrivalMood, number][] = [
  ["feliz", 0.4],
  ["neutro", 0.25],
  ["falante", 0.15],
  ["pensativo", 0.12],
  ["triste", 0.08],
];

/** Os últimos `count` dias letivos (segunda a sexta), do mais antigo para o mais recente. */
export function schoolDays(lastDay: string, count: number): string[] {
  const [y, m, d] = lastDay.split("-").map(Number);
  const cur = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const out: string[] = [];
  while (out.length < count) {
    const wd = cur.getUTCDay();
    if (wd >= 1 && wd <= 5) out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() - 1);
  }
  return out.reverse();
}

/**
 * Faixas de distância (cerca de 30% / 35% / 20% / 15%, e 5 alunos sem CEP) e a chamada dos
 * últimos 40 dias letivos. Padrão leve: quem mora a mais de 5 km falta e se atrasa um pouco
 * mais, principalmente às segundas-feiras. O humor de chegada não depende da faixa.
 */
export function buildCommuteSeed(students: Pick<Student, "id" | "klassId">[]): {
  bands: Record<string, DistanceBand | null>;
  marks: AttendanceMark[];
} {
  const rand = rng(20261009);
  const n = students.length;
  const none = Math.min(WITHOUT_BAND, n);
  const pool: (DistanceBand | null)[] = Array.from({ length: none }, () => null);
  const rest = n - none;
  SHARE.forEach(([band, share], i) => {
    const count = i === SHARE.length - 1 ? n - pool.length : Math.round(rest * share);
    for (let k = 0; k < count && pool.length < n; k++) pool.push(band);
  });
  // embaralha com semente fixa
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const a = pool[i] ?? null;
    pool[i] = pool[j] ?? null;
    pool[j] = a;
  }

  const bands: Record<string, DistanceBand | null> = {};
  students.forEach((s, i) => {
    bands[s.id] = pool[i] ?? null;
  });

  const days = schoolDays(LAST_SCHOOL_DAY, SEED_DAYS);
  const marks: AttendanceMark[] = [];
  let id = 1;
  students.forEach((s) => {
    const band = bands[s.id] ?? null;
    const far = band === "mais_5km";
    const baseAbsence = 0.03 + rand() * 0.04 + (far ? 0.03 : 0);
    const baseLate = 0.04 + rand() * 0.04 + (far ? 0.05 : 0);
    days.forEach((date) => {
      const monday = weekdayIndex(date) === 0;
      const present = rand() >= baseAbsence + (far && monday ? 0.1 : 0);
      const late = present && rand() < baseLate + (far && monday ? 0.04 : 0);
      let mood: ArrivalMood | null = null;
      if (present) {
        let r = rand();
        mood = "feliz";
        for (const [m, share] of MOODS) {
          if (r < share) {
            mood = m;
            break;
          }
          r -= share;
        }
      }
      marks.push({ id: `ch-${id++}`, studentId: s.id, klassId: s.klassId, date, present, late, mood });
    });
  });
  return { bands, marks };
}

/** Dados salvos antes deste painel ganham faixa e chamada sem trocar a chave de armazenamento. */
export function withCommuteDefaults(db: DB): DB {
  const needsBands = db.students.some((s) => s.distanceBand === undefined);
  if (!needsBands && db.attendance) return db;
  const seed = buildCommuteSeed(db.students);
  db.students.forEach((s) => {
    if (s.distanceBand === undefined) s.distanceBand = db.attendance ? null : (seed.bands[s.id] ?? null);
  });
  db.attendance ??= seed.marks;
  return db;
}
