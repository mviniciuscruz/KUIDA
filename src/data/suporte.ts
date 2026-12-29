// Ajuda e suporte — regras puras.
// O assistente é simulado por busca nos artigos (ajuda.ts): ele recebe só o perfil e o texto da
// pergunta, NUNCA o banco. Por construção não lê dados de alunos nem muda plano, permissão ou
// situação. Os chamados ficam em db.supportTickets; cada pessoa vê só os próprios, e a direção
// vê também os da equipe da escola, nunca os da família.
// Banco real: `suporte_chamados` e `suporte_mensagens`, com RLS por dono e por lado (escola/família).
import { HELP_ARTICLES, type HelpArticle } from "./ajuda";
import { stepStamp } from "./caminho";
import type { DB, Role, SupportChatLine, SupportTicket, TicketStatus } from "./types";

export const SUPPORT_MSG = {
  noMatch: "Não encontrei isso na ajuda. Quer falar com uma pessoa?",
  demoAnswer: "Resposta automática da demonstração",
  limits: "O assistente responde só com os artigos da ajuda. Ele não vê dados de alunos e não muda plano, permissão nem situação.",
  noChildData: "Não escreva dados de crianças aqui.",
  toPerson: "Vou passar para uma pessoa do suporte. Confira o chamado e envie.",
  urgent: "Este assunto vai direto para uma pessoa do suporte. Confira o chamado e envie.",
  needSubject: "Escreva o assunto do chamado.",
  needDescription: "Descreva o que aconteceu.",
  needText: "Escreva a mensagem.",
  notYours: "Você não tem acesso a este chamado.",
  onlyOwner: "Só quem abriu o chamado pode fazer isso.",
  resolved: "Este chamado está resolvido. Reabra para continuar a conversa.",
  notResolved: "Só dá para fazer isso em um chamado resolvido.",
  reopenExpired: "O prazo de 7 dias para reabrir terminou. Abra um chamado novo.",
  badRating: "Escolha uma nota de 1 a 5.",
  waitingYou: "O suporte está esperando a sua resposta.",
} as const;

export const REOPEN_DAYS = 7;
export const NO_LIMIT = 3;
export const SUGGESTION_LIMIT = 5;

function fail(msg: string): never {
  throw new Error(msg);
}

/** Minúsculas, sem acentos e sem pontuação: "Permissões" e "permissoes" dão no mesmo. */
export const plain = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// ---------- artigos ----------

export const articlesFor = (role: Role): HelpArticle[] => HELP_ARTICLES.filter((a) => a.roles.includes(role));

const pathMatches = (articlePath: string, pathname: string) =>
  articlePath === "/" ? pathname === "/" : pathname === articlePath || pathname.startsWith(`${articlePath}/`);

/** Até 5 artigos para a tela e o perfil atuais: primeiro os da tela, depois os gerais do perfil. */
export function suggestedArticles(role: Role, pathname: string): HelpArticle[] {
  const mine = articlesFor(role);
  const here = mine.filter((a) => a.paths.some((p) => pathMatches(p, pathname)));
  const rest = mine.filter((a) => !here.includes(a));
  return [...here, ...rest].slice(0, SUGGESTION_LIMIT);
}

const STOP = new Set(["como", "para", "que", "uma", "uns", "com", "por", "nao", "sim", "meu", "minha", "dos", "das", "nos", "nas", "the", "quero", "preciso", "posso", "fazer", "faco", "onde", "qual", "quando", "isso", "esta", "este", "tem", "ter", "ser", "sobre", "pra", "kuida"]);
const tokens = (q: string) => plain(q).split(" ").filter((w) => w.length >= 3 && !STOP.has(w));
/** "permissões" e "permissão" casam pelo começo da palavra. */
const stem = (w: string) => (w.length > 5 ? w.slice(0, w.length - 2) : w.length > 4 ? w.slice(0, w.length - 1) : w);
const hasWord = (text: string, w: string) => ` ${text}`.includes(` ${stem(w)}`);

function scoreOf(a: HelpArticle, words: string[]) {
  const title = plain(a.title);
  const keys = plain(a.keywords ?? "");
  const body = plain(a.steps.join(" "));
  let strong = 0;
  let weak = 0;
  for (const w of words) {
    if (hasWord(title, w) || hasWord(keys, w)) strong += 1;
    else if (hasWord(body, w)) weak += 1;
  }
  return { strong, weak, total: strong * 3 + weak };
}

/** Busca que ignora acentos, só entre os artigos do perfil. */
export function searchArticles(role: Role, query: string): HelpArticle[] {
  const words = tokens(query);
  if (!words.length) return [];
  return articlesFor(role)
    .map((a) => ({ a, s: scoreOf(a, words) }))
    .filter((x) => x.s.total > 0)
    .sort((x, y) => y.s.total - x.s.total)
    .map((x) => x.a);
}

/** O artigo que o assistente usa: precisa casar no título ou nas palavras-chave, ou em duas palavras do texto. */
function bestArticle(role: Role, question: string): HelpArticle | null {
  const words = tokens(question);
  if (!words.length) return null;
  const ranked = articlesFor(role)
    .map((a) => ({ a, s: scoreOf(a, words) }))
    .filter((x) => x.s.strong >= 1 || x.s.weak >= 2)
    .sort((x, y) => y.s.total - x.s.total);
  return ranked[0]?.a ?? null;
}

// ---------- assistente ----------

export interface UrgentTopic {
  id: string;
  label: string;
}

const has = (t: string, ...parts: string[]) => parts.some((p) => t.includes(p));
const URGENT: (UrgentTopic & { test: (t: string) => boolean })[] = [
  { id: "cobranca", label: "Cobrança", test: (t) => has(t, "cobranca", "boleto", "fatura", "pagamento", "nota fiscal", "cobrado", "cobraram", "reembolso") },
  { id: "fora_do_ar", label: "Sistema fora do ar", test: (t) => has(t, "fora do ar", "sistema caiu", "kuida caiu", "site caiu", "nao abre", "nao carrega", "tela branca", "nao consigo entrar", "nao consigo acessar") },
  { id: "dados", label: "Vazamento de dados ou pedido da LGPD", test: (t) => has(t, "vazamento", "vazou", "vazaram", "lgpd", "apagar meus dados", "excluir meus dados", "exclusao de dados", "exclusao dos dados", "copia dos meus dados", "portabilidade", "encarregado") },
  { id: "guardiao", label: "Alerta do Guardião que não chegou", test: (t) => has(t, "guardiao") && has(t, "nao chegou", "nao recebi", "nao apareceu", "nao veio", "nao avisou", "nao abriu") },
  { id: "cancelamento", label: "Cancelamento", test: (t) => has(t, "cancelar", "cancelamento", "encerrar o contrato", "encerrar a conta", "encerrar o plano") },
];

/** Assunto que não passa pelo assistente. */
export function urgentTopic(text: string): UrgentTopic | null {
  const t = plain(text);
  const hit = URGENT.find((u) => u.test(t));
  return hit ? { id: hit.id, label: hit.label } : null;
}

export const asksForPerson = (text: string) =>
  has(plain(text), "falar com uma pessoa", "falar com alguem", "falar com pessoa", "atendente", "humano", "pessoa de verdade", "quero uma pessoa", "falar com o suporte", "abrir chamado", "abrir um chamado");

export interface Escalation {
  reason: "tres_nao" | "pediu_pessoa" | "urgente";
  /** assunto sugerido para o chamado */
  subject: string;
  urgentTopic?: string;
  note: string;
}

export interface AssistantChat {
  lines: SupportChatLine[];
  noCount: number;
  /** a última resposta ainda espera o "Resolveu?" */
  awaitingFeedback: boolean;
  escalation?: Escalation;
}

export const newChat = (): AssistantChat => ({ lines: [], noCount: 0, awaitingFeedback: false });

const short = (s: string) => (s.length > 60 ? `${s.slice(0, 57).trimEnd()}…` : s);

/**
 * Uma pergunta ao assistente. Só perfil e texto entram: não há banco aqui.
 * A resposta é sempre o texto de um artigo, com o artigo de origem, ou o aviso de que não achou.
 */
export function askAssistant(chat: AssistantChat, role: Role, text: string): AssistantChat {
  const question = text.trim();
  if (!question || chat.escalation) return chat;
  const lines: SupportChatLine[] = [...chat.lines, { from: "pessoa", text: question }];
  const urgent = urgentTopic(question);
  if (urgent) {
    return { ...chat, lines: [...lines, { from: "assistente", text: SUPPORT_MSG.urgent }], awaitingFeedback: false, escalation: { reason: "urgente", subject: urgent.label, urgentTopic: urgent.label, note: SUPPORT_MSG.urgent } };
  }
  if (asksForPerson(question)) {
    return { ...chat, lines: [...lines, { from: "assistente", text: SUPPORT_MSG.toPerson }], awaitingFeedback: false, escalation: { reason: "pediu_pessoa", subject: "", note: SUPPORT_MSG.toPerson } };
  }
  const article = bestArticle(role, question);
  if (!article) return { ...chat, lines: [...lines, { from: "assistente", text: SUPPORT_MSG.noMatch }], awaitingFeedback: false };
  return {
    ...chat,
    lines: [...lines, { from: "assistente", text: article.steps.join("\n"), articleId: article.id, articleTitle: article.title }],
    awaitingFeedback: true,
  };
}

/** "Resolveu?" — o terceiro "Não" vira chamado. */
export function answerFeedback(chat: AssistantChat, solved: boolean): AssistantChat {
  if (!chat.awaitingFeedback || chat.escalation) return chat;
  if (solved) return { ...chat, awaitingFeedback: false };
  const noCount = chat.noCount + 1;
  if (noCount < NO_LIMIT) return { ...chat, noCount, awaitingFeedback: false };
  const first = chat.lines.find((l) => l.from === "pessoa")?.text ?? "";
  return {
    ...chat,
    noCount,
    awaitingFeedback: false,
    lines: [...chat.lines, { from: "assistente", text: SUPPORT_MSG.toPerson }],
    escalation: { reason: "tres_nao", subject: short(first), note: SUPPORT_MSG.toPerson },
  };
}

// ---------- tela de origem ----------

const SCREENS: [string, string][] = [
  ["/familia/ajuda", "Ajuda (Portal da Família)"],
  ["/familia/parecer", "Parecer (Portal da Família)"],
  ["/familia/dossie", "Dossiê (Portal da Família)"],
  ["/familia", "Portal da Família"],
  ["/alunos/", "Ficha do aluno"],
  ["/alunos", "Alunos"],
  ["/turmas", "Turmas"],
  ["/registros", "Registros"],
  ["/rodada", "Rodada de áudios"],
  ["/audio-turma", "Áudio da turma"],
  ["/mapa-turma", "Mapa da turma"],
  ["/parecer", "Parecer"],
  ["/reunioes", "Reuniões com a família"],
  ["/diario", "Diário do dia"],
  ["/sugestoes", "Sugestões da semana"],
  ["/paineis", "Painéis"],
  ["/acompanhamento", "Acompanhamento psicológico"],
  ["/aprovacoes", "Aprovações"],
  ["/alertas", "Alertas"],
  ["/casos-restritos", "Casos restritos"],
  ["/ficha-familia", "Ficha da família"],
  ["/avaliacoes", "Avaliações"],
  ["/radar", "Radar de rematrícula"],
  ["/deslocamento", "Deslocamento"],
  ["/conversas", "Conversas"],
  ["/inclusao", "Inclusão na escola"],
  ["/pessoas", "Pessoas"],
  ["/ajuda", "Central de ajuda"],
  ["/configuracoes", "Configurações"],
  ["/login", "Entrada"],
];

/** Nome da tela de origem. Nunca leva o endereço completo: a ficha de um aluno vira só "Ficha do aluno". */
export function screenLabel(pathname: string): string {
  if (pathname === "/") return "Visão geral";
  return SCREENS.find(([p]) => pathname.startsWith(p))?.[1] ?? "Outra tela";
}

// ---------- chamados ----------

export interface SupportActor {
  personId: string;
  role: Role;
  name: string;
}

type SupportDb = Pick<DB, "supportTickets">;

export const audienceOf = (role: Role): SupportTicket["audience"] => (role === "responsavel" ? "familia" : "escola");

const isMine = (t: SupportTicket, a: SupportActor) => t.ownerId === a.personId && t.audience === audienceOf(a.role);
/** Própria pessoa; a direção vê também os da equipe da escola, nunca os da família. */
const canSee = (t: SupportTicket, a: SupportActor) => isMine(t, a) || (a.role === "direcao" && t.audience === "escola");

const dayMs = 24 * 60 * 60 * 1000;
const canReopenAt = (t: SupportTicket, now: Date) =>
  t.status === "resolvido" && !!t.resolvedAt && now.getTime() - new Date(t.resolvedAt).getTime() <= REOPEN_DAYS * dayMs;

export interface TicketView extends SupportTicket {
  mine: boolean;
  canReply: boolean;
  canReopen: boolean;
  canRate: boolean;
  canSimulate: boolean;
}

function viewOf(t: SupportTicket, a: SupportActor, now: Date): TicketView {
  const mine = isMine(t, a);
  return {
    ...t,
    mine,
    canReply: mine && t.status !== "resolvido",
    canReopen: mine && canReopenAt(t, now),
    canRate: mine && t.status === "resolvido" && t.rating === undefined,
    canSimulate: mine && t.status !== "resolvido" && t.status !== "aguardando_voce",
  };
}

/** Os chamados que esta pessoa pode ver, do mais novo para o mais antigo. */
export function visibleTickets(db: SupportDb, actor: SupportActor, now: Date): TicketView[] {
  return db.supportTickets
    .filter((t) => canSee(t, actor))
    .map((t) => viewOf(t, actor, now))
    .sort((a, b) => b.number - a.number);
}

export const myTickets = (db: SupportDb, actor: SupportActor, now: Date) => visibleTickets(db, actor, now).filter((t) => t.mine);
export const teamTickets = (db: SupportDb, actor: SupportActor, now: Date) => visibleTickets(db, actor, now).filter((t) => !t.mine);

export interface TicketInput {
  subject: string;
  description: string;
  origin: string;
  chat?: SupportChatLine[];
  urgentTopic?: string;
}

export function openTicket(db: SupportDb, actor: SupportActor, input: TicketInput, now: Date): SupportTicket {
  const subject = input.subject.trim();
  const description = input.description.trim();
  if (!subject) fail(SUPPORT_MSG.needSubject);
  if (!description) fail(SUPPORT_MSG.needDescription);
  const number = db.supportTickets.reduce((m, t) => Math.max(m, t.number), 0) + 1;
  const ticket: SupportTicket = {
    id: `cham-${number}`,
    number,
    ownerId: actor.personId,
    ownerName: actor.name,
    ownerRole: actor.role,
    audience: audienceOf(actor.role),
    subject,
    description,
    origin: input.origin,
    ...(input.urgentTopic ? { urgentTopic: input.urgentTopic } : {}),
    chat: input.chat ?? [],
    status: "novo",
    messages: [],
    createdAt: stepStamp(now),
  };
  db.supportTickets.push(ticket);
  return ticket;
}

function ownTicket(db: SupportDb, actor: SupportActor, id: string): SupportTicket {
  const t = db.supportTickets.find((x) => x.id === id);
  if (!t || !canSee(t, actor)) fail(SUPPORT_MSG.notYours);
  if (!isMine(t, actor)) fail(SUPPORT_MSG.onlyOwner);
  return t;
}

const pushMessage = (t: SupportTicket, from: "pessoa" | "suporte", author: string, text: string, now: Date) =>
  t.messages.push({ id: `${t.id}-m${t.messages.length + 1}`, from, author, text, at: stepStamp(now) });

export function replyTicket(db: SupportDb, actor: SupportActor, id: string, text: string, now: Date) {
  const t = ownTicket(db, actor, id);
  if (!text.trim()) fail(SUPPORT_MSG.needText);
  if (t.status === "resolvido") fail(SUPPORT_MSG.resolved);
  pushMessage(t, "pessoa", actor.name, text.trim(), now);
  if (t.status === "aguardando_voce") t.status = "em_atendimento";
}

export function reopenTicket(db: SupportDb, actor: SupportActor, id: string, text: string, now: Date) {
  const t = ownTicket(db, actor, id);
  if (t.status !== "resolvido") fail(SUPPORT_MSG.notResolved);
  if (!canReopenAt(t, now)) fail(SUPPORT_MSG.reopenExpired);
  if (!text.trim()) fail(SUPPORT_MSG.needText);
  pushMessage(t, "pessoa", actor.name, text.trim(), now);
  t.status = "em_atendimento";
  delete t.resolvedAt;
  delete t.rating;
  delete t.ratingNote;
}

export function rateTicket(db: SupportDb, actor: SupportActor, id: string, rating: number, note: string) {
  const t = ownTicket(db, actor, id);
  if (t.status !== "resolvido") fail(SUPPORT_MSG.notResolved);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(SUPPORT_MSG.badRating);
  t.rating = rating;
  if (note.trim()) t.ratingNote = note.trim();
}

export const SUPPORT_TEAM = "Suporte do Kuida (demonstração)";
const NEXT: Record<Exclude<TicketStatus, "resolvido" | "aguardando_voce">, { status: TicketStatus; text: string }> = {
  novo: { status: "em_atendimento", text: "Recebemos o seu chamado e já estamos olhando." },
  em_atendimento: { status: "aguardando_voce", text: "Para seguir, conte em qual passo isso acontece e o que aparece na tela." },
};

/**
 * Só na demonstração: faz o papel do suporte para mostrar o ciclo completo.
 * Novo → Em atendimento → Aguardando você → (a pessoa responde) → Resolvido.
 */
export function simulateSupportReply(db: SupportDb, actor: SupportActor, id: string, now: Date) {
  const t = ownTicket(db, actor, id);
  if (t.status === "resolvido") fail(SUPPORT_MSG.resolved);
  if (t.status === "aguardando_voce") fail(SUPPORT_MSG.waitingYou);
  const asked = t.messages.some((m) => m.from === "suporte" && m.text === NEXT.em_atendimento.text);
  const lastAsk = t.messages.map((m) => m.text).lastIndexOf(NEXT.em_atendimento.text);
  const answered = asked && t.messages.slice(lastAsk + 1).some((m) => m.from === "pessoa");
  if (t.status === "em_atendimento" && answered) {
    pushMessage(t, "suporte", SUPPORT_TEAM, "Obrigado pela resposta. Ajustamos e está resolvido. Se voltar a acontecer, reabra este chamado em até 7 dias.", now);
    t.status = "resolvido";
    t.resolvedAt = stepStamp(now);
    return;
  }
  const next = NEXT[t.status];
  pushMessage(t, "suporte", SUPPORT_TEAM, next.text, now);
  t.status = next.status;
}

/** Dados salvos antes desta função ganham a lista vazia. */
export function withSupportDefaults(db: DB): DB {
  db.supportTickets = db.supportTickets ?? [];
  return db;
}
