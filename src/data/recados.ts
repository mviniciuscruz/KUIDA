// Recado do dia — regras puras, sem UI e sem estado global.
// A família avisa a professora sobre como a criança está HOJE, para ela acolher e observar.
// É separado dos Depoimentos (que guardam a história da criança).
// O store (src/data/store.ts) só embrulha estas funções; no banco real elas viram funções SQL
// com as mesmas regras. Toda função que recusa algo lança um erro em português.
import { DEMO_TODAY, MASK, detectGuardianFlags, maskOtherChildren } from "./depoimentos";
import type { Actor } from "./meetings";
import type { Alert_, DB, DailyNote, DailyNoteReason, Klass, School, Student, Teacher } from "./types";

/** Prazo provisório do histórico na ficha do aluno — decisão do advogado. */
export const NOTE_HISTORY_DAYS = 30;
export const NOTE_TEXT_MAX = 500;
export const NOTE_REPLY_MAX = 200;
/** Recado não visto até 1 hora depois do início das aulas vira lembrete para a coordenação. */
export const NOTE_REMINDER_MINUTES = 60;
export const NOTE_ALERT_RULE = "recado_encaminhado_direcao" as const;
/** Hora fixa do "agora" da demonstração, para a tela não depender do relógio de quem abre. */
export const NOTE_DEMO_TIME = "08:30";

export const HEALTH_REASONS: DailyNoteReason[] = ["remedio", "dor_mal_estar"];
export const HEALTH_PROTOCOL = "Remédio na escola só com receita e autorização, conforme o protocolo da escola";
export const ROUTED_NOTICE = "Recado encaminhado à direção";
export const QUICK_REPLIES = [
  "Obrigada por avisar, vou ficar de olho 💛",
  "Recebido! Vou acolher com carinho hoje.",
  "Obrigada. Qualquer novidade, a escola avisa.",
];

export const NOTE_MSG = {
  noAccess: "Você não tem acesso a este recado.",
  notFound: "Recado não encontrado.",
  needReason: "Escolha pelo menos um motivo.",
  needTextForOther: "Conte em poucas palavras o que está acontecendo.",
  longText: `O recado tem no máximo ${NOTE_TEXT_MAX} caracteres.`,
  needAuthor: "Informe quem está enviando o recado.",
  onlyClassOrCoordination: "Só a professora da turma ou a coordenação marcam “Ciente”.",
  routed: "Este recado foi encaminhado à direção.",
  notDelivered: "Este recado ainda não chegou para a professora.",
  onlyTeacherReplies: "Só a professora da turma responde ao recado.",
  shortReply: "Escreva a resposta para a família.",
  longReply: `A resposta tem no máximo ${NOTE_REPLY_MAX} caracteres.`,
  noDose:
    "Dose e horário de remédio não são combinados pelo Kuida. Remédio na escola só com receita e autorização, com a coordenação.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

// ---------- datas e horas (texto local sem fuso, como no restante da demonstração) ----------

const p2 = (n: number) => String(n).padStart(2, "0");

function stamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

function parseStamp(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const [h, min] = (iso.slice(11, 16) || "00:00").split(":").map(Number);
  return new Date(y!, m! - 1, d!, h ?? 0, min ?? 0);
}

function addDays(day: string, n: number) {
  const d = parseStamp(day);
  d.setDate(d.getDate() + n);
  return stamp(d).slice(0, 10);
}

function addMinutes(iso: string, n: number) {
  const d = parseStamp(iso);
  d.setMinutes(d.getMinutes() + n);
  return stamp(d);
}

function daysBetween(fromDay: string, toDay: string) {
  return Math.round((parseStamp(toDay).getTime() - parseStamp(fromDay).getTime()) / 86_400_000);
}

/** O "agora" da demonstração: o mesmo dia do restante do histórico fictício, às 8h30. */
export function noteDemoNow() {
  return parseStamp(`${DEMO_TODAY}T${NOTE_DEMO_TIME}`);
}

/** "07:42" → "7h42"; "07:00" → "7h". */
export function formatHour(time: string) {
  const [h, m] = time.slice(-5).split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

export function formatNoteDay(day: string) {
  const [y, m, d] = day.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

// ---------- regra 2: horário da escola ----------

type Window = Pick<School, "messageWindowStart" | "messageWindowEnd">;

/**
 * Quando o recado chega para a professora. Dentro da janela, na hora; antes dela, no início
 * da janela do mesmo dia; depois dela, no início da janela do dia seguinte.
 * Banco real: coluna calculada `recados_do_dia.entrega_em`.
 */
export function deliveryAt(sentAt: string, school: Window) {
  const day = sentAt.slice(0, 10);
  const time = sentAt.slice(11, 16);
  if (time < school.messageWindowStart) return `${day}T${school.messageWindowStart}`;
  if (time > school.messageWindowEnd) return `${addDays(day, 1)}T${school.messageWindowStart}`;
  return sentAt.slice(0, 16);
}

export function isDelivered(note: Pick<DailyNote, "sentAt">, school: Window, at: Date) {
  return stamp(at) >= deliveryAt(note.sentAt, school);
}

/** "Chega para a professora às 7h" */
export function arrivalLabel(school: Window) {
  return `Chega para a professora às ${formatHour(school.messageWindowStart)}`;
}

// ---------- quem vê ----------

function teaches(db: Pick<DB, "classes">, a: Actor, klassId: string) {
  const k = db.classes.find((c) => c.id === klassId);
  return a.role === "professora" && !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

/** Regra 3: remédio ou dor/mal-estar aparece em destaque para a coordenação. */
export function isHealthNote(n: Pick<DailyNote, "reasons">) {
  return n.reasons.some((r) => HEALTH_REASONS.includes(r));
}

export function isRoutedToDirection(n: Pick<DailyNote, "routedTo">) {
  return n.routedTo === "direcao";
}

/** Professora (da turma), coordenação e — só para o que foi encaminhado — direção. */
export function canSeeDailyNotesArea(a: Pick<Actor, "role">) {
  return a.role !== "psicologa";
}

/** Regra 6: fora do histórico depois de 30 dias. */
export function isExpired(n: Pick<DailyNote, "forDate">, at: Date) {
  return daysBetween(n.forDate, stamp(at).slice(0, 10)) > NOTE_HISTORY_DAYS;
}

/**
 * Regras 1, 2, 4 e 6. Banco real: política de acesso (RLS) em `recados_do_dia`.
 * - direção: só o que o Guardião encaminhou a ela;
 * - coordenação: todos (o encaminhado à direção, só como aviso);
 * - professora e auxiliar da turma: os que já chegaram (o encaminhado, só como aviso);
 * - outras professoras e psicóloga: nada.
 */
export function canSeeDailyNote(db: Pick<DB, "classes" | "school">, a: Actor, n: DailyNote, at: Date) {
  if (isExpired(n, at)) return false;
  if (a.role === "direcao") return isRoutedToDirection(n);
  if (a.role === "coordenacao") return true;
  if (a.role === "professora") return teaches(db, a, n.klassId) && isDelivered(n, db.school, at);
  return false;
}

/** O recado como cada perfil pode ler. */
export interface DailyNoteView {
  id: string;
  studentId: string;
  klassId: string;
  forDate: string;
  sentAt: string;
  /** true: a pessoa vê só "Recado encaminhado à direção", sem autor, motivos ou texto */
  redacted: boolean;
  /** recado completo (com nomes mascarados para a professora); ausente quando redacted */
  note?: DailyNote;
  masked: boolean;
  isToday: boolean;
  delivered: boolean;
  deliveryAt: string;
  health: boolean;
  /** já passou 1 hora do início das aulas e ninguém marcou "Ciente" */
  overdue: boolean;
}

function reminderDue(n: DailyNote, school: Window, at: Date) {
  if (n.seenBy || isRoutedToDirection(n)) return false;
  const start = `${n.forDate}T${school.messageWindowStart}`;
  const arrived = deliveryAt(n.sentAt, school);
  const from = arrived > start ? arrived : start;
  return stamp(at) >= addMinutes(from, NOTE_REMINDER_MINUTES);
}

function toView(db: DB, a: Actor, n: DailyNote, at: Date): DailyNoteView {
  const today = stamp(at).slice(0, 10);
  const base = {
    id: n.id,
    studentId: n.studentId,
    klassId: n.klassId,
    forDate: n.forDate,
    sentAt: n.sentAt,
    isToday: n.forDate === today,
    delivered: isDelivered(n, db.school, at),
    deliveryAt: deliveryAt(n.sentAt, db.school),
  };
  if (isRoutedToDirection(n) && a.role !== "direcao") {
    return { ...base, redacted: true, masked: false, health: false, overdue: false };
  }
  let note = n;
  let masked = false;
  if (a.role === "professora") {
    const mask = (s: string) => maskOtherChildren(db, n.studentId, s);
    const text = n.text === undefined ? undefined : mask(n.text);
    masked = text !== n.text;
    note = {
      ...n,
      ...(text === undefined ? {} : { text }),
      guardianFlags: n.guardianFlags.map((f) => ({
        ...f,
        excerpt: f.type === "outra_crianca" ? MASK : mask(f.excerpt),
      })),
    };
  }
  return {
    ...base,
    redacted: false,
    note,
    masked,
    health: isHealthNote(n),
    overdue: reminderDue(n, db.school, at),
  };
}

/**
 * Todos os recados que a pessoa pode ver (últimos 30 dias), do mais recente para o mais antigo.
 * Banco real: SELECT em `recados_do_dia` — a RLS filtra e uma view mascara os nomes.
 */
export function visibleDailyNotes(db: DB, a: Actor, at: Date): DailyNoteView[] {
  return db.dailyNotes
    .filter((n) => canSeeDailyNote(db, a, n, at))
    .sort((x, y) => y.forDate.localeCompare(x.forDate) || y.sentAt.localeCompare(x.sentAt))
    .map((n) => toView(db, a, n, at));
}

/** Regra 6: em destaque só no dia a que o recado se refere. */
export function todaysDailyNotes(db: DB, a: Actor, at: Date): DailyNoteView[] {
  return visibleDailyNotes(db, a, at)
    .filter((v) => v.isToday)
    .sort((x, y) => x.sentAt.localeCompare(y.sentAt));
}

/** Histórico da ficha do aluno: últimos 30 dias. */
export function dailyNotesOf(db: DB, a: Actor, studentId: string, at: Date): DailyNoteView[] {
  return visibleDailyNotes(db, a, at).filter((v) => v.studentId === studentId);
}

/** Recados de hoje ainda não vistos, por aluno — o envelope ao lado do nome. */
export function unseenTodayByStudent(db: DB, a: Actor, at: Date): Map<string, DailyNoteView[]> {
  const out = new Map<string, DailyNoteView[]>();
  if (a.role !== "professora" && a.role !== "coordenacao") return out;
  todaysDailyNotes(db, a, at)
    .filter((v) => !v.redacted && v.delivered && !v.note?.seenBy)
    .forEach((v) => out.set(v.studentId, [...(out.get(v.studentId) ?? []), v]));
  return out;
}

/** Regra 5: lembretes para a coordenação. Banco real: view `recados_sem_ciente`. */
export function coordinationReminders(db: DB, a: Actor, at: Date): DailyNoteView[] {
  if (a.role !== "coordenacao") return [];
  return todaysDailyNotes(db, a, at).filter((v) => v.overdue);
}

/** O que a família vê sobre o recado que mandou. */
export function familyStatus(n: DailyNote, school: Window, at: Date) {
  if (n.seenBy) {
    const who = n.seenBy.role === "coordenacao" ? "A coordenação" : "A professora";
    return `${who} viu ✓ às ${formatHour(n.seenBy.at.slice(11, 16))}`;
  }
  if (!isDelivered(n, school, at)) return arrivalLabel(school);
  return "Recebido pela escola. A professora ainda não abriu.";
}

// ---------- histórico de acesso ----------

function actorName(db: Pick<DB, "teachers" | "psychologist">, a: Actor) {
  if (a.role === "psicologa") return db.psychologist.name;
  return db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola";
}

function log(db: DB, a: Actor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-rec-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: actorName(db, a),
    role: a.role,
    what,
  });
}

function studentName(db: Pick<DB, "students">, studentId: string) {
  return db.students.find((s) => s.id === studentId)?.name ?? "um aluno";
}

function mine(db: DB, a: Actor, id: string, at: Date): DailyNote {
  const n = db.dailyNotes.find((x) => x.id === id);
  if (!n) fail(NOTE_MSG.notFound);
  if (!canSeeDailyNote(db, a, n, at)) fail(NOTE_MSG.noAccess);
  return n;
}

/** Regra 8: abrir os recados de hoje conta como leitura. */
export function logTodayNotesOpened(db: DB, a: Actor, at: Date) {
  if (a.role !== "professora" && a.role !== "coordenacao") fail(NOTE_MSG.noAccess);
  const n = todaysDailyNotes(db, a, at).length;
  log(db, a, at, `Abriu os recados do dia das famílias (${n})`);
}

/** Regra 8: abrir o histórico de recados de um aluno conta como leitura. */
export function logStudentNotesOpened(db: DB, a: Actor, studentId: string, at: Date) {
  const student = db.students.find((s) => s.id === studentId);
  const allowed =
    !!student &&
    (a.role === "coordenacao" || a.role === "direcao" || teaches(db, a, student.klassId));
  if (!allowed) fail(NOTE_MSG.noAccess);
  const n = dailyNotesOf(db, a, studentId, at).length;
  log(db, a, at, `Abriu os recados da família de ${studentName(db, studentId)} (${n})`);
}

// ---------- ações ----------

/**
 * Regra 5: só a professora (ou auxiliar) da turma ou a coordenação marcam "Ciente".
 * Banco real: `marcar_recado_ciente(recado)`.
 */
export function markNoteSeen(db: DB, a: Actor, id: string, at: Date) {
  if (a.role !== "professora" && a.role !== "coordenacao") fail(NOTE_MSG.onlyClassOrCoordination);
  const n = db.dailyNotes.find((x) => x.id === id);
  if (!n) fail(NOTE_MSG.notFound);
  if (a.role === "professora" && !teaches(db, a, n.klassId)) fail(NOTE_MSG.onlyClassOrCoordination);
  if (isExpired(n, at)) fail(NOTE_MSG.noAccess);
  if (isRoutedToDirection(n)) fail(NOTE_MSG.routed);
  if (a.role === "professora" && !isDelivered(n, db.school, at)) fail(NOTE_MSG.notDelivered);
  if (!n.seenBy) n.seenBy = { by: actorName(db, a), at: stamp(at), role: a.role };
  log(db, a, at, `Marcou “Ciente” no recado do dia da família de ${studentName(db, n.studentId)}`);
  return n;
}

const DOSE_RE = /\b\d+\s?(mg|ml|gotas?|comprimidos?|h\b|horas?)|\bdose\b|\bàs\s?\d{1,2}/i;

/**
 * Resposta curta e opcional da professora. Responder também marca "Ciente".
 * Regra 3: em recado de remédio ou mal-estar, a professora não confirma dose nem horário.
 */
export function replyToNote(db: DB, a: Actor, id: string, text: string, at: Date) {
  const found = db.dailyNotes.find((x) => x.id === id);
  if (!found) fail(NOTE_MSG.notFound);
  if (!teaches(db, a, found.klassId)) fail(NOTE_MSG.onlyTeacherReplies);
  const n = mine(db, a, id, at);
  if (isRoutedToDirection(n)) fail(NOTE_MSG.routed);
  const reply = text.trim();
  if (reply.length < 2) fail(NOTE_MSG.shortReply);
  if (reply.length > NOTE_REPLY_MAX) fail(NOTE_MSG.longReply);
  if (isHealthNote(n) && DOSE_RE.test(reply)) fail(NOTE_MSG.noDose);
  if (!n.seenBy) n.seenBy = { by: actorName(db, a), at: stamp(at), role: a.role };
  n.teacherReply = { text: reply, at: stamp(at) };
  log(db, a, at, `Respondeu ao recado do dia da família de ${studentName(db, n.studentId)}`);
  return n;
}

export interface DailyNoteInput {
  studentId: string;
  authorName: string;
  relation: string;
  reasons: DailyNoteReason[];
  text?: string;
  format?: "texto" | "audio";
  durationSec?: number;
  channel: DailyNote["channel"];
}

/**
 * A família envia o recado (na demonstração, pela prévia "Ver como a família").
 * Regra 7: não cria registro em trilha nenhuma. Regra 4: o Guardião decide para quem vai.
 * Banco real: INSERT em `recados_do_dia`, feito pelo n8n ao receber a mensagem.
 */
export function sendDailyNote(db: DB, input: DailyNoteInput, at: Date): DailyNote {
  const student = db.students.find((s) => s.id === input.studentId);
  if (!student) fail(NOTE_MSG.notFound);
  if (!input.authorName.trim()) fail(NOTE_MSG.needAuthor);
  const reasons = [...new Set(input.reasons)];
  if (!reasons.length) fail(NOTE_MSG.needReason);
  const text = input.text?.trim() ?? "";
  if (text.length > NOTE_TEXT_MAX) fail(NOTE_MSG.longText);
  if (reasons.length === 1 && reasons[0] === "outro" && !text) fail(NOTE_MSG.needTextForOther);
  const sentAt = stamp(at);
  const guardianFlags = text ? detectGuardianFlags(db, student.id, text) : [];
  const violence = guardianFlags.some((f) => f.type === "violencia");
  const note: DailyNote = {
    id: `rec-${at.getTime()}-${db.dailyNotes.length + 1}`,
    studentId: student.id,
    klassId: student.klassId,
    authorName: input.authorName.trim(),
    relation: input.relation.trim() || "responsável",
    sentAt,
    forDate: deliveryAt(sentAt, db.school).slice(0, 10),
    reasons,
    ...(text ? { text } : {}),
    format: input.format ?? "texto",
    ...(input.format === "audio" && input.durationSec ? { durationSec: Math.round(input.durationSec) } : {}),
    channel: input.channel,
    guardianFlags,
    routedTo: violence ? "direcao" : HEALTH_REASONS.some((r) => reasons.includes(r)) ? "coordenacao" : "professora",
  };
  db.dailyNotes.push(note);
  syncDirectionAlerts(db, at);
  return note;
}

/**
 * Regra 4: o recado encaminhado vira alerta só para a direção.
 * Banco real: gatilho em `recados_do_dia` que insere em `alertas` com destinatário "direcao".
 */
export function syncDirectionAlerts(db: DB, at: Date) {
  db.dailyNotes.filter(isRoutedToDirection).forEach((n) => {
    if (db.alerts.some((x) => x.dailyNoteId === n.id)) return;
    const alert: Alert_ = {
      id: `alt-rec-${n.id}`,
      studentId: n.studentId,
      rule: NOTE_ALERT_RULE,
      reason: `O Guardião encaminhou à direção o recado do dia de ${n.authorName} (${n.relation}), de ${formatNoteDay(n.forDate)}: o texto sugere violência ou negligência. A professora e a coordenação veem só o aviso de encaminhamento.`,
      suggestedAction:
        "Direção lê o recado na ficha do aluno, em “Recados da família”, e segue o protocolo de proteção da escola.",
      createdAt: stamp(at).slice(0, 10),
      status: "aberto",
      onlyFor: "direcao",
      dailyNoteId: n.id,
    };
    db.alerts.unshift(alert);
  });
}

/**
 * Regra 6: depois de 30 dias o recado some de vez.
 * Banco real: rotina agendada `apagar_recados_vencidos()`.
 */
export function purgeExpiredNotes(db: DB, at: Date) {
  const before = db.dailyNotes.length;
  db.dailyNotes = db.dailyNotes.filter((n) => !isExpired(n, at));
  return before - db.dailyNotes.length;
}

// ---------- dados fictícios ----------

type SeedRow = {
  /** posição da turma e do aluno na turma — os nomes do seed mudam, as posições não */
  klass: number;
  pos: number;
  /** dias antes de hoje a que o recado se refere */
  daysAgo: number;
  /** hora do envio; `eveBefore` = enviado na noite anterior, depois do horário da escola */
  time: string;
  eveBefore?: boolean;
  author: string;
  relation: string;
  channel: DailyNote["channel"];
  reasons: DailyNoteReason[];
  audioSec?: number;
  /** textos sem "ele/ela": o nome da criança é sorteado no seed */
  text?: (name: string, other: string) => string;
  seen?: string;
  reply?: string;
};

const SEED_ROWS: SeedRow[] = [
  // ---- hoje: Infantil 4 (4 recados) e Infantil 3 (2 recados)
  { klass: 1, pos: 2, daysAgo: 0, time: "06:35", author: "Tatiane", relation: "mãe", channel: "whatsapp", reasons: ["dormiu_mal"],
    text: (n, o) => `${n} dormiu mal e acordou falando da briga com ${o} no parque. Talvez precise de um tempo antes da roda.` },
  { klass: 1, pos: 4, daysAgo: 0, time: "20:40", eveBefore: true, author: "Camila", relation: "mãe", channel: "app_familia", reasons: ["aconteceu_algo", "triste_chateado"],
    text: (n) => `O avô de ${n} faleceu ontem. ${n} chorou bastante antes de dormir e pode ser que peça colo hoje.` },
  { klass: 1, pos: 5, daysAgo: 0, time: "06:50", author: "Rodrigo", relation: "pai", channel: "whatsapp", reasons: ["remedio"],
    text: (n) => `${n} está tomando antibiótico para a garganta. A receita está na mochila, dentro da pasta azul.` },
  { klass: 1, pos: 6, daysAgo: 0, time: "07:10", author: "Simone", relation: "mãe", channel: "whatsapp", audioSec: 21, reasons: ["sem_animo", "comeu_pouco"],
    text: (n) => `${n} acordou sem ânimo e quase não tomou café da manhã.`,
    seen: "07:42", reply: QUICK_REPLIES[0] },
  { klass: 0, pos: 3, daysAgo: 0, time: "06:20", author: "Lourdes", relation: "avó", channel: "whatsapp", reasons: ["outro"],
    text: (n) => `${n} está com medo de voltar para casa hoje. Ontem apanhou do padrasto e ficou com uma marca roxa nas costas.` },
  { klass: 0, pos: 5, daysAgo: 0, time: "06:55", author: "Fernanda", relation: "mãe", channel: "app_familia", reasons: ["dor_mal_estar"],
    text: () => "Reclamou de dor de barriga ao acordar, mas quis vir. Se piorar, podem me ligar." },
  // ---- últimos 15 dias
  { klass: 1, pos: 2, daysAgo: 2, time: "06:40", author: "Tatiane", relation: "mãe", channel: "whatsapp", reasons: ["comeu_pouco"], seen: "07:20",
    text: () => "Não quis jantar ontem nem tomar o leite hoje cedo." },
  { klass: 1, pos: 8, daysAgo: 3, time: "07:05", author: "Paulo", relation: "pai", channel: "whatsapp", reasons: ["dormiu_mal"], seen: "07:31", reply: QUICK_REPLIES[1] },
  { klass: 1, pos: 4, daysAgo: 4, time: "06:58", author: "Camila", relation: "mãe", channel: "app_familia", reasons: ["aconteceu_algo"], seen: "07:15",
    text: (n) => `O avô de ${n} foi internado ontem à noite e a casa está agitada.` },
  { klass: 1, pos: 9, daysAgo: 6, time: "07:20", author: "Vanessa", relation: "mãe", channel: "whatsapp", audioSec: 15, reasons: ["triste_chateado"], seen: "07:48",
    text: (n) => `${n} chorou porque o brinquedo favorito quebrou ontem.` },
  { klass: 1, pos: 6, daysAgo: 8, time: "06:30", author: "Simone", relation: "mãe", channel: "whatsapp", reasons: ["sem_animo"], seen: "07:12" },
  { klass: 1, pos: 11, daysAgo: 11, time: "21:15", eveBefore: true, author: "Eduardo", relation: "pai", channel: "app_familia", reasons: ["dor_mal_estar"], seen: "07:25",
    text: () => "Teve dor de ouvido à noite. Hoje acordou melhor, mas fica o aviso." },
  { klass: 0, pos: 5, daysAgo: 1, time: "06:45", author: "Fernanda", relation: "mãe", channel: "app_familia", reasons: ["dormiu_mal", "sem_animo"], seen: "07:36" },
  { klass: 0, pos: 7, daysAgo: 5, time: "07:00", author: "Cristiane", relation: "mãe", channel: "whatsapp", reasons: ["aconteceu_algo"], seen: "07:22", reply: QUICK_REPLIES[1],
    text: () => "Mudamos de casa no fim de semana e o quarto novo ainda está estranho na hora de dormir." },
  { klass: 0, pos: 9, daysAgo: 9, time: "06:52", author: "Thiago", relation: "pai", channel: "whatsapp", reasons: ["comeu_pouco"],
    text: () => "Saiu de casa sem comer nada. Mandei uma fruta a mais na lancheira." },
  { klass: 0, pos: 2, daysAgo: 14, time: "07:08", author: "Aline", relation: "mãe", channel: "whatsapp", reasons: ["remedio"], seen: "07:40",
    text: () => "Está terminando o xarope da tosse. A coordenação já tem a receita." },
];

function firstName(s: Pick<Student, "name">) {
  return s.name.split(" ")[0] ?? s.name;
}

/** 6 recados de hoje em 2 turmas e 10 dos últimos 15 dias, com datas fixas a partir de DEMO_TODAY. */
export function buildDailyNoteSeed(students: Student[], teachers: Teacher[], classes: Klass[]): DailyNote[] {
  const out: DailyNote[] = [];
  SEED_ROWS.forEach((row, i) => {
    const klass = classes[row.klass];
    const mates = students.filter((s) => s.klassId === klass?.id);
    const st = mates[row.pos];
    if (!klass || !st) return;
    const other = mates.find((s) => s.id !== st.id && firstName(s) !== firstName(st));
    const forDate = addDays(DEMO_TODAY, -row.daysAgo);
    const text = row.text?.(firstName(st), other ? firstName(other) : "um colega");
    const guardianFlags = text ? detectGuardianFlags({ students }, st.id, text) : [];
    const violence = guardianFlags.some((f) => f.type === "violencia");
    const teacher = teachers.find((t) => t.id === klass.teacherId)?.name ?? "Professora";
    out.push({
      id: `rec-${i + 1}`,
      studentId: st.id,
      klassId: klass.id,
      authorName: `${row.author} ${st.name.split(" ").slice(-1)[0] ?? ""}`.trim(),
      relation: row.relation,
      sentAt: `${row.eveBefore ? addDays(forDate, -1) : forDate}T${row.time}`,
      forDate,
      reasons: row.reasons,
      ...(text ? { text } : {}),
      format: row.audioSec ? "audio" : "texto",
      ...(row.audioSec ? { durationSec: row.audioSec } : {}),
      channel: row.channel,
      guardianFlags,
      ...(row.seen ? { seenBy: { by: teacher, at: `${forDate}T${row.seen}`, role: "professora" as const } } : {}),
      ...(row.seen && row.reply ? { teacherReply: { text: row.reply, at: `${forDate}T${row.seen}` } } : {}),
      routedTo: violence ? "direcao" : HEALTH_REASONS.some((r) => row.reasons.includes(r)) ? "coordenacao" : "professora",
    });
  });
  return out;
}

/** Janela antiga do seed (só fim de tarde): com ela nenhum recado chegaria de manhã. */
const OLD_WINDOW = { start: "17:00", end: "19:00" };
export const SCHOOL_HOURS = { start: "07:00", end: "17:00" };

/** Dados salvos antes deste módulo ganham os recados fictícios, sem perder o resto. */
export function withDailyNoteDefaults(db: DB): DB {
  if (!db.dailyNotes) {
    db.dailyNotes = buildDailyNoteSeed(db.students, db.teachers, db.classes);
    if (db.school.messageWindowStart === OLD_WINDOW.start && db.school.messageWindowEnd === OLD_WINDOW.end) {
      db.school.messageWindowStart = SCHOOL_HOURS.start;
      db.school.messageWindowEnd = SCHOOL_HOURS.end;
    }
    syncDirectionAlerts(db, noteDemoNow());
  }
  return db;
}
