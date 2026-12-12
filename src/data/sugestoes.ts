// Sugestão semanal (copiloto pedagógico) — regras puras, sem UI e sem estado global.
// Toda semana o Kuida olha registros, chamada e humor e, só quando há um padrão, propõe até
// 3 ações à coordenação. Uma pessoa decide; nada vira plano sozinho. A família nunca lê nada
// daqui. Na demonstração as sugestões são fictícias (seedSuggestions); não há chamada de IA.
// Banco real: tabelas `sugestoes_semanais` e `combinados`, com RLS só para direção e
// coordenação; a professora lê apenas `combinados_da_turma(turma)` e `perguntas_guia(turma)`.
import { DEMO_TODAY } from "./depoimentos";
import { SUPPORT_CARDS } from "./inclusao-biblioteca";
import type { Actor } from "./meetings";
import { reportAuthorName } from "./relatos";
import { hasLabelOrDiagnosis } from "./rounds";
import type {
  DB,
  Record_,
  Role,
  SuggestionAction,
  SuggestionAudience,
  SuggestionDiscardReason,
  SuggestionSignal,
  SuggestionStatus,
  WeeklyAgreement,
  WeeklySuggestion,
} from "./types";

export const MAX_SUGGESTION_ACTIONS = 3;
export const ACTION_MIN_TEXT = 5;
export const ACTION_MAX_TEXT = 200;

export const SIGNAL_LABEL: Record<SuggestionSignal, string> = {
  trilha_repetida: "Mesmo tema várias vezes",
  para_acolher: "Para acolher",
  frequencia_abaixo_75: "Frequência abaixo de 75%",
  frequencia_caindo: "Frequência caindo",
  acompanhar_acao: "Acompanhar combinado",
};

export const AUDIENCE_LABEL: Record<SuggestionAudience, string> = {
  professora: "Professora",
  coordenacao: "Coordenação",
  familia: "Conversar com a família",
};

export const SUGGESTION_AUDIENCES: SuggestionAudience[] = ["professora", "coordenacao", "familia"];

export const STATUS_LABEL: Record<SuggestionStatus, string> = {
  nova: "Nova",
  aceita: "Aceita",
  ajustada: "Ajustada",
  descartada: "Descartada",
  expirada: "Expirada",
};

export const DISCARD_REASON_LABEL: Record<SuggestionDiscardReason, string> = {
  ja_cuidando: "Já estamos cuidando",
  nao_faz_sentido: "Não faz sentido",
  outro: "Outro",
};

export const DISCARD_REASONS: SuggestionDiscardReason[] = ["ja_cuidando", "nao_faz_sentido", "outro"];

export const SUGGESTION_FOOTER = "Sugestões geradas pelo Kuida a partir dos registros. Não são diagnóstico. Uma pessoa decide.";
export const PENDING_RECORDS_NOTICE = "Usa registros que ainda aguardam aprovação.";
export const SCHOOL_PROTOCOL_SOURCE = "Protocolo Para acolher da escola";
export const OWN_AGREEMENT_SOURCE = "Combinado escrito pela coordenação";

export const SUGGESTION_MSG = {
  notAllowed: "As sugestões da semana são só para a direção e a coordenação.",
  notFound: "Sugestão não encontrada.",
  alreadyDecided: "Esta sugestão já foi decidida.",
  minActions: "Deixe pelo menos 1 ação.",
  maxActions: `São no máximo ${MAX_SUGGESTION_ACTIONS} ações por criança.`,
  actionText: `Cada ação precisa ter entre ${ACTION_MIN_TEXT} e ${ACTION_MAX_TEXT} caracteres.`,
  actionLabel: "Escreva o que fazer, a partir do que foi visto. Rótulos sobre a criança não entram no Kuida.",
  dueDate: "Escolha um prazo para cada ação.",
  reasonRequired: "Escolha o motivo para descartar.",
  reasonText: "Conte em poucas palavras o motivo.",
  agreementNotFound: "Combinado não encontrado.",
  agreementNotYours: "Este combinado não é da sua turma.",
  agreementDone: "Este combinado já foi marcado como feito.",
} as const;

const fail = (msg: string): never => {
  throw new Error(msg);
};

type SugDb = Pick<DB, "weeklySuggestions" | "students" | "classes" | "records" | "people" | "teachers" | "psychologist">;

/** Só direção e coordenação veem e decidem. Trava fixa: a matriz não amplia. */
export const canSeeSuggestions = (role: Role) => role === "direcao" || role === "coordenacao";

// ---------- datas ----------

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const stamp = (d: Date) => `${ymd(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const parseDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const addDays = (iso: string, n: number) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

/** Segunda-feira da semana de uma data (yyyy-mm-dd). */
export function weekOf(date: Date | string): string {
  const d = typeof date === "string" ? parseDay(date) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
}

/** Prazo padrão de um combinado: a próxima sexta-feira (o próprio dia, se for sexta). */
export function nextFriday(date: Date | string): string {
  const d = typeof date === "string" ? parseDay(date) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + ((5 - d.getDay() + 7) % 7));
  return ymd(d);
}

/** "semana 5 a 9/10" (segunda a sexta); "semana 28/09 a 2/10" quando vira o mês. */
export function weekLabel(week: string): string {
  const mon = parseDay(week);
  const fri = parseDay(addDays(week, 4));
  const end = `${fri.getDate()}/${p2(fri.getMonth() + 1)}`;
  const start = mon.getMonth() === fri.getMonth() ? `${mon.getDate()}` : `${mon.getDate()}/${p2(mon.getMonth() + 1)}`;
  return `semana ${start} a ${end}`;
}

/** "sex., 09/10" */
export function dueLabel(dueDate: string): string {
  const d = parseDay(dueDate);
  const wd = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."][d.getDay()] ?? "";
  return `${wd}, ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
}

export const isValidDay = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && ymd(parseDay(iso)) === iso;

// ---------- leitura (direção e coordenação) ----------

export interface SeenView {
  text: string;
  /** registros numerados em sequência no cartão: "registro 1, 2…" */
  records: { id: string; n: number }[];
}

export interface SuggestionView extends Omit<WeeklySuggestion, "seen"> {
  studentName: string;
  klassName: string;
  weekLabel: string;
  seen: SeenView[];
}

export type SuggestionTab = "novas" | "decididas" | "expiradas";

const TAB_OF: Record<SuggestionStatus, SuggestionTab> = {
  nova: "novas",
  aceita: "decididas",
  ajustada: "decididas",
  descartada: "decididas",
  expirada: "expiradas",
};

export const tabOf = (status: SuggestionStatus) => TAB_OF[status];

function toView(db: SugDb, s: WeeklySuggestion): SuggestionView {
  let n = 0;
  const existing = new Set(db.records.map((r) => r.id));
  return {
    ...s,
    studentName: db.students.find((x) => x.id === s.studentId)?.name ?? "Aluno",
    klassName: db.classes.find((k) => k.id === s.klassId)?.name ?? "",
    weekLabel: weekLabel(s.week),
    seen: s.seen.map((v) => ({ text: v.text, records: v.recordIds.filter((id) => existing.has(id)).map((id) => ({ id, n: ++n })) })),
  };
}

/** Sempre pelo nome da criança. Nunca por sinal, quantidade de registros ou qualquer pontuação. */
const byStudentName = (a: SuggestionView, b: SuggestionView) => a.studentName.localeCompare(b.studentName, "pt-BR");

export interface SuggestionGroup {
  klassId: string;
  klassName: string;
  items: SuggestionView[];
}

export interface SuggestionBoard {
  /** semanas que têm sugestão, da mais recente para a mais antiga */
  weeks: string[];
  week: string;
  counts: Record<SuggestionTab, number>;
  groups: SuggestionGroup[];
}

const EMPTY_BOARD: SuggestionBoard = { weeks: [], week: "", counts: { novas: 0, decididas: 0, expiradas: 0 }, groups: [] };

/**
 * A tela "Sugestões da semana": agrupada por turma (na ordem das turmas da escola) e, dentro
 * da turma, pelo nome da criança. Semana inválida cai na mais recente.
 * Banco real: view `sugestoes_da_semana(semana, turma)`.
 */
export function suggestionBoard(db: SugDb, a: Pick<Actor, "role">, f: { week?: string | undefined; klassId?: string | undefined; tab: SuggestionTab }): SuggestionBoard {
  if (!canSeeSuggestions(a.role)) return EMPTY_BOARD;
  const weeks = [...new Set(db.weeklySuggestions.map((s) => s.week))].sort().reverse();
  const week = f.week && weeks.includes(f.week) ? f.week : (weeks[0] ?? "");
  const klassId = f.klassId && db.classes.some((k) => k.id === f.klassId) ? f.klassId : undefined;
  const inScope = db.weeklySuggestions.filter((s) => s.week === week && (!klassId || s.klassId === klassId));
  const counts = { novas: 0, decididas: 0, expiradas: 0 };
  inScope.forEach((s) => counts[TAB_OF[s.status]]++);
  const groups = db.classes
    .map((k) => ({
      klassId: k.id,
      klassName: k.name,
      items: inScope.filter((s) => s.klassId === k.id && TAB_OF[s.status] === f.tab).map((s) => toView(db, s)).sort(byStudentName),
    }))
    .filter((g) => g.items.length > 0);
  return { weeks, week, counts, groups };
}

/** Número do item do menu: sugestões ainda sem decisão. */
export function newSuggestionsCount(db: Pick<DB, "weeklySuggestions">, role: Role): number {
  if (!canSeeSuggestions(role)) return 0;
  return (db.weeklySuggestions ?? []).filter((s) => s.status === "nova").length;
}

/** Histórico das semanas na ficha do aluno, da mais recente para a mais antiga. */
export function studentSuggestions(db: SugDb, a: Pick<Actor, "role">, studentId: string): SuggestionView[] {
  if (!canSeeSuggestions(a.role)) return [];
  return db.weeklySuggestions
    .filter((s) => s.studentId === studentId)
    .sort((x, y) => y.week.localeCompare(x.week))
    .map((s) => toView(db, s));
}

// ---------- decisão (direção e coordenação) ----------

function openSuggestion(db: SugDb, a: Actor, id: string): WeeklySuggestion {
  if (!canSeeSuggestions(a.role)) fail(SUGGESTION_MSG.notAllowed);
  const s = db.weeklySuggestions.find((x) => x.id === id) ?? fail(SUGGESTION_MSG.notFound);
  if (s.status !== "nova") fail(SUGGESTION_MSG.alreadyDecided);
  return s;
}

const decisionBy = (db: SugDb, a: Actor, at: Date) => ({ by: reportAuthorName(db, a), role: a.role, at: stamp(at) });

/** Aceitar: cada ação vira um combinado com prazo na próxima sexta-feira. */
export function acceptSuggestion(db: SugDb, a: Actor, id: string, at: Date): WeeklySuggestion {
  const s = openSuggestion(db, a, id);
  const dueDate = nextFriday(at);
  s.agreements = s.actions.map((act, i) => ({ id: `${s.id}-c${i + 1}`, text: act.text, forWhom: act.forWhom, dueDate, why: act.why, source: act.source }));
  s.status = "aceita";
  s.decision = decisionBy(db, a, at);
  return s;
}

export interface AdjustedAction {
  text: string;
  forWhom: SuggestionAudience;
  dueDate: string;
  /** posição da ação original que foi editada; ausente = ação nova, escrita pela pessoa */
  originalIndex?: number;
}

/** Por que o ajuste não pode ser salvo; null = pode. */
export function adjustBlockReason(actions: readonly AdjustedAction[]): string | null {
  if (actions.length < 1) return SUGGESTION_MSG.minActions;
  if (actions.length > MAX_SUGGESTION_ACTIONS) return SUGGESTION_MSG.maxActions;
  for (const act of actions) {
    const t = act.text.trim();
    if (t.length < ACTION_MIN_TEXT || t.length > ACTION_MAX_TEXT) return SUGGESTION_MSG.actionText;
    if (hasLabelOrDiagnosis(t)) return SUGGESTION_MSG.actionLabel;
    if (!SUGGESTION_AUDIENCES.includes(act.forWhom)) return SUGGESTION_MSG.actionText;
    if (!isValidDay(act.dueDate)) return SUGGESTION_MSG.dueDate;
  }
  return null;
}

/** Ajustar: a pessoa edita texto, para quem e prazo, remove ou acrescenta (1 a 3). Salva como "ajustada". */
export function adjustSuggestion(db: SugDb, a: Actor, id: string, actions: AdjustedAction[], at: Date): WeeklySuggestion {
  const s = openSuggestion(db, a, id);
  const reason = adjustBlockReason(actions);
  if (reason) fail(reason);
  s.agreements = actions.map((act, i) => {
    const original = act.originalIndex !== undefined ? s.actions[act.originalIndex] : undefined;
    return {
      id: `${s.id}-c${i + 1}`,
      text: act.text.trim(),
      forWhom: act.forWhom,
      dueDate: act.dueDate,
      ...(original ? { why: original.why, source: original.source } : { source: OWN_AGREEMENT_SOURCE }),
    };
  });
  s.status = "ajustada";
  s.decision = decisionBy(db, a, at);
  return s;
}

/** Descartar: o motivo é obrigatório; "Outro" pede um texto. */
export function discardSuggestion(db: SugDb, a: Actor, id: string, input: { reason?: SuggestionDiscardReason | undefined; text?: string | undefined }, at: Date): WeeklySuggestion {
  const s = openSuggestion(db, a, id);
  const reason = input.reason && DISCARD_REASONS.includes(input.reason) ? input.reason : fail(SUGGESTION_MSG.reasonRequired);
  const text = (input.text ?? "").trim();
  if (reason === "outro" && text.length < 3) fail(SUGGESTION_MSG.reasonText);
  s.status = "descartada";
  s.agreements = [];
  s.decision = { ...decisionBy(db, a, at), reason, ...(reason === "outro" ? { reasonText: text } : {}) };
  return s;
}

/** Sugestão sem decisão quando a semana seguinte começa fica "expirada". */
export function expireSuggestions(db: Pick<DB, "weeklySuggestions">, now: Date): number {
  const current = weekOf(now);
  let n = 0;
  db.weeklySuggestions.forEach((s) => {
    if (s.status === "nova" && s.week < current) {
      s.status = "expirada";
      n++;
    }
  });
  return n;
}

// ---------- combinados (professora, na Rodada de áudios) ----------

const teaches = (db: Pick<DB, "classes">, a: Actor, klassId: string) => {
  const k = db.classes.find((x) => x.id === klassId);
  return !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
};

/** Quem lê os combinados de uma turma: direção, coordenação e a professora da própria turma. */
const readsClassAgreements = (db: Pick<DB, "classes">, a: Actor, klassId: string) =>
  canSeeSuggestions(a.role) || (a.role === "professora" && teaches(db, a, klassId));

const decided = (s: WeeklySuggestion) => s.status === "aceita" || s.status === "ajustada";

export interface AgreementView extends WeeklyAgreement {
  suggestionId: string;
  studentId: string;
  studentName: string;
}

/**
 * "Combinados da semana" da Rodada: só os combinados para a professora, ainda não feitos, dos
 * alunos da turma. A professora nunca recebe sinais, o que o Kuida viu nem sugestões sem decisão.
 * Banco real: função `combinados_da_turma(turma)`.
 */
export function classAgreements(db: SugDb, a: Actor, klassId: string): AgreementView[] {
  if (!readsClassAgreements(db, a, klassId)) return [];
  return db.weeklySuggestions
    .filter((s) => s.klassId === klassId && decided(s))
    .flatMap((s) =>
      s.agreements
        .filter((c) => c.forWhom === "professora" && !c.doneAt)
        .map((c) => ({ ...c, suggestionId: s.id, studentId: s.studentId, studentName: db.students.find((x) => x.id === s.studentId)?.name ?? "Aluno" })),
    )
    .sort((x, y) => x.studentName.localeCompare(y.studentName, "pt-BR") || x.dueDate.localeCompare(y.dueDate));
}

/**
 * "Pergunta guia" ao lado do nome do aluno: a pergunta das sugestões já decididas (aceitas ou
 * ajustadas) desta semana e da anterior. Banco real: função `perguntas_guia(turma)`.
 */
export function guideQuestions(db: SugDb, a: Actor, klassId: string, now: Date): Record<string, string> {
  if (!readsClassAgreements(db, a, klassId)) return {};
  const since = addDays(weekOf(now), -7);
  const out: Record<string, string> = {};
  db.weeklySuggestions
    .filter((s) => s.klassId === klassId && decided(s) && s.week >= since && s.question.trim())
    .sort((x, y) => x.week.localeCompare(y.week))
    .forEach((s) => {
      out[s.studentId] = s.question;
    });
  return out;
}

/**
 * "Feito", com o "Como foi?" opcional. A professora marca só os combinados dela, da própria
 * turma; direção e coordenação marcam qualquer um.
 */
export function markAgreementDone(db: SugDb, a: Actor, suggestionId: string, agreementId: string, howItWent: string, at: Date): WeeklyAgreement {
  const s = db.weeklySuggestions.find((x) => x.id === suggestionId && decided(x)) ?? fail(SUGGESTION_MSG.agreementNotFound);
  const c = s.agreements.find((x) => x.id === agreementId) ?? fail(SUGGESTION_MSG.agreementNotFound);
  const mine = a.role === "professora" && c.forWhom === "professora" && teaches(db, a, s.klassId);
  if (!canSeeSuggestions(a.role) && !mine) fail(a.role === "professora" ? SUGGESTION_MSG.agreementNotYours : SUGGESTION_MSG.notAllowed);
  if (c.doneAt) fail(SUGGESTION_MSG.agreementDone);
  const how = howItWent.trim().slice(0, 500);
  c.doneAt = stamp(at);
  c.doneBy = reportAuthorName(db, a);
  if (how) c.howItWent = how;
  return c;
}

// ---------- dados de exemplo ----------

const first = (name: string) => name.split(" ")[0] ?? name;
const support = (cardId: string) => `Como apoiar → ${SUPPORT_CARDS.find((c) => c.id === cardId)?.title ?? "Interação e previsibilidade"}`;

interface SeedRecord {
  /** dia da semana: 0 = segunda … 4 = sexta */
  day: number;
  track: Record_["track"];
  text: string;
  pending?: boolean;
}

interface SeedItem {
  klass: number;
  pos: number;
  /** 0 = semana atual; -1 = semana anterior */
  weekOffset: 0 | -1;
  signals: SuggestionSignal[];
  /** {nome} vira o primeiro nome; textos sem "ele/ela", porque os nomes são sorteados */
  seen: { text: string; records?: SeedRecord[] }[];
  actions: SuggestionAction[];
  question: string;
  status: SuggestionStatus;
  decidedOn?: string;
  discard?: SuggestionDiscardReason;
  /** combinados diferentes das ações (sugestão ajustada) */
  adjusted?: { text: string; forWhom: SuggestionAudience }[];
  /** combinados já feitos: posição → "Como foi?" */
  done?: Record<number, string>;
}

const FAMILY_TALK: SuggestionAction = {
  text: "Conversar com a família esta semana para entender como estão as coisas em casa, sem levantar hipóteses.",
  forWhom: "familia",
  why: "A família conhece a rotina de casa e pode contar o que mudou.",
  source: SCHOOL_PROTOCOL_SOURCE,
};

const SEED_ITEMS: SeedItem[] = [
  // ----- semana atual: novas, em duas turmas -----
  {
    klass: 1, pos: 3, weekOffset: 0, status: "nova", signals: ["trilha_repetida"],
    seen: [{
      text: "Em 3 dias da semana, ficou longe do grupo no momento da roda.",
      records: [
        { day: 0, track: "social", text: "Na roda, ficou perto da estante e não veio para o tapete" },
        { day: 2, track: "social", text: "Assistiu à roda de longe, sentado perto da porta" },
        { day: 3, track: "social", text: "Brincou com os blocos enquanto a turma estava na roda" },
      ],
    }],
    actions: [
      { text: "Dar uma função na roda (entregar o material, escolher a música).", forWhom: "professora", why: "Ter um papel combinado ajuda a entrar no grupo sem pressão.", source: support("apoio-interacao") },
      FAMILY_TALK,
    ],
    question: "Como {nome} participou da roda hoje?",
  },
  {
    klass: 1, pos: 5, weekOffset: 0, status: "nova", signals: ["para_acolher"],
    seen: [
      {
        text: "Chorou na chegada em 2 manhãs desta semana.",
        records: [
          { day: 0, track: "emocional", text: "Chorou na chegada e pediu colo por alguns minutos" },
          { day: 2, track: "emocional", text: "Chorou na despedida da portaria e depois foi para a massinha" },
        ],
      },
      { text: "Na quinta-feira, pediu para ficar perto da professora durante a roda.", records: [{ day: 3, track: "emocional", text: "Pediu para ficar perto da professora durante a roda", pending: true }] },
    ],
    actions: [
      { text: "Receber na porta com uma tarefa curta já combinada (guardar a mochila, regar a planta).", forWhom: "professora", why: "Saber o que vai fazer ao chegar deixa a entrada mais previsível.", source: SCHOOL_PROTOCOL_SOURCE },
      { text: "Passar na sala na chegada de terça e quinta para acompanhar de perto.", forWhom: "coordenacao", why: "Dois dias de acompanhamento mostram se a chegada está mudando.", source: SCHOOL_PROTOCOL_SOURCE },
      FAMILY_TALK,
    ],
    question: "Como foi a chegada de {nome} hoje?",
  },
  {
    klass: 1, pos: 7, weekOffset: 0, status: "nova", signals: ["frequencia_abaixo_75"],
    seen: [{ text: "Esteve presente em 3 dos 5 dias da semana; a presença do mês ficou abaixo de 75%." }],
    actions: [
      { text: "Ligar para a família para saber se a escola pode facilitar algo na chegada.", forWhom: "coordenacao", why: "Uma conversa cedo ajuda a combinar o que for possível para a família.", source: SCHOOL_PROTOCOL_SOURCE },
      { text: "No dia da volta, mostrar o que a turma fez e escolher junto uma atividade para retomar.", forWhom: "professora", why: "Ver o que aconteceu ajuda a retomar a rotina.", source: support("apoio-interacao") },
    ],
    question: "O que {nome} contou sobre os dias em que esteve em casa?",
  },
  {
    klass: 1, pos: 2, weekOffset: 0, status: "nova", signals: ["acompanhar_acao"],
    seen: [{
      text: "O combinado da semana anterior sobre a chegada foi feito; vale ver se continua ajudando.",
      records: [{ day: 1, track: "emocional", text: "Entrou na sala com o regador na mão e foi direto para a planta" }],
    }],
    actions: [
      { text: "Manter a tarefa da chegada por mais uma semana e trocar a planta por outra tarefa escolhida pela criança.", forWhom: "professora", why: "Manter o que funcionou e dar escolha fortalece a autonomia.", source: SCHOOL_PROTOCOL_SOURCE },
    ],
    question: "Como {nome} chegou hoje, com a tarefa combinada?",
  },
  {
    klass: 3, pos: 1, weekOffset: 0, status: "nova", signals: ["trilha_repetida"],
    seen: [{
      text: "Em 3 registros da semana, levantou da cadeira durante a atividade de escrita.",
      records: [
        { day: 0, track: "comportamental", text: "Levantou da cadeira quatro vezes durante a cópia do quadro" },
        { day: 1, track: "comportamental", text: "Saiu do lugar para apontar o lápis três vezes na atividade de escrita" },
        { day: 3, track: "comportamental", text: "Terminou a escrita em pé, ao lado da mesa" },
      ],
    }],
    actions: [
      { text: "Dividir a atividade de escrita em duas partes curtas, com uma pausa de movimento entre elas.", forWhom: "professora", why: "Tarefas curtas com pausa combinada ajudam a manter a atenção.", source: support("apoio-atencao") },
      { text: "Combinar um jeito de pedir a pausa (um cartão na mesa).", forWhom: "professora", why: "Pedir a pausa por um sinal combinado dá previsibilidade.", source: support("apoio-atencao") },
    ],
    question: "Em que parte da escrita {nome} ficou mais tempo na atividade?",
  },
  {
    klass: 3, pos: 4, weekOffset: 0, status: "nova", signals: ["frequencia_caindo"],
    seen: [{ text: "Faltou 2 dias nesta semana e 1 na semana anterior; antes vinha todos os dias." }],
    actions: [
      { text: "Ligar para a família para saber como estão as manhãs e o que a escola pode facilitar.", forWhom: "coordenacao", why: "Entender cedo o que mudou evita que as faltas aumentem.", source: SCHOOL_PROTOCOL_SOURCE },
      FAMILY_TALK,
    ],
    question: "O que {nome} mais gostou de fazer no dia em que voltou?",
  },
  {
    klass: 3, pos: 6, weekOffset: 0, status: "nova", signals: ["trilha_repetida", "para_acolher"],
    seen: [
      {
        text: "Em 2 dias, não quis ler em voz alta para a turma.",
        records: [
          { day: 1, track: "aprendizagem", text: "Na leitura em voz alta, pediu para passar a vez" },
          { day: 3, track: "aprendizagem", text: "Leu baixinho só para a professora e não quis ler para a turma", pending: true },
        ],
      },
      { text: "Na quarta-feira, guardou o livro antes de a leitura terminar.", records: [{ day: 2, track: "emocional", text: "Guardou o livro antes de a leitura terminar e ficou em silêncio" }] },
    ],
    actions: [
      { text: "Oferecer a leitura em dupla antes da leitura para a turma.", forWhom: "professora", why: "Ler primeiro com um par dá segurança para ler para o grupo.", source: support("apoio-leitura") },
      { text: "Deixar escolher o trecho que vai ler e avisar no dia anterior.", forWhom: "professora", why: "Saber antes o que vai ler diminui a surpresa.", source: support("apoio-leitura") },
    ],
    question: "Como {nome} se saiu na leitura em dupla?",
  },
  // ----- decididas -----
  {
    klass: 1, pos: 4, weekOffset: 0, status: "aceita", decidedOn: "seg", signals: ["trilha_repetida"],
    seen: [{
      text: "Em 2 dias da semana, guardou o lanche sem comer e disse que estava sem fome.",
      records: [
        { day: 0, track: "comportamental", text: "Guardou o lanche sem abrir e disse que estava sem fome" },
        { day: 1, track: "comportamental", text: "Ficou sentado na hora do lanche sem abrir a lancheira" },
      ],
    }],
    actions: [
      { text: "Convidar para ajudar a arrumar a mesa do lanche e sentar perto de um colega que escolher.", forWhom: "professora", why: "Participar do preparo aproxima do momento do lanche.", source: support("apoio-interacao") },
      { text: "Perguntar à família, sem cobrança, como têm sido as refeições em casa.", forWhom: "coordenacao", why: "A família pode contar se algo mudou na rotina.", source: SCHOOL_PROTOCOL_SOURCE },
    ],
    question: "Como foi a hora do lanche de {nome} hoje?",
  },
  {
    klass: 1, pos: 2, weekOffset: -1, status: "aceita", decidedOn: "seg", signals: ["para_acolher"],
    seen: [{
      text: "Chorou na chegada em 3 manhãs da semana.",
      records: [
        { day: 0, track: "emocional", text: "Chorou na chegada e demorou para soltar a mão de quem trouxe" },
        { day: 1, track: "emocional", text: "Chorou na portaria e pediu para ligar para casa" },
        { day: 3, track: "emocional", text: "Chorou na chegada e se acalmou no cantinho da leitura" },
      ],
    }],
    actions: [
      { text: "Receber na porta com uma tarefa curta já combinada (regar a planta da sala).", forWhom: "professora", why: "Saber o que vai fazer ao chegar deixa a entrada mais previsível.", source: SCHOOL_PROTOCOL_SOURCE },
      FAMILY_TALK,
    ],
    question: "Como foi a chegada de {nome} hoje?",
    done: { 0: "Entrou com o regador na mão e foi direto para a planta. Chorou só na segunda-feira." },
  },
  {
    klass: 3, pos: 2, weekOffset: -1, status: "ajustada", decidedOn: "ter", signals: ["trilha_repetida"],
    seen: [{
      text: "Em 3 dias, passou o recreio sem os colegas, perto da cantina.",
      records: [
        { day: 0, track: "social", text: "Passou o recreio perto da cantina, olhando o jogo de longe" },
        { day: 2, track: "social", text: "Ficou no banco durante o recreio e não entrou no pega-pega" },
        { day: 4, track: "social", text: "No recreio, andou pelo pátio sem entrar nas brincadeiras" },
      ],
    }],
    actions: [
      { text: "Propor um jogo de regras simples no recreio e convidar para ser quem explica.", forWhom: "professora", why: "Um papel claro facilita a entrada na brincadeira.", source: support("apoio-interacao") },
      FAMILY_TALK,
    ],
    adjusted: [
      { text: "Propor o jogo de amarelinha no recreio de terça e quinta e convidar para ser quem explica.", forWhom: "professora" },
      { text: "Passar no recreio de quinta para ver como foi o jogo.", forWhom: "coordenacao" },
    ],
    question: "Com quem {nome} brincou no recreio hoje?",
  },
  {
    klass: 3, pos: 8, weekOffset: -1, status: "descartada", decidedOn: "seg", discard: "ja_cuidando", signals: ["frequencia_caindo"],
    seen: [{ text: "Faltou 2 dias na semana; nas semanas anteriores não havia faltas." }],
    actions: [{ text: "Ligar para a família para saber como estão as manhãs.", forWhom: "coordenacao", why: "Entender cedo o que mudou evita que as faltas aumentem.", source: SCHOOL_PROTOCOL_SOURCE }],
    question: "O que {nome} contou sobre os dias em casa?",
  },
  // ----- expirada: ninguém decidiu na semana -----
  {
    klass: 1, pos: 8, weekOffset: -1, status: "nova", signals: ["trilha_repetida"],
    seen: [{
      text: "Em 2 dias, pediu ajuda logo no começo da atividade de recorte.",
      records: [
        { day: 1, track: "aprendizagem", text: "Pediu ajuda antes de começar o recorte" },
        { day: 3, track: "aprendizagem", text: "Entregou a tesoura para a professora e pediu que cortasse" },
      ],
    }],
    actions: [{ text: "Começar o recorte junto, com linhas retas e curtas, e deixar terminar sem ajuda.", forWhom: "professora", why: "Começar junto e terminar por conta própria constrói confiança.", source: support("apoio-motricidade") }],
    question: "Até onde {nome} recortou sem ajuda hoje?",
  },
];

const DECIDED_DAY: Record<string, number> = { seg: 0, ter: 1, qua: 2, qui: 3, sex: 4 };

/**
 * Sugestões fictícias da semana atual e da anterior. Escolhe os alunos por turma e posição
 * (nunca por nome ou id, que mudam a cada sorteio) e cria os registros de exemplo que
 * sustentam cada frase do "O que o Kuida viu".
 */
export function seedSuggestions(db: DB, today: string = DEMO_TODAY): void {
  const currentWeek = weekOf(today);
  const coord = db.teachers.find((t) => t.role === "coordenacao");
  const suggestions: WeeklySuggestion[] = [];
  let recN = 0;
  SEED_ITEMS.forEach((item, i) => {
    const klass = db.classes[item.klass];
    const mates = klass ? db.students.filter((s) => s.klassId === klass.id) : [];
    const student = mates.length ? mates[item.pos % mates.length] : undefined;
    if (!klass || !student) return;
    const week = addDays(currentWeek, item.weekOffset * 7);
    const name = first(student.name);
    const id = `sug-${i + 1}`;
    let pending = false;
    const seen = item.seen.map((v) => ({
      text: v.text.replaceAll("{nome}", name),
      recordIds: (v.records ?? []).map((r) => {
        const rec: Record_ = {
          id: `reg-sug-${++recN}`,
          studentId: student.id,
          klassId: klass.id,
          teacherId: klass.teacherId,
          date: addDays(week, r.day),
          text: r.text,
          track: r.track,
          isSupportData: false,
          status: r.pending ? "pendente" : "confirmado",
        };
        if (r.pending) pending = true;
        db.records.push(rec);
        return rec.id;
      }),
    }));
    const decidedAt = item.decidedOn ? `${addDays(week, DECIDED_DAY[item.decidedOn] ?? 0)}T10:20` : undefined;
    const isDecided = item.status === "aceita" || item.status === "ajustada";
    const due = decidedAt ? nextFriday(decidedAt) : "";
    const agreements: WeeklyAgreement[] = !isDecided
      ? []
      : item.adjusted
        ? item.adjusted.map((c, j) => {
            const original = item.actions[j];
            return { id: `${id}-c${j + 1}`, text: c.text, forWhom: c.forWhom, dueDate: due, ...(original && original.forWhom === c.forWhom ? { why: original.why, source: original.source } : { source: OWN_AGREEMENT_SOURCE }) };
          })
        : item.actions.map((act, j) => ({ id: `${id}-c${j + 1}`, text: act.text, forWhom: act.forWhom, dueDate: due, why: act.why, source: act.source }));
    Object.entries(item.done ?? {}).forEach(([pos, how]) => {
      const c = agreements[Number(pos)];
      if (!c) return;
      c.doneAt = `${c.dueDate}T16:40`;
      c.doneBy = db.teachers.find((t) => t.id === klass.teacherId)?.name ?? "Professora";
      c.howItWent = how;
    });
    suggestions.push({
      id,
      studentId: student.id,
      klassId: klass.id,
      week,
      signals: item.signals,
      seen,
      actions: item.actions.map((act) => ({ ...act })),
      question: item.question.replaceAll("{nome}", name),
      usesPendingRecords: pending,
      status: item.status,
      ...(decidedAt ? { decision: { by: coord?.name ?? "Coordenação", role: "coordenacao" as const, at: decidedAt, ...(item.discard ? { reason: item.discard } : {}) } } : {}),
      agreements,
    });
  });
  db.weeklySuggestions = suggestions;
  expireSuggestions(db, parseDay(today));
}

/** Dados salvos antes deste módulo ganham as sugestões de exemplo, sem perder o resto. */
export function withSuggestionDefaults(db: DB): DB {
  if (!db.weeklySuggestions) seedSuggestions(db);
  return db;
}
