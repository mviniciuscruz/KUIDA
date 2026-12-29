// Pedagógico com prova de origem: campos de experiência, mapa da turma, parecer descritivo com
// origem, mini-histórias, portfólio e autorização de imagem.
// Funções puras sobre o DB, com quem está logado e a data; lançam Error em português quando a
// regra recusa. A família lê só familyPedagogy (via familyPanel), nunca as listas internas.
//
// Banco real: `registro_campos`, `pareceres_descritivos` + `parecer_frases` (cada frase aponta
// para `registros.id`), `mini_historias`, `producoes`, `autorizacoes_imagem`; a família usa
// `familia_painel`, que devolve só a versão liberada, sem números de origem nem texto interno.
import { guardianCheck } from "./audio-turma";
import { stepStamp, trailOf } from "./caminho";
import type { Actor } from "./meetings";
import { isVisibleToFamily, maskOtherChildren } from "./portal";
import { reportAuthorName } from "./relatos";
import {
  EXPERIENCE_FIELDS,
  MONTHS,
  MONTH_LABEL,
  TRACKS,
  type DB,
  type DescriptiveReport,
  type ExperienceField,
  type MiniStory,
  type PedagogyFlow,
  type PedagogyStatus,
  type Record_,
  type ReportSection,
  type ReportSentence,
} from "./types";

export const STORY_MAX_RECORDS = 5;
export const STORY_TITLE = { min: 3, max: 80 };
export const STORY_TEXT = { min: 20, max: 1200 };
export const SENTENCE_MIN = 10;
export const NO_FIELD_KEY = "sem_campo";

export const PEDAGOGY_MSG = {
  noAccess: "Você não acompanha esta criança.",
  onlyInfantil: "Os campos de experiência valem só para as turmas da educação infantil.",
  recordNotFound: "Registro não encontrado.",
  notEligible: "Só entra registro aprovado desta criança, sem alerta aberto e que não seja restrito, de saúde ou de apoio.",
  emptyPrompt: "Ainda não há registro sobre isto. O que você observou?",
  observe: "Que tal observar?",
  handwritten: "Escrito pela professora",
  needsReview: "Precisa de revisão",
  needsReviewWhy: "Um registro usado aqui foi recolhido, corrigido ou recebeu alerta. Resolva antes de entregar.",
  shortSentence: "Escreva uma frase completa sobre o que você observou.",
  label: "Escreva o que a criança fez ou disse. Rótulos, diagnósticos e comparações não entram.",
  periodNotFound: "Período não encontrado.",
  reportExists: "Já existe um parecer deste período com a coordenação ou entregue.",
  notFound: "Documento não encontrado.",
  onlyAuthor: "Só quem escreveu altera este rascunho.",
  notEditable: "Este documento já foi enviado. Só dá para alterar um rascunho ou um documento devolvido.",
  emptyReport: "O parecer ainda não tem nenhuma frase.",
  onlyManagers: "Só a coordenação e a direção aprovam, devolvem e liberam para a família.",
  ownWork: "Quem escreveu não aprova o próprio texto. Peça a outra pessoa da coordenação ou da direção.",
  notWaiting: "Este documento não está aguardando a coordenação.",
  notApproved: "Só um documento aprovado pode ser liberado para a família.",
  returnComment: "Escreva um comentário para a professora saber o que ajustar.",
  storyRecords: `Escolha de 1 a ${STORY_MAX_RECORDS} registros aprovados desta criança.`,
  storyTitle: `O título precisa ter entre ${STORY_TITLE.min} e ${STORY_TITLE.max} caracteres.`,
  storyText: `O texto precisa ter entre ${STORY_TEXT.min} e ${STORY_TEXT.max} caracteres.`,
  onlyDirection: "Só a direção registra a autorização de uso de imagem.",
  imageRule: "Só entra imagem com autorização de uso registrada para esta criança. Sem autorização, a imagem não aparece.",
  demoImages: "Na demonstração as imagens são ilustrações do próprio Kuida: não há foto de criança nem envio de arquivo.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

const isManager = (a: Pick<Actor, "role">) => a.role === "direcao" || a.role === "coordenacao";
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const firstName = (name: string) => name.split(" ")[0] ?? name;
const byName = <T extends { name: string }>(list: T[]) => [...list].sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
const fieldLabel = (id: string) => EXPERIENCE_FIELDS.find((f) => f.id === id)?.label ?? "Sem campo";

function log(db: DB, a: Actor, at: Date, what: string) {
  db.accessLog.unshift({ id: `log-ped-${at.getTime()}-${db.accessLog.length}`, at: stepStamp(at).replace("T", " "), by: reportAuthorName(db, a), role: a.role, what });
}

function studentOf(db: Pick<DB, "students">, id: string) {
  return db.students.find((s) => s.id === id) ?? fail(PEDAGOGY_MSG.noAccess);
}

const klassOf = (db: Pick<DB, "classes">, klassId: string) => db.classes.find((k) => k.id === klassId);
export const isInfantil = (db: Pick<DB, "classes">, klassId: string) => klassOf(db, klassId)?.stage === "Educação Infantil";

/** Professora só das próprias turmas; coordenação e direção, todas. Psicóloga e família, nunca. */
export function canSeeClassPedagogy(db: Pick<DB, "classes">, a: Actor, klassId: string) {
  if (isManager(a)) return true;
  const k = klassOf(db, klassId);
  return a.role === "professora" && !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

function assertStudent(db: DB, a: Actor, studentId: string) {
  const st = studentOf(db, studentId);
  if (!canSeeClassPedagogy(db, a, st.klassId)) fail(PEDAGOGY_MSG.noAccess);
  return st;
}

// ---------- campos de experiência ----------

const FIELD_HINTS: Record<ExperienceField, string[]> = {
  eu_outro_nos: ["colega", "amig", "dividiu", "ajudou", "emprest", "em grupo", "brincou com", "esperou a vez", "combinado", "saudade", "colo", "despedi", "abrac", "convidou", "cuidou"],
  corpo_gestos: ["correu", "pulou", "pular", "danc", "equilibr", "escorreg", "subiu", "bola", "recort", "tesoura", "movimento", "gesto", "amarrou", "engatinh"],
  tracos_sons: ["desenh", "pint", "tinta", "massinha", "colagem", "music", "cantou", "cancao", "instrumento", "cores", "rabisc", "argila"],
  escuta_fala: ["historia", "livro", "leitura", "conversa", "na roda", "perguntou", "contou que", "palavra", "rima", "letra", "escreveu", "imagin", "faz de conta"],
  espacos_tempos: ["contou ate", "numero", "quantidade", "mediu", "maior", "menor", "bloco", "encaix", "montou", "calendario", "experiencia", "planta", "areia", "classific", "separou por"],
};

/** Campos sugeridos por regras de texto (no máximo dois). Sem sugestão segura, lista vazia: "sem campo". */
export function suggestFields(text: string): ExperienceField[] {
  const t = norm(text);
  return EXPERIENCE_FIELDS.map((f) => ({ id: f.id, hits: FIELD_HINTS[f.id].filter((w) => t.includes(w)).length }))
    .filter((x) => x.hits > 0)
    .sort((x, y) => y.hits - x.hits)
    .slice(0, 2)
    .map((x) => x.id);
}

export interface RecordFieldsView {
  ids: ExperienceField[];
  labels: string[];
  /** false = só sugestão do Kuida, ainda sem a confirmação de uma pessoa */
  confirmed: boolean;
}

/** Campos de um registro; null nas turmas do fundamental (lá os campos ficam escondidos). */
export function recordFields(db: Pick<DB, "classes">, r: Pick<Record_, "klassId" | "text" | "fields">): RecordFieldsView | null {
  if (!isInfantil(db, r.klassId)) return null;
  const ids = r.fields ? r.fields.ids : suggestFields(r.text);
  return { ids, labels: ids.length ? ids.map(fieldLabel) : ["Sem campo"], confirmed: !!r.fields };
}

/** A professora da turma ou a coordenação confirma ou troca os campos sugeridos. Banco real: `definir_campos(registro, campos)`. */
export function setRecordFields(db: DB, a: Actor, recordId: string, ids: ExperienceField[], at: Date): Record_ {
  const r = db.records.find((x) => x.id === recordId) ?? fail(PEDAGOGY_MSG.recordNotFound);
  if (!canSeeClassPedagogy(db, a, r.klassId)) fail(PEDAGOGY_MSG.noAccess);
  if (!isInfantil(db, r.klassId)) fail(PEDAGOGY_MSG.onlyInfantil);
  const valid = EXPERIENCE_FIELDS.map((f) => f.id).filter((id) => ids.includes(id));
  r.fields = { ids: valid, by: reportAuthorName(db, a), at: stepStamp(at) };
  log(db, a, at, `Confirmou os campos de experiência de um registro de ${studentOf(db, r.studentId).name}`);
  return r;
}

// ---------- o que pode ser usado como origem ----------

/**
 * Registro que pode sustentar parecer, mini-história e mapa: aprovado, sem alerta aberto, que não
 * seja restrito, de apoio/inclusão, da psicóloga nem de saúde. Registro restrito por suspeita de
 * violência nem está em `records`.
 */
export function isUsable(r: Record_): boolean {
  if (r.status !== "confirmado" || r.isSupportData || r.track === "inclusao" || r.restrictedToDirection) return false;
  if (r.guardianAlert?.status === "aberto" || r.authorRole === "psicologa" || r.testimonialId) return false;
  return !guardianCheck(r.text).some((h) => h.type === "saude" || h.type === "violencia" || h.type === "diagnostico");
}

export interface Period {
  id: string;
  label: string;
  from: string;
  to: string;
}

const lastMonth = MONTHS[MONTHS.length - 1]!;
export const PERIODS: Period[] = [
  { id: "periodo", label: `${MONTH_LABEL[MONTHS[0]!]} a ${(MONTH_LABEL[lastMonth] ?? "").toLowerCase()} de 2026`, from: `${MONTHS[0]}-01`, to: `${lastMonth}-31` },
  ...[...MONTHS].reverse().map((m) => ({ id: m, label: `${MONTH_LABEL[m]} de 2026`, from: `${m}-01`, to: `${m}-31` })),
];
export const DEFAULT_PERIOD = PERIODS[0]!;
export const periodById = (id: string | undefined) => PERIODS.find((p) => p.id === id) ?? DEFAULT_PERIOD;

const usableOf = (db: DB, studentId: string, p: Pick<Period, "from" | "to">) =>
  db.records.filter((r) => r.studentId === studentId && r.date >= p.from && r.date <= p.to && isUsable(r)).sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));

// ---------- mapa da turma ----------

export interface ClassMap {
  klassName: string;
  period: Period;
  fields: { id: ExperienceField; label: string }[];
  /** crianças em ordem alfabética; sem nota, sem total que vire ranking */
  rows: { studentId: string; name: string; cells: { field: ExperienceField; count: number }[] }[];
  emptyHint: string;
}

/** Turmas da educação infantil que a pessoa pode ver no mapa. */
export function mapClasses(db: Pick<DB, "classes">, a: Actor) {
  return db.classes.filter((k) => k.stage === "Educação Infantil" && canSeeClassPedagogy(db, a, k.id));
}

/** Crianças × campos: quantos registros aprovados no período. Banco real: view `mapa_turma`. */
export function classMap(db: DB, a: Actor, klassId: string, periodId?: string): ClassMap {
  if (!canSeeClassPedagogy(db, a, klassId)) fail(PEDAGOGY_MSG.noAccess);
  if (!isInfantil(db, klassId)) fail(PEDAGOGY_MSG.onlyInfantil);
  const period = periodById(periodId);
  return {
    klassName: klassOf(db, klassId)?.name ?? "",
    period,
    fields: EXPERIENCE_FIELDS,
    rows: byName(db.students.filter((s) => s.klassId === klassId)).map((s) => {
      const fields = usableOf(db, s.id, period).map((r) => recordFields(db, r)?.ids ?? []);
      return { studentId: s.id, name: s.name, cells: EXPERIENCE_FIELDS.map((f) => ({ field: f.id, count: fields.filter((ids) => ids.includes(f.id)).length })) };
    }),
    emptyHint: PEDAGOGY_MSG.observe,
  };
}

// ---------- origem: o registro ainda sustenta a frase? ----------

/** Por que uma origem pede revisão; null = segue valendo. */
function sourceIssue(db: DB, recordId: string, snapshot: string, since: string): string | null {
  const r = db.records.find((x) => x.id === recordId);
  if (!r) return "O registro de origem ficou restrito ou foi retirado.";
  if (r.guardianAlert?.status === "aberto") return "O registro de origem recebeu um alerta.";
  if (!isUsable(r)) return "O registro de origem deixou de poder ser usado.";
  if (r.text !== snapshot) return "O registro de origem foi corrigido depois.";
  const moves = trailOf(r).filter((s) => (s.step === "liberado" || s.step === "recolhido") && s.at > since);
  if (moves.length && moves[moves.length - 1]!.step === "recolhido") return "O registro de origem foi recolhido da família.";
  return null;
}

const reportIssues = (db: DB, rep: DescriptiveReport) =>
  rep.sections.flatMap((s) => s.sentences).flatMap((s) => (s.recordId ? [sourceIssue(db, s.recordId, s.snapshot ?? "", s.addedAt)] : [])).filter((x): x is string => !!x);
const storyIssues = (db: DB, st: MiniStory) => st.sources.map((s) => sourceIssue(db, s.recordId, s.snapshot, st.createdAt)).filter((x): x is string => !!x);

export const reportNeedsReview = (db: DB, rep: DescriptiveReport) => reportIssues(db, rep).length > 0;
export const storyNeedsReview = (db: DB, st: MiniStory) => storyIssues(db, st).length > 0;

// ---------- parecer descritivo com origem ----------

function sectionDefs(db: DB, klassId: string): { key: string; label: string }[] {
  return isInfantil(db, klassId) ? EXPERIENCE_FIELDS.map((f) => ({ key: f.id, label: f.label })) : TRACKS.map((t) => ({ key: t.id, label: t.label }));
}

function sentenceFrom(db: DB, r: Record_, at: string): ReportSentence {
  let text = maskOtherChildren(db, r.studentId, r.text).trim();
  if (text && !/[.!?…]$/.test(text)) text += ".";
  return { id: `fr-${r.id}`, text, recordId: r.id, snapshot: r.text, addedAt: at };
}

function draftSections(db: DB, studentId: string, klassId: string, period: Period, at: string): ReportSection[] {
  const infantil = isInfantil(db, klassId);
  const records = usableOf(db, studentId, period);
  // um registro entra uma vez só: no primeiro campo dele (infantil) ou na trilha (fundamental)
  const keyOf = (r: Record_) => (infantil ? (recordFields(db, r)?.ids[0] ?? NO_FIELD_KEY) : r.track);
  const sections = sectionDefs(db, klassId).map((def) => ({ ...def, sentences: records.filter((r) => keyOf(r) === def.key).map((r) => sentenceFrom(db, r, at)) }));
  // registro aprovado que ainda está "sem campo" não some: fica à parte, para a professora decidir
  const loose = records.filter((r) => keyOf(r) === NO_FIELD_KEY);
  if (loose.length) sections.push({ key: NO_FIELD_KEY, label: "Outros registros (sem campo)", sentences: loose.map((r) => sentenceFrom(db, r, at)) });
  return sections;
}

const editable = (f: PedagogyFlow) => f.status === "rascunho" || f.status === "devolvido";

function assertAuthorCanEdit(f: PedagogyFlow, a: Actor) {
  if (f.authorId !== a.userId) fail(PEDAGOGY_MSG.onlyAuthor);
  if (!editable(f)) fail(PEDAGOGY_MSG.notEditable);
}

/**
 * Monta (ou monta de novo) o rascunho do parecer usando SÓ registros aprovados e permitidos da
 * criança no período. Campo sem registro fica vazio: o Kuida não preenche. As frases escritas à
 * mão são mantidas ao montar de novo.
 */
export function buildReport(db: DB, a: Actor, studentId: string, periodId: string, at: Date): DescriptiveReport {
  const st = assertStudent(db, a, studentId);
  const period = PERIODS.find((p) => p.id === periodId) ?? fail(PEDAGOGY_MSG.periodNotFound);
  const when = stepStamp(at);
  const existing = db.descriptiveReports.find((r) => r.studentId === studentId && r.periodId === period.id);
  const sections = draftSections(db, studentId, st.klassId, period, when);
  if (existing) {
    if (!editable(existing)) fail(PEDAGOGY_MSG.reportExists);
    if (existing.authorId !== a.userId) fail(PEDAGOGY_MSG.onlyAuthor);
    sections.forEach((sec) => {
      const kept = existing.sections.find((x) => x.key === sec.key)?.sentences.filter((s) => s.handwritten) ?? [];
      sec.sentences.push(...kept);
    });
    existing.sections = sections;
    return existing;
  }
  const rep: DescriptiveReport = {
    id: `par-${studentId}-${period.id}`,
    studentId,
    klassId: st.klassId,
    periodId: period.id,
    periodLabel: period.label,
    from: period.from,
    to: period.to,
    status: "rascunho",
    authorId: a.userId,
    authorName: reportAuthorName(db, a),
    createdAt: when,
    sections,
  };
  db.descriptiveReports.unshift(rep);
  log(db, a, at, `Montou o rascunho do parecer de ${st.name} (${period.label})`);
  return rep;
}

const findReport = (db: DB, id: string) => db.descriptiveReports.find((r) => r.id === id) ?? fail(PEDAGOGY_MSG.notFound);

function cleanSentence(db: DB, studentId: string, raw: string) {
  const text = maskOtherChildren(db, studentId, raw.trim());
  if (text.length < SENTENCE_MIN) fail(PEDAGOGY_MSG.shortSentence);
  if (guardianCheck(text).length) fail(PEDAGOGY_MSG.label);
  return text;
}

/** Frase escrita à mão: ganha o selo "Escrito pela professora" e não tem número de origem. */
export function addHandwritten(db: DB, a: Actor, reportId: string, sectionKey: string, raw: string, at: Date): ReportSentence {
  const rep = findReport(db, reportId);
  assertAuthorCanEdit(rep, a);
  const section = rep.sections.find((s) => s.key === sectionKey) ?? fail(PEDAGOGY_MSG.notFound);
  const sentence: ReportSentence = { id: `fr-mao-${at.getTime()}-${section.sentences.length}`, text: cleanSentence(db, rep.studentId, raw), addedAt: stepStamp(at), handwritten: true };
  section.sentences.push(sentence);
  return sentence;
}

export function removeSentence(db: DB, a: Actor, reportId: string, sentenceId: string) {
  const rep = findReport(db, reportId);
  assertAuthorCanEdit(rep, a);
  rep.sections.forEach((s) => {
    s.sentences = s.sentences.filter((x) => x.id !== sentenceId);
  });
}

/** "Revi e mantenho": só quando o registro continua podendo ser usado; a frase passa a seguir o texto atual. */
export function keepSentence(db: DB, a: Actor, reportId: string, sentenceId: string, at: Date) {
  const rep = findReport(db, reportId);
  assertAuthorCanEdit(rep, a);
  const sentence = rep.sections.flatMap((s) => s.sentences).find((x) => x.id === sentenceId) ?? fail(PEDAGOGY_MSG.notFound);
  const r = db.records.find((x) => x.id === sentence.recordId);
  if (!r || !isUsable(r)) fail(PEDAGOGY_MSG.notEligible);
  Object.assign(sentence, sentenceFrom(db, r, stepStamp(at)), { id: sentence.id });
}

export interface SentenceView {
  id: string;
  text: string;
  /** número que abre o registro de origem; null na frase escrita à mão */
  n: number | null;
  handwritten: boolean;
  issue: string | null;
}

export interface OriginView {
  n: number;
  recordId: string;
  date: string;
  /** texto interno do registro (a família nunca recebe) */
  text: string;
  authorName: string;
  missing: boolean;
}

export interface ReportView {
  id: string;
  studentId: string;
  studentName: string;
  klassName: string;
  schoolName: string;
  periodLabel: string;
  status: PedagogyStatus;
  authorName: string;
  createdAt: string;
  returnComment: string | null;
  approvedBy: string | null;
  releasedAt: string | null;
  sections: { key: string; label: string; sentences: SentenceView[]; emptyPrompt: string | null }[];
  origins: OriginView[];
  needsReview: boolean;
  canEdit: boolean;
  /** por que esta pessoa não pode aprovar agora; null = pode */
  approveBlock: string | null;
}

function approveBlock(db: DB, a: Actor, f: PedagogyFlow, stale: boolean): string | null {
  if (!isManager(a)) return PEDAGOGY_MSG.onlyManagers;
  if (f.authorId === a.userId) return PEDAGOGY_MSG.ownWork;
  if (stale) return PEDAGOGY_MSG.needsReviewWhy;
  return null;
}

function toReportView(db: DB, a: Actor, rep: DescriptiveReport): ReportView {
  const origins: OriginView[] = [];
  const sections = rep.sections.map((sec) => ({
    key: sec.key,
    label: sec.label,
    sentences: sec.sentences.map((s): SentenceView => {
      if (!s.recordId) return { id: s.id, text: s.text, n: null, handwritten: true, issue: null };
      const r = db.records.find((x) => x.id === s.recordId);
      const n = origins.length + 1;
      origins.push({ n, recordId: s.recordId, date: r?.date ?? "", text: r ? r.text : "Registro não disponível.", authorName: r?.authorName ?? "Professora da turma", missing: !r });
      return { id: s.id, text: s.text, n, handwritten: false, issue: sourceIssue(db, s.recordId, s.snapshot ?? "", s.addedAt) };
    }),
    emptyPrompt: sec.sentences.length ? null : PEDAGOGY_MSG.emptyPrompt,
  }));
  const stale = reportNeedsReview(db, rep);
  return {
    id: rep.id,
    studentId: rep.studentId,
    studentName: studentOf(db, rep.studentId).name,
    klassName: klassOf(db, rep.klassId)?.name ?? "",
    schoolName: db.school.name,
    periodLabel: rep.periodLabel,
    status: rep.status,
    authorName: rep.authorName,
    createdAt: rep.createdAt,
    returnComment: rep.returnComment ?? null,
    approvedBy: rep.approvedBy ?? null,
    releasedAt: rep.releasedAt ?? null,
    sections,
    origins,
    needsReview: stale,
    canEdit: rep.authorId === a.userId && editable(rep),
    approveBlock: approveBlock(db, a, rep, stale),
  };
}

/** Pareceres da criança para a equipe que a acompanha. */
export function studentReports(db: DB, a: Actor, studentId: string): ReportView[] {
  const st = db.students.find((s) => s.id === studentId);
  if (!st || !canSeeClassPedagogy(db, a, st.klassId)) return [];
  return db.descriptiveReports.filter((r) => r.studentId === studentId).map((r) => toReportView(db, a, r));
}

export function reportView(db: DB, a: Actor, reportId: string): ReportView | null {
  const rep = db.descriptiveReports.find((r) => r.id === reportId);
  return rep && canSeeClassPedagogy(db, a, rep.klassId) ? toReportView(db, a, rep) : null;
}

// ---------- fluxo comum: rascunho → coordenação → família ----------

type Kind = "parecer" | "historia";

function findFlow(db: DB, kind: Kind, id: string) {
  const item = kind === "parecer" ? db.descriptiveReports.find((r) => r.id === id) : db.miniStories.find((s) => s.id === id);
  if (!item) fail(PEDAGOGY_MSG.notFound);
  const stale = kind === "parecer" ? reportNeedsReview(db, item as DescriptiveReport) : storyNeedsReview(db, item as MiniStory);
  const name = `${kind === "parecer" ? "o parecer" : "a mini-história"} de ${studentOf(db, item.studentId).name}`;
  return { item, stale, name };
}

/** A professora revisou e envia para a coordenação. Com origem pedindo revisão, não segue. */
export function submitPedagogy(db: DB, a: Actor, kind: Kind, id: string, at: Date) {
  const { item, stale, name } = findFlow(db, kind, id);
  assertAuthorCanEdit(item, a);
  if (stale) fail(PEDAGOGY_MSG.needsReviewWhy);
  if (kind === "parecer" && !(item as DescriptiveReport).sections.some((s) => s.sentences.length)) fail(PEDAGOGY_MSG.emptyReport);
  item.status = "em_aprovacao";
  delete item.returnComment;
  log(db, a, at, `Enviou ${name} para a coordenação`);
}

/** Coordenação ou direção aprova. Quem escreveu não aprova o próprio texto. */
export function approvePedagogy(db: DB, a: Actor, kind: Kind, id: string, at: Date) {
  const { item, stale, name } = findFlow(db, kind, id);
  if (item.status !== "em_aprovacao") fail(PEDAGOGY_MSG.notWaiting);
  const block = approveBlock(db, a, item, stale);
  if (block) fail(block);
  item.status = "aprovado";
  item.approvedBy = reportAuthorName(db, a);
  item.approvedAt = stepStamp(at);
  log(db, a, at, `Aprovou ${name}`);
}

/** Devolve com comentário para a professora ajustar. */
export function returnPedagogy(db: DB, a: Actor, kind: Kind, id: string, comment: string, at: Date) {
  const { item, name } = findFlow(db, kind, id);
  if (!isManager(a)) fail(PEDAGOGY_MSG.onlyManagers);
  if (item.authorId === a.userId) fail(PEDAGOGY_MSG.ownWork);
  if (item.status !== "em_aprovacao" && item.status !== "aprovado") fail(PEDAGOGY_MSG.notWaiting);
  if (comment.trim().length < 5) fail(PEDAGOGY_MSG.returnComment);
  item.status = "devolvido";
  item.returnComment = comment.trim();
  delete item.approvedBy;
  delete item.approvedAt;
  log(db, a, at, `Devolveu ${name} com comentário`);
}

/** Entrega à família: só aprovado e sem origem pedindo revisão. */
export function releasePedagogy(db: DB, a: Actor, kind: Kind, id: string, at: Date) {
  const { item, stale, name } = findFlow(db, kind, id);
  if (!isManager(a)) fail(PEDAGOGY_MSG.onlyManagers);
  if (item.authorId === a.userId) fail(PEDAGOGY_MSG.ownWork);
  if (item.status !== "aprovado") fail(PEDAGOGY_MSG.notApproved);
  if (stale) fail(PEDAGOGY_MSG.needsReviewWhy);
  item.status = "liberado";
  item.releasedBy = reportAuthorName(db, a);
  item.releasedAt = stepStamp(at);
  log(db, a, at, `Liberou para a família ${name}`);
}

export interface PedagogyQueueItem {
  kind: Kind;
  id: string;
  studentId: string;
  studentName: string;
  klassName: string;
  title: string;
  authorName: string;
  status: PedagogyStatus;
  needsReview: boolean;
  approveBlock: string | null;
}

/** Fila da coordenação (Aprovações): pareceres e mini-histórias enviados ou aprovados e ainda não entregues, por turma e nome. */
export function pedagogyQueue(db: DB, a: Actor): PedagogyQueueItem[] {
  if (!isManager(a)) return [];
  const waiting = (f: PedagogyFlow) => f.status === "em_aprovacao" || f.status === "aprovado";
  const row = (kind: Kind, f: (DescriptiveReport | MiniStory) & PedagogyFlow, title: string, stale: boolean): PedagogyQueueItem => ({
    kind,
    id: f.id,
    studentId: f.studentId,
    studentName: studentOf(db, f.studentId).name,
    klassName: klassOf(db, f.klassId)?.name ?? "",
    title,
    authorName: f.authorName,
    status: f.status,
    needsReview: stale,
    approveBlock: approveBlock(db, a, f, stale),
  });
  return [
    ...db.descriptiveReports.filter(waiting).map((r) => row("parecer", r, `Parecer descritivo · ${r.periodLabel}`, reportNeedsReview(db, r))),
    ...db.miniStories.filter(waiting).map((s) => row("historia", s, `Mini-história · ${s.title}`, storyNeedsReview(db, s))),
  ].sort((x, y) => x.klassName.localeCompare(y.klassName, "pt-BR") || x.studentName.localeCompare(y.studentName, "pt-BR") || x.title.localeCompare(y.title, "pt-BR"));
}

// ---------- mini-histórias ----------

export interface StoryInput {
  studentId: string;
  title: string;
  text: string;
  recordIds: string[];
  illustrationId?: string | undefined;
}

/** Registros que podem sustentar uma mini-história desta criança (os mais novos primeiro). */
export function storySources(db: DB, a: Actor, studentId: string) {
  const st = db.students.find((s) => s.id === studentId);
  if (!st || !canSeeClassPedagogy(db, a, st.klassId)) return [];
  return usableOf(db, studentId, { from: "0000", to: "9999" })
    .reverse()
    .map((r) => ({ id: r.id, date: r.date, text: r.text }));
}

/** A professora escolhe de 1 a 5 registros aprovados e escreve um texto curto com título. Outras crianças viram "um colega". */
export function createStory(db: DB, a: Actor, input: StoryInput, at: Date): MiniStory {
  const st = assertStudent(db, a, input.studentId);
  const ids = [...new Set(input.recordIds)];
  if (ids.length < 1 || ids.length > STORY_MAX_RECORDS) fail(PEDAGOGY_MSG.storyRecords);
  const records = ids.map((id) => db.records.find((r) => r.id === id && r.studentId === st.id && isUsable(r)) ?? fail(PEDAGOGY_MSG.notEligible));
  const title = maskOtherChildren(db, st.id, input.title.trim());
  if (title.length < STORY_TITLE.min || title.length > STORY_TITLE.max) fail(PEDAGOGY_MSG.storyTitle);
  const text = maskOtherChildren(db, st.id, input.text.trim());
  if (text.length < STORY_TEXT.min || text.length > STORY_TEXT.max) fail(PEDAGOGY_MSG.storyText);
  if (guardianCheck(`${title}. ${text}`).length) fail(PEDAGOGY_MSG.label);
  const story: MiniStory = {
    id: `mh-${at.getTime()}-${db.miniStories.length + 1}`,
    studentId: st.id,
    klassId: st.klassId,
    title,
    text,
    sources: records.map((r) => ({ recordId: r.id, snapshot: r.text })),
    ...(input.illustrationId ? { illustrationId: input.illustrationId } : {}),
    status: "rascunho",
    authorId: a.userId,
    authorName: reportAuthorName(db, a),
    createdAt: stepStamp(at),
  };
  db.miniStories.unshift(story);
  log(db, a, at, `Escreveu uma mini-história de ${st.name}`);
  return story;
}

export function removeStory(db: DB, a: Actor, id: string) {
  const story = db.miniStories.find((s) => s.id === id) ?? fail(PEDAGOGY_MSG.notFound);
  assertAuthorCanEdit(story, a);
  db.miniStories = db.miniStories.filter((s) => s.id !== id);
}

export interface StoryView {
  id: string;
  title: string;
  text: string;
  status: PedagogyStatus;
  authorName: string;
  createdAt: string;
  returnComment: string | null;
  origins: OriginView[];
  needsReview: boolean;
  canEdit: boolean;
  approveBlock: string | null;
  illustrationId: string | null;
  imageHidden: boolean;
}

export function studentStories(db: DB, a: Actor, studentId: string): StoryView[] {
  const st = db.students.find((s) => s.id === studentId);
  if (!st || !canSeeClassPedagogy(db, a, st.klassId)) return [];
  const allowed = imageAllowed(db, studentId);
  return db.miniStories
    .filter((s) => s.studentId === studentId)
    .map((s): StoryView => {
      const stale = storyNeedsReview(db, s);
      return {
        id: s.id,
        title: s.title,
        text: s.text,
        status: s.status,
        authorName: s.authorName,
        createdAt: s.createdAt,
        returnComment: s.returnComment ?? null,
        origins: s.sources.map((src, i) => {
          const r = db.records.find((x) => x.id === src.recordId);
          return { n: i + 1, recordId: src.recordId, date: r?.date ?? "", text: r ? r.text : "Registro não disponível.", authorName: r?.authorName ?? "Professora da turma", missing: !r };
        }),
        needsReview: stale,
        canEdit: s.authorId === a.userId && editable(s),
        approveBlock: approveBlock(db, a, s, stale),
        illustrationId: s.illustrationId && allowed ? s.illustrationId : null,
        imageHidden: !!s.illustrationId && !allowed,
      };
    });
}

// ---------- autorização de imagem ----------

/** Só entra imagem com autorização de uso registrada para ESTA criança. */
export const imageAllowed = (db: Pick<DB, "imageConsents">, studentId: string) => db.imageConsents.some((c) => c.studentId === studentId && c.authorized);

export interface ImageConsentView {
  authorized: boolean;
  /** só a direção vê quem registrou e quando, e pode mudar */
  detail: { registeredBy: string; registeredAt: string } | null;
  canChange: boolean;
  rule: string;
}

export function imageConsentView(db: DB, a: Actor, studentId: string): ImageConsentView {
  const c = db.imageConsents.find((x) => x.studentId === studentId);
  const direction = a.role === "direcao";
  return {
    authorized: !!c?.authorized,
    detail: direction && c ? { registeredBy: c.registeredBy, registeredAt: c.registeredAt } : null,
    canChange: direction,
    rule: PEDAGOGY_MSG.imageRule,
  };
}

/** A direção registra (ou retira) a autorização de uso de imagem. Banco real: `registrar_autorizacao_imagem`. */
export function setImageConsent(db: DB, a: Actor, studentId: string, authorized: boolean, at: Date) {
  if (a.role !== "direcao") fail(PEDAGOGY_MSG.onlyDirection);
  const st = studentOf(db, studentId);
  db.imageConsents = db.imageConsents.filter((c) => c.studentId !== studentId);
  db.imageConsents.push({ studentId, authorized, registeredBy: reportAuthorName(db, a), registeredAt: stepStamp(at) });
  log(db, a, at, `${authorized ? "Registrou" : "Retirou"} a autorização de uso de imagem de ${st.name}`);
}

// ---------- portfólio ----------

export interface PortfolioItem {
  kind: "novidade" | "historia" | "parecer" | "producao";
  id: string;
  date: string;
  title: string;
  text: string;
  /** ilustração do projeto; null quando não há imagem ou não há autorização */
  illustrationId: string | null;
  /** só para a equipe: havia imagem, mas falta a autorização */
  imageHidden: boolean;
  /** só para a equipe: a família já vê este item? */
  shared: boolean;
}

const KIND_ORDER: PortfolioItem["kind"][] = ["parecer", "historia", "producao", "novidade"];
const sortPortfolio = (items: PortfolioItem[]) => items.sort((x, y) => y.date.localeCompare(x.date) || KIND_ORDER.indexOf(x.kind) - KIND_ORDER.indexOf(y.kind) || x.id.localeCompare(y.id));

const sharedReport = (db: DB, r: DescriptiveReport) => r.status === "liberado" && !reportNeedsReview(db, r);
const sharedStory = (db: DB, s: MiniStory) => s.status === "liberado" && !storyNeedsReview(db, s);

function portfolioItems(db: DB, studentId: string, forFamily: boolean): PortfolioItem[] {
  const allowed = imageAllowed(db, studentId);
  const image = (id: string | undefined) => ({ illustrationId: id && allowed ? id : null, imageHidden: !forFamily && !!id && !allowed });
  const items: PortfolioItem[] = [];
  db.records
    .filter((r) => r.studentId === studentId && isVisibleToFamily(db, r))
    .forEach((r) => items.push({ kind: "novidade", id: r.id, date: r.date, title: "Novidade da escola", text: r.familyRelease!.text, illustrationId: null, imageHidden: false, shared: true }));
  db.miniStories
    .filter((s) => s.studentId === studentId && (forFamily ? sharedStory(db, s) : true))
    .forEach((s) => items.push({ kind: "historia", id: s.id, date: (s.releasedAt ?? s.createdAt).slice(0, 10), title: s.title, text: s.text, ...image(s.illustrationId), shared: sharedStory(db, s) }));
  db.descriptiveReports
    .filter((r) => r.studentId === studentId && (forFamily ? sharedReport(db, r) : true))
    .forEach((r) => items.push({ kind: "parecer", id: r.id, date: (r.releasedAt ?? r.createdAt).slice(0, 10), title: `Parecer descritivo · ${r.periodLabel}`, text: "", illustrationId: null, imageHidden: false, shared: sharedReport(db, r) }));
  db.productions
    .filter((p) => p.studentId === studentId)
    .forEach((p) => items.push({ kind: "producao", id: p.id, date: p.date, title: p.title, text: p.description, ...image(p.illustrationId), shared: true }));
  return sortPortfolio(items);
}

/** Portfólio na ficha, para a equipe que acompanha a criança. */
export function staffPortfolio(db: DB, a: Actor, studentId: string): PortfolioItem[] {
  const st = db.students.find((s) => s.id === studentId);
  return st && canSeeClassPedagogy(db, a, st.klassId) ? portfolioItems(db, studentId, false) : [];
}

// ---------- o que a família recebe ----------

export interface FamilyReport {
  id: string;
  title: string;
  schoolName: string;
  studentName: string;
  periodLabel: string;
  date: string;
  /** só o texto: sem número de origem, sem registro interno, sem nome de quem escreveu o registro */
  sections: { label: string; sentences: string[] }[];
}

export interface FamilyPedagogy {
  reports: FamilyReport[];
  portfolio: Omit<PortfolioItem, "imageHidden" | "shared">[];
}

/** Só o que foi aprovado e liberado, e que continua valendo. Chamado por familyPanel depois de conferir o filho. */
export function familyPedagogy(db: DB, studentId: string): FamilyPedagogy {
  const st = studentOf(db, studentId);
  return {
    reports: db.descriptiveReports
      .filter((r) => r.studentId === studentId && sharedReport(db, r))
      .map((r) => ({
        id: r.id,
        title: `Parecer descritivo · ${r.periodLabel}`,
        schoolName: db.school.name,
        studentName: st.name,
        periodLabel: r.periodLabel,
        date: (r.releasedAt ?? r.createdAt).slice(0, 10),
        sections: r.sections.filter((s) => s.sentences.length).map((s) => ({ label: s.label, sentences: s.sentences.map((x) => maskOtherChildren(db, studentId, x.text)) })),
      })),
    portfolio: portfolioItems(db, studentId, true).map(({ imageHidden: _hidden, shared: _shared, ...item }) => item),
  };
}

// ---------- dados de exemplo ----------

const ILLUSTRATIONS = ["desenho", "pintura", "massinha", "blocos"] as const;
export const ILLUSTRATION_IDS: readonly string[] = ILLUSTRATIONS;

/** Exemplos para as contas de família: autorização de imagem, produções, uma mini-história e um parecer liberados. */
export function seedPedagogy(db: DB) {
  db.descriptiveReports = [];
  db.miniStories = [];
  db.productions = [];
  db.imageConsents = [];
  const direction = db.teachers.find((t) => t.role === "direcao");
  const coord = db.teachers.find((t) => t.role === "coordenacao");
  if (!direction || !coord) return;
  const D: Actor = { role: "direcao", userId: direction.id };
  const C: Actor = { role: "coordenacao", userId: coord.id };
  const at = new Date(2026, 9, 8, 15, 0);
  const guardians = db.people.filter((p) => p.email.startsWith("familia") || p.email.startsWith("todos@"));
  const childIds = [...new Set(guardians.flatMap((p) => p.children.map((c) => c.studentId)))];
  childIds.forEach((studentId, i) => {
    const st = db.students.find((s) => s.id === studentId);
    const klass = st ? klassOf(db, st.klassId) : undefined;
    if (!st || !klass) return;
    const T: Actor = { role: "professora", userId: klass.teacherId };
    // a primeira criança tem autorização; a segunda não (a imagem dela não aparece); as demais, sim
    setImageConsent(db, D, studentId, i !== 1, at);
    const name = firstName(st.name);
    db.productions.push(
      { id: `prod-${studentId}-1`, studentId, date: "2026-09-18", title: "Desenho da família", description: `${name} desenhou as pessoas de casa e contou quem era cada uma.`, illustrationId: ILLUSTRATIONS[0] },
      { id: `prod-${studentId}-2`, studentId, date: "2026-10-02", title: "Pintura com as mãos", description: `${name} misturou as tintas e descobriu uma cor nova.`, illustrationId: ILLUSTRATIONS[1] },
    );
    const sources = storySources(db, T, studentId).slice(0, 2);
    if (sources.length) {
      try {
        const story = createStory(db, T, { studentId, title: `Um dia de descobertas de ${name}`, text: `Nesta semana, ${name} mostrou curiosidade e alegria nas propostas da turma. A professora guardou estes momentos para contar para a família.`, recordIds: sources.map((s) => s.id), illustrationId: ILLUSTRATIONS[2] }, at);
        submitPedagogy(db, T, "historia", story.id, at);
        approvePedagogy(db, C, "historia", story.id, at);
        releasePedagogy(db, C, "historia", story.id, at);
      } catch {
        /* sem registros que sirvam de origem, a criança fica sem mini-história de exemplo */
      }
    }
    if (i === 0) {
      try {
        const rep = buildReport(db, T, studentId, "2026-09", at);
        submitPedagogy(db, T, "parecer", rep.id, at);
        approvePedagogy(db, C, "parecer", rep.id, at);
        releasePedagogy(db, C, "parecer", rep.id, at);
      } catch {
        /* sem registro aprovado no mês, não há parecer de exemplo */
      }
    }
  });
  // o histórico de acessos da demonstração começa limpo destas ações de exemplo
  db.accessLog = db.accessLog.filter((l) => !l.id.startsWith("log-ped-"));
}

export function withPedagogyDefaults(db: DB): DB {
  if (!db.descriptiveReports || !db.miniStories || !db.productions || !db.imageConsents) seedPedagogy(db);
  return db;
}

