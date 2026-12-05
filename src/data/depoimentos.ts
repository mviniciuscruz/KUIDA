// Depoimentos da família — regras puras, sem UI e sem estado global.
// O store (src/data/store.ts) só embrulha estas funções com quem está logado; no banco real
// elas viram funções SQL com as mesmas regras. Toda função que recusa algo lança um erro em português.
import type { Actor } from "./meetings";
import type {
  Alert_,
  DB,
  FamilyTestimonial,
  GuardianFlag,
  GuardianFlagType,
  Klass,
  Record_,
  Student,
  Teacher,
  TestimonialChannel,
  TestimonialKind,
} from "./types";

/** Preocupação precisa de resposta em até 2 dias úteis. */
export const CONCERN_BUSINESS_DAYS = 2;
export const TESTIMONIAL_MIN_TEXT = 5;
export const MASK = "[outra criança]";
export const CONCERN_ALERT_RULE = "preocupacao_familia_sem_resposta" as const;

/**
 * "Hoje" da demonstração: o histórico fictício vai de julho a outubro de 2026 e as outras
 * telas já carimbam 10/10/2026. Banco real: now().
 */
export const DEMO_TODAY = "2026-10-10";

export const TESTIMONIAL_MSG = {
  noAccess: "Você não tem acesso a este depoimento.",
  notFound: "Depoimento não encontrado.",
  onlyManagersReply: "Só a coordenação ou a direção respondem à família.",
  onlyManagersArchive: "Só a coordenação ou a direção arquivam depoimentos.",
  onlyManagersKind: "Só a coordenação ou a direção corrigem o tipo do depoimento.",
  shortReply: "Escreva a resposta para a família.",
  shortNote: "Escreva a nota para a coordenação.",
  onlyDirectionMarketing: "Só a direção pede autorização para divulgar um depoimento.",
  onlyPraise: "Só um elogio pode ter pedido de autorização para divulgar.",
  alreadyRequested: "A autorização para divulgar já foi pedida à família.",
  noRequest: "Ainda não há pedido de autorização para a família responder.",
  onlyCoordinationCasa: "Só a coordenação leva um depoimento para a trilha Casa.",
  onlyAboutChild: "Só um depoimento sobre a criança vai para a trilha Casa.",
  alreadyInCasa: "Este depoimento já está na trilha Casa.",
  cannotRegister: "Só professora, coordenação ou direção registram um depoimento recebido pessoalmente.",
  notYourClass: "Você só registra depoimentos de alunos das suas turmas.",
  shortText: `Escreva o que o responsável contou (pelo menos ${TESTIMONIAL_MIN_TEXT} letras).`,
  needAuthor: "Informe o nome de quem contou.",
  archived: "Este depoimento está arquivado.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

// ---------- datas ----------

const p2 = (n: number) => String(n).padStart(2, "0");

/** Data e hora local, ISO sem fuso: "2026-10-07T08:10". */
function stamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function parseStamp(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const [h, min] = (iso.slice(11, 16) || "00:00").split(":").map(Number);
  return new Date(y!, m! - 1, d!, h ?? 0, min ?? 0);
}

/** Agora, na data da demonstração e com a hora real, para os envios ficarem em ordem. */
export function demoNow(real: Date = new Date()) {
  const d = parseStamp(DEMO_TODAY);
  d.setHours(real.getHours(), real.getMinutes(), real.getSeconds());
  return d;
}

/** Soma dias úteis (segunda a sexta), mantendo a hora. */
export function addBusinessDays(from: Date, days: number) {
  const d = new Date(from.getTime());
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) left--;
  }
  return d;
}

/** Regra 4: preocupação sem resposta há mais de 2 dias úteis. */
export function isConcernOverdue(t: FamilyTestimonial, at: Date) {
  if (t.kind !== "preocupacao" || t.reply || t.status === "arquivado") return false;
  return at.getTime() > addBusinessDays(parseStamp(t.receivedAt), CONCERN_BUSINESS_DAYS).getTime();
}

// ---------- sugestões automáticas (demonstração: palavras-chave simples) ----------

function plain(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const KIND_HINTS: { kind: TestimonialKind; words: string[] }[] = [
  { kind: "preocupacao", words: ["preocup", "medo", "chorado", "chorando", "nao quer ir", "triste", "angusti", "assustad"] },
  { kind: "sugestao", words: ["sugest", "sugiro", "sugeriu", "seria possivel", "poderia", "que tal", "gostaria que"] },
  { kind: "elogio", words: ["agradec", "obrigad", "parabens", "elogi", "gratidao"] },
];

/** Tipo sugerido para o depoimento. Banco real: classificação feita no n8n, sempre corrigível. */
export function suggestKind(text: string): TestimonialKind {
  const t = plain(text);
  return KIND_HINTS.find((h) => h.words.some((w) => t.includes(w)))?.kind ?? "sobre_a_crianca";
}

const FLAG_HINTS: { type: Exclude<GuardianFlagType, "outra_crianca">; words: string[] }[] = [
  { type: "violencia", words: ["marca roxa", "apanh", "bateu nel", "bate nel", "agred", "violen", "negligen", "sozinha em casa", "sozinho em casa", "sem nenhum adulto em casa", "machucado em casa"] },
  { type: "saude", words: ["medico", "remedio", "medicamento", "diagnostic", "terapia", "alergi", "exame", "internad"] },
  { type: "juizo_outra_familia", words: ["tem familia que", "essa familia", "aquela familia", "a mae dele", "a mae dela", "o pai dele", "o pai dela", "os pais dele", "os pais dela", "aquela mae"] },
];

function firstName(s: Pick<Student, "name">) {
  return s.name.split(" ")[0] ?? s.name;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Nome inteiro ou primeiro nome, como palavra inteira (com acento). */
function nameRe(name: string) {
  return new RegExp(`(?<![\\p{L}])${escapeRe(name)}(?![\\p{L}])`, "gu");
}

/** Nomes de outros alunos que não podem aparecer: nome completo antes do primeiro nome. */
function otherChildNames(db: Pick<DB, "students">, studentId: string) {
  const subject = db.students.find((s) => s.id === studentId);
  const own = subject ? firstName(subject) : "";
  const names = new Set<string>();
  db.students.forEach((s) => {
    if (s.id === studentId) return;
    names.add(s.name);
    if (firstName(s) !== own) names.add(firstName(s));
  });
  return [...names].sort((a, b) => b.length - a.length);
}

function sentenceWith(text: string, word: string) {
  const parts = text.split(/(?<=[.!?])\s+/);
  return (parts.find((p) => plain(p).includes(word)) ?? text).trim();
}

/**
 * O que o Guardião marcaria. Banco real: o n8n analisa o texto antes de gravar em
 * `depoimentos_familia.alertas_guardiao`.
 */
export function detectGuardianFlags(db: Pick<DB, "students">, studentId: string, text: string): GuardianFlag[] {
  const flags: GuardianFlag[] = [];
  const named = otherChildNames(db, studentId).filter((n) => nameRe(n).test(text));
  if (named.length) {
    // fica só o trecho mais longo de cada menção
    const kept = named.filter((n) => !named.some((o) => o !== n && o.includes(n)));
    flags.push({ type: "outra_crianca", excerpt: kept.join(", ") });
  }
  const t = plain(text);
  FLAG_HINTS.forEach((h) => {
    const word = h.words.find((w) => t.includes(w));
    if (word) flags.push({ type: h.type, excerpt: sentenceWith(text, word) });
  });
  return flags;
}

// ---------- quem vê ----------

const isManager = (a: Pick<Actor, "role">) => a.role === "direcao" || a.role === "coordenacao";

function teachesStudent(db: Pick<DB, "classes" | "students">, a: Actor, studentId: string) {
  const st = db.students.find((s) => s.id === studentId);
  const k = db.classes.find((c) => c.id === st?.klassId);
  return !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

/** Regra 3: suspeita de violência ou negligência fica só com a direção. */
export function isDirectionOnly(t: Pick<FamilyTestimonial, "guardianFlags">) {
  return t.guardianFlags.some((f) => f.type === "violencia");
}

/** Psicóloga não tem a área de depoimentos. */
export function canSeeTestimonialsArea(a: Pick<Actor, "role">) {
  return a.role !== "psicologa";
}

/**
 * Regras 1 e 3. Banco real: política de acesso (RLS) em `depoimentos_familia`.
 */
export function canSeeTestimonial(db: Pick<DB, "classes" | "students">, a: Actor, t: FamilyTestimonial) {
  if (a.role === "direcao") return true;
  if (isDirectionOnly(t)) return false;
  if (a.role === "coordenacao") return true;
  if (a.role === "professora") return teachesStudent(db, a, t.studentId);
  return false;
}

/** Regra 2: troca o nome de outros alunos por "[outra criança]". */
export function maskOtherChildren(db: Pick<DB, "students">, studentId: string, text: string) {
  return otherChildNames(db, studentId).reduce((out, n) => out.replace(nameRe(n), MASK), text);
}

/** O depoimento como cada perfil pode ler. */
export interface TestimonialView extends FamilyTestimonial {
  /** true quando algum nome foi trocado por "[outra criança]" */
  masked: boolean;
  /** true quando só a direção vê (aviso "Encaminhado à direção") */
  directionOnly: boolean;
}

function toView(db: DB, a: Actor, t: FamilyTestimonial): TestimonialView {
  const directionOnly = isDirectionOnly(t);
  if (a.role !== "professora") return { ...t, masked: false, directionOnly };
  const mask = (s: string) => maskOtherChildren(db, t.studentId, s);
  const text = mask(t.text);
  return {
    ...t,
    text,
    guardianFlags: t.guardianFlags.map((f) => ({
      ...f,
      excerpt: f.type === "outra_crianca" ? MASK : mask(f.excerpt),
    })),
    masked: text !== t.text,
    directionOnly,
  };
}

/**
 * Todos os depoimentos que a pessoa pode ver, do mais recente para o mais antigo.
 * Banco real: SELECT em `depoimentos_familia` — a RLS filtra e uma view mascara os nomes.
 */
export function visibleTestimonials(db: DB, a: Actor): TestimonialView[] {
  return db.testimonials
    .filter((t) => canSeeTestimonial(db, a, t))
    .sort((x, y) => y.receivedAt.localeCompare(x.receivedAt))
    .map((t) => toView(db, a, t));
}

/** Só os depoimentos da ficha deste aluno — nunca os que apenas citam o nome dele. */
export function testimonialsOf(db: DB, a: Actor, studentId: string): TestimonialView[] {
  return visibleTestimonials(db, a).filter((t) => t.studentId === studentId);
}

export function newTestimonialsCount(db: DB, a: Actor, studentId?: string) {
  return visibleTestimonials(db, a).filter((t) => t.status === "novo" && (!studentId || t.studentId === studentId)).length;
}

// ---------- histórico de acesso ----------

function actorName(db: Pick<DB, "teachers" | "psychologist">, a: Actor) {
  if (a.role === "psicologa") return db.psychologist.name;
  return db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola";
}

function log(db: DB, a: Actor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-dep-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: actorName(db, a),
    role: a.role,
    what,
  });
}

function studentName(db: Pick<DB, "students">, studentId: string) {
  return db.students.find((s) => s.id === studentId)?.name ?? "um aluno";
}

function mine(db: DB, a: Actor, id: string): FamilyTestimonial {
  const t = db.testimonials.find((x) => x.id === id);
  if (!t) fail(TESTIMONIAL_MSG.notFound);
  if (!canSeeTestimonial(db, a, t)) fail(TESTIMONIAL_MSG.noAccess);
  return t;
}

/** Regra 8: abrir a lista de depoimentos de um aluno já conta como leitura. */
export function logTestimonialsOpened(db: DB, a: Actor, studentId: string, at: Date) {
  const n = testimonialsOf(db, a, studentId).length;
  if (!canSeeTestimonialsArea(a) || (a.role === "professora" && !teachesStudent(db, a, studentId))) {
    fail(TESTIMONIAL_MSG.noAccess);
  }
  log(db, a, at, `Abriu os depoimentos da família de ${studentName(db, studentId)} (${n})`);
}

// ---------- ações ----------

/** Banco real: `marcar_depoimento_lido(depoimento)` — INSERT em `depoimento_leituras`. */
export function markTestimonialRead(db: DB, a: Actor, id: string, at: Date) {
  const t = mine(db, a, id);
  t.readBy.push({ by: actorName(db, a), at: stamp(at) });
  if (t.status === "novo") t.status = "lido";
  log(db, a, at, `Leu um depoimento da família de ${studentName(db, t.studentId)}`);
  return t;
}

/** Regra 4: só coordenação ou direção respondem. Responder fecha o alerta. */
export function replyToTestimonial(db: DB, a: Actor, id: string, text: string, at: Date) {
  if (!isManager(a)) fail(TESTIMONIAL_MSG.onlyManagersReply);
  const t = mine(db, a, id);
  if (t.status === "arquivado") fail(TESTIMONIAL_MSG.archived);
  if (text.trim().length < 3) fail(TESTIMONIAL_MSG.shortReply);
  const by = actorName(db, a);
  t.reply = { text: text.trim(), by, at: stamp(at) };
  t.status = "respondido";
  if (!t.readBy.some((r) => r.by === by)) t.readBy.push({ by, at: stamp(at) });
  syncConcernAlerts(db, at);
  log(db, a, at, `Respondeu a um depoimento da família de ${studentName(db, t.studentId)}`);
  return t;
}

/** Nota interna para a coordenação — é o que a professora pode fazer além de ler. */
export function addTestimonialNote(db: DB, a: Actor, id: string, text: string, at: Date) {
  const t = mine(db, a, id);
  if (text.trim().length < 3) fail(TESTIMONIAL_MSG.shortNote);
  t.internalNotes.push({ text: text.trim(), by: actorName(db, a), at: stamp(at) });
  log(db, a, at, `Deixou uma nota interna em um depoimento da família de ${studentName(db, t.studentId)}`);
  return t;
}

/** Regra 5: nada é apagado; coordenação e direção arquivam. */
export function archiveTestimonial(db: DB, a: Actor, id: string, at: Date) {
  if (!isManager(a)) fail(TESTIMONIAL_MSG.onlyManagersArchive);
  const t = mine(db, a, id);
  t.status = "arquivado";
  syncConcernAlerts(db, at);
  log(db, a, at, `Arquivou um depoimento da família de ${studentName(db, t.studentId)}`);
  return t;
}

/** O tipo sugerido é sempre corrigível pela coordenação ou direção. */
export function setTestimonialKind(db: DB, a: Actor, id: string, kind: TestimonialKind, at: Date) {
  if (!isManager(a)) fail(TESTIMONIAL_MSG.onlyManagersKind);
  const t = mine(db, a, id);
  t.kind = kind;
  syncConcernAlerts(db, at);
  log(db, a, at, `Corrigiu o tipo de um depoimento da família de ${studentName(db, t.studentId)}`);
  return t;
}

/**
 * Regra 6: só a direção pede, só para elogio, e o pedido não muda marketingConsent.
 * Banco real: `pedir_autorizacao_divulgacao(depoimento)`.
 */
export function requestMarketingConsent(db: DB, a: Actor, id: string, at: Date) {
  if (a.role !== "direcao") fail(TESTIMONIAL_MSG.onlyDirectionMarketing);
  const t = mine(db, a, id);
  if (t.kind !== "elogio") fail(TESTIMONIAL_MSG.onlyPraise);
  if (t.marketingRequest) fail(TESTIMONIAL_MSG.alreadyRequested);
  t.marketingRequest = { by: actorName(db, a), at: stamp(at) };
  log(db, a, at, `Pediu autorização para divulgar um elogio da família de ${studentName(db, t.studentId)}`);
  return t;
}

/** Só a família responde ao pedido (na demonstração, um botão faz o papel dela). */
export function answerMarketingConsent(db: DB, id: string, accept: boolean, at: Date) {
  const t = db.testimonials.find((x) => x.id === id);
  if (!t) fail(TESTIMONIAL_MSG.notFound);
  if (!t.marketingRequest) fail(TESTIMONIAL_MSG.noRequest);
  t.marketingRequest.answeredAt = stamp(at);
  t.marketingConsent = accept;
  return t;
}

/**
 * Regra 7: só por ação da coordenação, só "sobre a criança", com vínculo nos dois lados.
 * O nome de outra criança não vai para o registro.
 */
export function takeToCasaTrack(db: DB, a: Actor, id: string, at: Date): Record_ {
  if (a.role !== "coordenacao") fail(TESTIMONIAL_MSG.onlyCoordinationCasa);
  const t = mine(db, a, id);
  if (t.kind !== "sobre_a_crianca") fail(TESTIMONIAL_MSG.onlyAboutChild);
  if (t.recordId) fail(TESTIMONIAL_MSG.alreadyInCasa);
  const student = db.students.find((s) => s.id === t.studentId);
  const record: Record_ = {
    id: `reg-dep-${t.id}`,
    studentId: t.studentId,
    klassId: student?.klassId ?? "",
    teacherId: a.userId,
    date: stamp(at).slice(0, 10),
    text: `A família contou: “${maskOtherChildren(db, t.studentId, t.text).replaceAll(MASK, "um colega")}”`,
    track: "casa",
    isSupportData: false,
    status: "confirmado",
    testimonialId: t.id,
  };
  db.records.push(record);
  t.recordId = record.id;
  log(db, a, at, `Levou para a trilha Casa um depoimento da família de ${studentName(db, t.studentId)}`);
  return record;
}

export interface InPersonInput {
  studentId: string;
  authorName: string;
  relation: string;
  text: string;
}

/** A escola anota o que o responsável disse na porta. Banco real: INSERT em `depoimentos_familia`. */
export function registerInPersonTestimonial(db: DB, a: Actor, input: InPersonInput, at: Date): FamilyTestimonial {
  if (a.role === "psicologa") fail(TESTIMONIAL_MSG.cannotRegister);
  if (!db.students.some((s) => s.id === input.studentId)) fail(TESTIMONIAL_MSG.notFound);
  if (a.role === "professora" && !teachesStudent(db, a, input.studentId)) fail(TESTIMONIAL_MSG.notYourClass);
  if (!input.authorName.trim()) fail(TESTIMONIAL_MSG.needAuthor);
  const text = input.text.trim();
  if (text.length < TESTIMONIAL_MIN_TEXT) fail(TESTIMONIAL_MSG.shortText);
  const t: FamilyTestimonial = {
    id: `dep-${at.getTime()}-${db.testimonials.length + 1}`,
    studentId: input.studentId,
    authorName: input.authorName.trim(),
    relation: input.relation.trim() || "responsável",
    receivedAt: stamp(at),
    channel: "presencial",
    format: "texto",
    text,
    kind: suggestKind(text),
    guardianFlags: detectGuardianFlags(db, input.studentId, text),
    status: "novo",
    readBy: [],
    internalNotes: [],
    marketingConsent: false,
    registeredBy: actorName(db, a),
  };
  db.testimonials.push(t);
  log(db, a, at, `Registrou um depoimento recebido pessoalmente da família de ${studentName(db, t.studentId)}`);
  return t;
}

export interface FamilyAppTestimonialInput {
  studentId: string;
  authorName: string;
  authorPersonId: string;
  relation: string;
  text: string;
}

/**
 * Depoimento enviado pelo responsável no portal da família. Passa pelo Guardião como os do WhatsApp.
 * Banco real: função `familia_enviar_recado(aluno, 'depoimento', texto)`.
 */
export function receiveFamilyAppTestimonial(db: DB, input: FamilyAppTestimonialInput, at: Date): FamilyTestimonial {
  if (!db.students.some((s) => s.id === input.studentId)) fail(TESTIMONIAL_MSG.notFound);
  const text = input.text.trim();
  if (text.length < TESTIMONIAL_MIN_TEXT) fail(TESTIMONIAL_MSG.shortText);
  const t: FamilyTestimonial = {
    id: `dep-${at.getTime()}-${db.testimonials.length + 1}`,
    studentId: input.studentId,
    authorName: input.authorName.trim(),
    authorPersonId: input.authorPersonId,
    relation: input.relation.trim() || "responsável",
    receivedAt: stamp(at),
    channel: "app_familia",
    format: "texto",
    text,
    kind: suggestKind(text),
    guardianFlags: detectGuardianFlags(db, input.studentId, text),
    status: "novo",
    readBy: [],
    internalNotes: [],
    marketingConsent: false,
  };
  db.testimonials.push(t);
  syncConcernAlerts(db, at);
  return t;
}

// ---------- alertas ----------

/**
 * Regra 4: abre o alerta da preocupação sem resposta e fecha quando a família é respondida.
 * O que só a direção vê não gera alerta, para não aparecer a outros perfis.
 * Banco real: rotina agendada `alertas_preocupacao_sem_resposta()`.
 */
export function syncConcernAlerts(db: DB, at: Date) {
  const day = stamp(at).slice(0, 10);
  db.testimonials.forEach((t) => {
    const existing = db.alerts.find((x) => x.testimonialId === t.id);
    if (!existing) {
      if (!isConcernOverdue(t, at) || isDirectionOnly(t)) return;
      const alert: Alert_ = {
        id: `alt-dep-${t.id}`,
        studentId: t.studentId,
        rule: CONCERN_ALERT_RULE,
        reason: `${t.authorName} (${t.relation}) enviou uma preocupação em ${t.receivedAt.slice(8, 10)}/${t.receivedAt.slice(5, 7)} e ainda não recebeu resposta da escola. O prazo é de ${CONCERN_BUSINESS_DAYS} dias úteis.`,
        suggestedAction:
          "Coordenação ou direção abre a ficha do aluno, lê o depoimento em “Depoimentos da família” e responde à família.",
        createdAt: day,
        status: "aberto",
        testimonialId: t.id,
      };
      db.alerts.unshift(alert);
      return;
    }
    if (existing.status !== "aberto") return;
    if (t.reply) {
      existing.status = "encerrado";
      existing.resolution = { note: "Resposta enviada à família.", by: t.reply.by, at: day };
    } else if (t.kind !== "preocupacao" || t.status === "arquivado") {
      existing.status = "encerrado";
      existing.resolution = {
        note: t.status === "arquivado" ? "Depoimento arquivado." : "Depoimento reclassificado: não é uma preocupação.",
        by: "Kuida",
        at: day,
      };
    }
  });
}

// ---------- dados fictícios ----------

type SeedRow = {
  /** posição da turma e do aluno na turma — os nomes do seed mudam, as posições não */
  klass: number;
  pos: number;
  at: string;
  /** primeiro nome de quem contou; o sobrenome é o da família */
  author: string;
  relation: string;
  channel: TestimonialChannel;
  audioSec?: number;
  kind: TestimonialKind;
  status: FamilyTestimonial["status"];
  /** textos sem "ele/ela": o nome da criança é sorteado no seed */
  text: (name: string, other: string) => string;
  registeredBy?: string;
  reply?: { text: (name: string) => string; at: string };
  readAt?: string;
};

const SEED_ROWS: SeedRow[] = [
  // Infantil 4
  { klass: 1, pos: 0, at: "2026-10-07T08:10", author: "Luíza", relation: "mãe", channel: "whatsapp", kind: "preocupacao", status: "novo",
    text: (n) => `${n} anda com medo de ir ao banheiro da escola. Em casa contou que segura a vontade até chegar.` },
  { klass: 1, pos: 0, at: "2026-10-02T19:30", author: "Leandro", relation: "pai", channel: "whatsapp", audioSec: 38, kind: "sobre_a_crianca", status: "lido", readAt: "2026-10-03T07:50",
    text: (n) => `${n} chegou em casa contando a história do sapo e pediu para ler de novo antes de dormir.` },
  { klass: 1, pos: 0, at: "2026-09-18T12:15", author: "Luíza", relation: "mãe", channel: "presencial", registeredBy: "prof-2", kind: "elogio", status: "respondido",
    text: (n) => `Queria agradecer à professora pela paciência na adaptação. ${n} agora entra na sala sorrindo.`,
    reply: { at: "2026-09-18T16:40", text: (n) => `Que alegria ler isso! Vamos contar para a professora. ${n} tem chegado com animação e já escolhe por conta própria o cantinho da leitura.` } },
  { klass: 1, pos: 1, at: "2026-10-08T20:05", author: "Renata", relation: "mãe", channel: "whatsapp", kind: "sobre_a_crianca", status: "novo",
    text: (n, o) => `${n} contou que levou um empurrão de ${o} na fila do lanche e que depois brincaram de massinha lado a lado.` },
  { klass: 1, pos: 1, at: "2026-09-25T07:40", author: "Renata", relation: "mãe", channel: "app_familia", kind: "sugestao", status: "lido", readAt: "2026-09-25T10:05",
    text: () => "Seria possível avisar com mais antecedência os dias de passeio? Assim consigo organizar a mochila com calma." },
  { klass: 1, pos: 1, at: "2026-09-10T18:20", author: "Cecília", relation: "avó", channel: "whatsapp", audioSec: 24, kind: "elogio", status: "respondido",
    text: (n) => `Obrigada pelo carinho com ${n} na semana em que a mãe viajou. Todos os dias ${n} voltou contando o que fez.`,
    reply: { at: "2026-09-11T09:15", text: (n) => `Nós que agradecemos a confiança. ${n} participou de tudo e ajudou a regar a horta da turma.` } },
  { klass: 1, pos: 3, at: "2026-10-09T18:40", author: "Marcelo", relation: "pai", channel: "whatsapp", audioSec: 52, kind: "preocupacao", status: "novo",
    text: (n) => `${n} tem chorado na hora de dormir dizendo que não quer ir para a escola no dia seguinte. Não sei se aconteceu alguma coisa.` },
  { klass: 1, pos: 3, at: "2026-09-30T20:10", author: "Marcelo", relation: "pai", channel: "app_familia", kind: "sobre_a_crianca", status: "lido", readAt: "2026-10-01T08:00",
    text: (n) => `Em casa ${n} começou a contar os degraus da escada em voz alta, até o quinze.` },
  // Infantil 3
  { klass: 0, pos: 1, at: "2026-10-06T21:00", author: "Débora", relation: "mãe", channel: "whatsapp", kind: "elogio", status: "novo",
    text: (n) => `Parabéns pela festa da primavera. ${n} não parou de cantar a música das flores o fim de semana inteiro.` },
  { klass: 0, pos: 1, at: "2026-09-22T13:05", author: "Débora", relation: "mãe", channel: "whatsapp", kind: "preocupacao", status: "respondido",
    text: (n) => `Estou preocupada porque ${n} voltou duas vezes sem comer o lanche esta semana.`,
    reply: { at: "2026-09-23T11:30", text: (n) => `Obrigada por avisar. A professora vai sentar ao lado de ${n} no lanche esta semana e contamos como foi na sexta-feira.` } },
  { klass: 0, pos: 1, at: "2026-08-28T07:35", author: "Rogério", relation: "pai", channel: "presencial", registeredBy: "prof-1", kind: "sugestao", status: "arquivado",
    text: () => "O pai sugeriu um varal de recados na entrada, para quem busca a criança com pressa conseguir ler os avisos do dia." },
  // Infantil 5
  { klass: 2, pos: 1, at: "2026-10-05T19:15", author: "Aline", relation: "mãe", channel: "app_familia", kind: "sobre_a_crianca", status: "lido", readAt: "2026-10-06T08:20",
    text: (n) => `${n} montou uma escolinha com as bonecas e fez a chamada igual à da professora.` },
  { klass: 2, pos: 1, at: "2026-09-15T08:05", author: "Aline", relation: "mãe", channel: "whatsapp", audioSec: 31, kind: "sobre_a_crianca", status: "lido", readAt: "2026-09-15T09:40",
    text: (n) => `${n} começou a usar óculos esta semana, por orientação do médico. Ainda tira os óculos na hora de brincar.` },
  // 1º ano
  { klass: 3, pos: 2, at: "2026-10-08T12:20", author: "Neusa", relation: "avó", channel: "presencial", registeredBy: "prof-4", kind: "preocupacao", status: "novo",
    text: (n) => `A avó contou que ${n} tem passado as tardes sem nenhum adulto em casa e que apareceu com uma marca roxa no braço. Pediu para a escola ficar atenta.` },
  { klass: 3, pos: 2, at: "2026-09-29T17:50", author: "Luciana", relation: "mãe", channel: "whatsapp", kind: "elogio", status: "lido", readAt: "2026-09-30T08:10",
    text: (n) => `Obrigada pelo bilhete com o desenho de ${n}. Colocamos na geladeira e ${n} mostra para todo mundo que chega.` },
  { klass: 3, pos: 2, at: "2026-09-12T09:30", author: "Luciana", relation: "mãe", channel: "whatsapp", kind: "sugestao", status: "lido", readAt: "2026-09-12T11:00",
    text: () => "Gostaria que as festas fossem no sábado. Tem família que nunca participa de nada e depois reclama do horário." },
];

/** 16 depoimentos fictícios em 6 alunos, com datas fixas (agosto a outubro de 2026). */
export function buildTestimonialSeed(
  students: Student[],
  teachers: Teacher[],
  classes: Klass[],
): FamilyTestimonial[] {
  const coord = teachers.find((t) => t.role === "coordenacao")?.name ?? "Coordenação";
  const out: FamilyTestimonial[] = [];
  SEED_ROWS.forEach((row, i) => {
    const klass = classes[row.klass];
    const mates = students.filter((s) => s.klassId === klass?.id);
    const st = mates[row.pos];
    if (!st) return;
    const other = mates.find((s) => s.id !== st.id && firstName(s) !== firstName(st));
    const text = row.text(firstName(st), other ? firstName(other) : "um colega");
    out.push({
      id: `dep-${i + 1}`,
      studentId: st.id,
      authorName: `${row.author} ${st.name.split(" ").slice(-1)[0] ?? ""}`.trim(),
      relation: row.relation,
      receivedAt: row.at,
      channel: row.channel,
      format: row.audioSec ? "audio" : "texto",
      ...(row.audioSec ? { durationSec: row.audioSec } : {}),
      text,
      kind: row.kind,
      guardianFlags: detectGuardianFlags({ students }, st.id, text),
      status: row.status,
      ...(row.reply ? { reply: { text: row.reply.text(firstName(st)), by: coord, at: row.reply.at } } : {}),
      readBy: row.reply
        ? [{ by: coord, at: row.reply.at }]
        : row.readAt
          ? [{ by: coord, at: row.readAt }]
          : [],
      internalNotes: [],
      marketingConsent: false,
      ...(row.registeredBy
        ? { registeredBy: teachers.find((t) => t.id === row.registeredBy)?.name ?? "Escola" }
        : {}),
    });
  });
  return out;
}

/** Dados salvos antes deste módulo ganham os depoimentos fictícios, sem perder o resto. */
export function withTestimonialDefaults(db: DB): DB {
  if (!db.testimonials) {
    db.testimonials = buildTestimonialSeed(db.students, db.teachers, db.classes);
    syncConcernAlerts(db, parseStamp(`${DEMO_TODAY}T09:00`));
  }
  return db;
}

/** Data e hora de um depoimento: "07/10/2026 às 08:10" (só corta o texto). */
export function formatTestimonialDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  const time = iso.slice(11, 16);
  return `${d}/${m}/${y}${time ? ` às ${time}` : ""}`;
}
