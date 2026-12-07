// Indicadores de evolução do aluno — regras puras, sem tela.
//
// A ficha do aluno (professora, coordenação) e o Portal da Família leem os MESMOS cálculos daqui,
// para os números baterem nas duas visões. A diferença é só o que sai:
//   - escola: studentEvolution() devolve situação + o resumo interno de cada trilha;
//   - família: familyTrackEvolution() devolve só a situação, e só dos meses cujo resumo a
//     coordenação já aprovou e enviou. O texto interno (MonthTrack.summary) nunca sai.
//
// Banco real: `trilhas_mes` lida pela escola via RLS; para a família, parte da função
// `familia_comparativo(...)` (SECURITY DEFINER), que devolve só situação por trilha e mês.

import { MONTH_LABEL, TRACKS, type DB, type Discipline, type Situation, type TrackId } from "./types";

type TrackDb = Pick<DB, "monthTracks">;

/** Situação de uma trilha no mês: basta um item em atenção para a trilha pedir atenção. */
export function trackSituation(db: TrackDb, studentId: string, track: TrackId, month: string): Situation | null {
  const items = db.monthTracks.filter((m) => m.studentId === studentId && m.track === track && m.month === month);
  if (!items.length) return null;
  if (items.some((i) => i.situation === "atencao")) return "atencao";
  if (items.some((i) => i.situation === "avancou")) return "avancou";
  return "estavel";
}

export interface TrackIndicator {
  track: TrackId;
  label: string;
  description: string;
  /** situação da trilha no mês (mesma regra da lista de alunos) */
  situation: Situation;
  /** um item por disciplina em Aprendizagem; um item só nas outras trilhas */
  items: { id: string; discipline?: Discipline; situation: Situation; summary: string }[];
}

export interface MonthEvolution {
  month: string;
  label: string;
  /** vazio = mês sem registro */
  tracks: TrackIndicator[];
}

const monthLabel = (ym: string) => MONTH_LABEL[ym] ?? ym;

/** As trilhas do aluno em cada mês pedido, na ordem pedida. É o que a ficha do aluno mostra. */
export function studentEvolution(db: TrackDb, studentId: string, months: string[]): MonthEvolution[] {
  return months.map((month) => ({
    month,
    label: monthLabel(month),
    tracks: TRACKS.flatMap((t): TrackIndicator[] => {
      const situation = trackSituation(db, studentId, t.id, month);
      if (!situation) return [];
      const items = db.monthTracks
        .filter((m) => m.studentId === studentId && m.track === t.id && m.month === month)
        .map((m) => ({ id: m.id, ...(m.discipline ? { discipline: m.discipline } : {}), situation: m.situation, summary: m.summary }));
      return [{ track: t.id, label: t.label, description: t.description, situation, items }];
    }),
  }));
}

export type SituationTally = Record<Situation, number>;

/** Quantas trilhas avançaram, seguiram estáveis ou pedem atenção nos meses dados. */
export function situationTally(months: Pick<MonthEvolution, "tracks">[]): SituationTally {
  const tally: SituationTally = { avancou: 0, estavel: 0, atencao: 0 };
  months.forEach((m) => m.tracks.forEach((t) => tally[t.situation]++));
  return tally;
}

// ---------- visão da família ----------

/** Como a família lê cada situação: sem jargão. */
export const FAMILY_SITUATION_LABEL: Record<Situation, string> = {
  avancou: "Avançou",
  estavel: "Seguiu bem",
  atencao: "Pede mais apoio",
};

/** Meses cujo resumo a coordenação já aprovou: só esses indicadores saem para a família. */
export function monthsSharedWithFamily(db: Pick<DB, "summaries">, studentId: string): Set<string> {
  return new Set(db.summaries.filter((s) => s.studentId === studentId && s.status === "aprovado").map((s) => s.month));
}

/** Meses (yyyy-mm) tocados por um intervalo de dias. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = [Number(from.slice(0, 4)), Number(from.slice(5, 7))];
  const end = to.slice(0, 7);
  for (let i = 0; i < 36; i++) {
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    if (ym > end) break;
    out.push(ym);
    if (++m > 12) [y, m] = [y + 1, 1];
  }
  return out;
}

export interface FamilyMonthIndicator {
  month: string;
  label: string;
  situation: Situation;
  /** por disciplina, só em Aprendizagem; nunca traz o texto interno */
  items: { discipline?: Discipline; situation: Situation }[];
}

export interface FamilyTrackRow {
  track: TrackId;
  label: string;
  description: string;
  current: FamilyMonthIndicator[];
  previous: FamilyMonthIndicator[];
  /** último mês do período comparado com o último mês do período anterior; null sem os dois */
  trend: "melhor" | "igual" | "apoio" | null;
  trendText: string | null;
}

export interface FamilyTrackEvolution {
  tracks: FamilyTrackRow[];
  tally: { current: SituationTally; previous: SituationTally | null };
  /** meses do período em que a escola já tem registros, mas o resumo ainda não foi aprovado */
  pendingMonths: string[];
  /** true quando nenhum mês dos dois períodos tem indicador liberado */
  empty: boolean;
}

interface Range {
  label: string;
  from: string;
  to: string;
}

const SCORE: Record<Situation, number> = { atencao: 0, estavel: 1, avancou: 2 };

/**
 * As trilhas de UM filho num período e no período anterior, do jeito que a família vê.
 * Só é chamada por portal.ts, depois de conferir que a criança é do responsável logado.
 */
export function familyTrackEvolution(
  db: Pick<DB, "monthTracks" | "summaries">,
  studentId: string,
  period: Range,
  previous: Range | null,
  today: string,
): FamilyTrackEvolution {
  const shared = monthsSharedWithFamily(db, studentId);
  const monthsOf = (r: Range | null) => (r ? monthsBetween(r.from, r.to).filter((m) => m <= today.slice(0, 7)) : []);
  const visible = (r: Range | null) => studentEvolution(db, studentId, monthsOf(r).filter((m) => shared.has(m)));
  const [cur, prev] = [visible(period), visible(previous)];

  const cells = (months: MonthEvolution[], track: TrackId) =>
    months.flatMap((m): FamilyMonthIndicator[] => {
      const t = m.tracks.find((x) => x.track === track);
      if (!t) return [];
      return [{
        month: m.month,
        label: m.label,
        situation: t.situation,
        items: t.items.length > 1 || t.items[0]?.discipline ? t.items.map((i) => ({ ...(i.discipline ? { discipline: i.discipline } : {}), situation: i.situation })) : [],
      }];
    });

  const tracks = TRACKS.flatMap((t): FamilyTrackRow[] => {
    const [c, p] = [cells(cur, t.id), cells(prev, t.id)];
    if (!c.length && !p.length) return [];
    const [last, before] = [c[c.length - 1], p[p.length - 1]];
    let trend: FamilyTrackRow["trend"] = null;
    let trendText: string | null = null;
    if (last && before) {
      const diff = SCORE[last.situation] - SCORE[before.situation];
      trend = diff > 0 ? "melhor" : diff < 0 ? "apoio" : "igual";
      const ref = before.label.toLowerCase();
      trendText = diff > 0 ? `Melhor do que em ${ref}` : diff < 0 ? `Pede mais apoio do que em ${ref}` : `Igual a ${ref}`;
    }
    return [{ track: t.id, label: t.label, description: t.description, current: c, previous: p, trend, trendText }];
  });

  const pendingMonths = monthsOf(period).filter((m) => !shared.has(m) && db.monthTracks.some((x) => x.studentId === studentId && x.month === m));
  return {
    tracks,
    tally: { current: situationTally(cur), previous: previous ? situationTally(prev) : null },
    pendingMonths: pendingMonths.map(monthLabel),
    empty: tracks.length === 0,
  };
}
