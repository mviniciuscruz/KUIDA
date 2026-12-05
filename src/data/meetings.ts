// Reuniões com a família — regras puras, sem UI e sem estado global.
// O store (src/data/store.ts) só embrulha estas funções; no banco real elas viram
// funções SQL com as mesmas regras. Toda função que recusa algo lança um erro em português.
import type {
  DB,
  DeliveryKind,
  Klass,
  Meeting,
  MeetingDelivery,
  MeetingMinutes,
  MeetingMode,
  MeetingParticipant,
  MeetingRecording,
  Role,
  Student,
} from "./types";

/** Quem está agindo. Banco real: vem da sessão (auth.uid() + papel). */
export interface Actor {
  role: Role;
  userId: string;
}

/** Prazo provisório para apagar a gravação — decisão do advogado. */
export const RECORDING_RETENTION_DAYS = 90;
export const COPY_LINK_MAX_DAYS = 7;
export const ALERT_NOTE_MIN = 10;
export const SUMMARY_MAX_SECONDS = 120;
export const MEETING_MAX_SECONDS = 90 * 60;

export const MSG = {
  cannotSchedule: "Só direção, coordenação ou professora agendam reuniões com a família.",
  noAccess: "Você não tem acesso a esta reunião.",
  needContact: "Informe pelo menos um responsável com WhatsApp ou e-mail.",
  onlyGuardian: "Só o responsável responde ao pedido de gravação.",
  notRecordable:
    "Esta reunião não pode ser gravada: nem todos os responsáveis aceitaram. Só o resumo falado de quem conduziu é permitido.",
  onlyConductor: "Só quem conduziu a reunião grava ou envia o resumo.",
  copyOnlyAccepted: "A cópia da gravação só vai para o responsável que aceitou gravar.",
  copyMaxDays: `O link da cópia expira em até ${COPY_LINK_MAX_DAYS} dias.`,
  noRecording: "Esta reunião não tem gravação para enviar.",
  onlyReviewers: "Só a coordenação ou a direção aprova a ata.",
  ownMinutes:
    "Quem conduziu a reunião não aprova a própria ata. Outra pessoa da coordenação ou da direção precisa revisar.",
  alertsOpen: "Resolva os alertas do Guardião antes de aprovar a ata.",
  shortNote: `Escreva uma nota de pelo menos ${ALERT_NOTE_MIN} letras contando como o alerta foi resolvido.`,
  locked: "Depois de aprovada, a ata não muda.",
  onlyApproved: "Só a ata aprovada vai para assinatura.",
  notSigning: "Esta ata não está em assinatura.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

// ---------- datas ----------

const p2 = (n: number) => String(n).padStart(2, "0");

/** Data e hora local, ISO sem fuso: "2026-12-10T17:30". */
export function stamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function addDaysStamp(d: Date, days: number) {
  return stamp(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes()));
}

/** "10/12/2026" — só corta o texto, para dar igual no servidor e no navegador. */
export function formatDay(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export function formatDayTime(iso: string) {
  const time = iso.slice(11, 16);
  return time ? `${formatDay(iso)} às ${time}` : formatDay(iso);
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m} min${s ? ` ${s} s` : ""}` : `${s} s`;
}

// ---------- quem vê e quem pode ----------

/** Regra 1: psicóloga não agenda. */
export function canScheduleMeeting(a: Pick<Actor, "role">) {
  return a.role === "direcao" || a.role === "coordenacao" || a.role === "professora";
}

/** Regra 7: professora vê só as que conduziu; coordenação e direção veem todas; psicóloga não vê. */
export function canSeeMeeting(a: Actor, m: Meeting) {
  if (a.role === "direcao" || a.role === "coordenacao") return true;
  if (a.role === "professora") return m.conductedBy === a.userId;
  return false;
}

/** Banco real: SELECT em `reunioes` filtrado pela política de acesso (RLS). */
export function visibleMeetings(db: DB, a: Actor): Meeting[] {
  return db.meetings
    .filter((m) => canSeeMeeting(a, m))
    .sort((x, y) => y.scheduledAt.localeCompare(x.scheduledAt));
}

/** Por que esta pessoa não pode revisar a ata — ou null quando pode. */
export function reviewBlockReason(a: Actor, m: Meeting): string | null {
  if (a.role !== "direcao" && a.role !== "coordenacao") return MSG.onlyReviewers;
  if (a.userId === m.conductedBy) return MSG.ownMinutes;
  return null;
}

function meetingFor(db: DB, a: Actor, id: string): Meeting {
  const m = db.meetings.find((x) => x.id === id);
  if (!m || !canSeeMeeting(a, m)) fail(MSG.noAccess);
  return m;
}

export function participantsOf(db: DB, meetingId: string) {
  return db.meetingParticipants.filter((p) => p.meetingId === meetingId);
}

export function guardiansOf(db: DB, meetingId: string) {
  return participantsOf(db, meetingId).filter((p) => p.role === "responsavel");
}

export function deliveriesOf(db: DB, meetingId: string) {
  return db.meetingDeliveries
    .filter((d) => d.meetingId === meetingId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

export function recordingOf(db: DB, meetingId: string): MeetingRecording | undefined {
  return db.meetingRecordings.find((r) => r.meetingId === meetingId);
}

/** Versão mais recente da ata. */
export function currentMinutes(db: DB, meetingId: string): MeetingMinutes | undefined {
  return db.meetingMinutes
    .filter((x) => x.meetingId === meetingId)
    .sort((a, b) => b.version - a.version)[0];
}

function nextId(prefix: string, list: { id: string }[]) {
  let n = list.length + 1;
  while (list.some((x) => x.id === `${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

function deliver(
  db: DB,
  p: MeetingParticipant,
  kind: DeliveryKind,
  now: Date,
  extra: { link?: string; expiresAt?: string } = {},
) {
  const d: MeetingDelivery = {
    id: nextId("envio", db.meetingDeliveries),
    meetingId: p.meetingId,
    participantId: p.id,
    kind,
    channel: p.whatsapp ? "whatsapp" : "email",
    at: stamp(now),
    ...extra,
  };
  db.meetingDeliveries.push(d);
  return d;
}

const hasContact = (g: { whatsapp?: string; email?: string }) =>
  !!g.whatsapp?.trim() || !!g.email?.trim();

// ---------- 1. agendar ----------

export interface ScheduleInput {
  studentId: string;
  subject: string;
  scheduledAt: string;
  mode: MeetingMode;
  guardians: { name: string; whatsapp?: string; email?: string }[];
}

/**
 * Agenda em nome de quem está logado, na situação "agendada".
 * Banco real: função `agendar_reuniao(...)` com INSERT em `reunioes` e `reuniao_participantes`.
 */
export function scheduleMeeting(db: DB, a: Actor, input: ScheduleInput): Meeting {
  if (!canScheduleMeeting(a)) fail(MSG.cannotSchedule);
  if (!db.students.some((s) => s.id === input.studentId)) fail("Escolha o aluno da reunião.");
  if (input.subject.trim().length < 3) fail("Escreva o assunto da reunião.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(input.scheduledAt)) fail("Informe a data e a hora da reunião.");
  const guardians = input.guardians.filter((g) => g.name.trim());
  if (!guardians.some(hasContact)) fail(MSG.needContact);

  const meeting: Meeting = {
    id: nextId("reu", db.meetings),
    studentId: input.studentId,
    conductedBy: a.userId,
    mode: input.mode,
    subject: input.subject.trim(),
    scheduledAt: input.scheduledAt.slice(0, 16),
    status: "agendada",
    willRecord: null,
  };
  db.meetings.push(meeting);
  guardians.forEach((g) => {
    db.meetingParticipants.push({
      id: nextId("part", db.meetingParticipants),
      meetingId: meeting.id,
      role: "responsavel",
      name: g.name.trim(),
      ...(g.whatsapp?.trim() ? { whatsapp: g.whatsapp.trim() } : {}),
      ...(g.email?.trim() ? { email: g.email.trim() } : {}),
      consent: null,
      signStatus: "pendente",
    });
  });
  db.meetingParticipants.push({
    id: nextId("part", db.meetingParticipants),
    meetingId: meeting.id,
    role: "escola",
    name: db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola",
    consent: null,
    signStatus: "pendente",
  });
  return meeting;
}

/** Envia o pedido de consentimento aos responsáveis. Banco real: `pedir_consentimento(reuniao)`. */
export function requestConsent(db: DB, a: Actor, meetingId: string, now: Date) {
  const m = meetingFor(db, a, meetingId);
  if (m.status !== "agendada") fail("O pedido de consentimento já foi enviado.");
  m.status = "aguardando_consentimento";
  guardiansOf(db, m.id)
    .filter(hasContact)
    .forEach((p) => deliver(db, p, "pedido_consentimento", now));
}

// ---------- 2. consentimento ----------

function meetingLink(m: Meeting) {
  return m.mode === "teams"
    ? `https://teams.microsoft.com/l/meetup-join/demonstracao-${m.id}`
    : `https://meet.google.com/demonstracao-${m.id}`;
}

/**
 * Resposta do responsável. Grava só se TODOS aceitarem; uma recusa já decide.
 * Banco real: `responder_consentimento(participante, aceita)`, chamada pelo link do responsável.
 */
export function answerConsent(db: DB, meetingId: string, participantId: string, accept: boolean, now: Date) {
  const m = db.meetings.find((x) => x.id === meetingId);
  const p = db.meetingParticipants.find((x) => x.id === participantId && x.meetingId === meetingId);
  if (!m || !p) fail("Reunião ou participante não encontrado.");
  if (p.role !== "responsavel") fail(MSG.onlyGuardian);
  if (m.status !== "aguardando_consentimento") fail("Esta reunião não está aguardando consentimento.");
  if (p.consent !== null) fail("Este responsável já respondeu.");
  p.consent = accept;
  p.consentAt = stamp(now);
  const guardians = guardiansOf(db, m.id);
  if (!accept) m.willRecord = false;
  else if (guardians.every((g) => g.consent === true)) m.willRecord = true;
  else return;
  m.status = "pronta";
  if (m.mode !== "presencial") {
    m.link = meetingLink(m);
    guardians.filter(hasContact).forEach((g) => deliver(db, g, "link_reuniao", now, { link: m.link! }));
  }
}

// ---------- 3. gravação ----------

/**
 * A gravação da reunião só existe se willRecord = true; senão, só o resumo falado de quem conduziu.
 * Banco real: INSERT em `reuniao_gravacoes` (o gatilho confere `reunioes.vai_gravar`).
 */
export function registerRecording(
  db: DB,
  a: Actor,
  meetingId: string,
  input: { kind: MeetingRecording["kind"]; durationSec: number },
  now: Date,
): MeetingRecording {
  const m = meetingFor(db, a, meetingId);
  if (m.status !== "pronta") fail("Esta reunião ainda não está pronta para acontecer.");
  if (input.kind === "reuniao" && m.willRecord !== true) fail(MSG.notRecordable);
  const online = input.kind === "reuniao" && m.mode !== "presencial";
  // a gravação online vem da própria plataforma; a do app é sempre de quem conduziu
  if (!online && a.userId !== m.conductedBy) fail(MSG.onlyConductor);
  const rec: MeetingRecording = {
    id: nextId("grav", db.meetingRecordings),
    meetingId: m.id,
    kind: input.kind,
    origin: online ? (m.mode as "teams" | "meet") : "app",
    durationSec: Math.max(1, Math.round(input.durationSec)),
    deleteAt: addDaysStamp(now, RECORDING_RETENTION_DAYS).slice(0, 10),
  };
  db.meetingRecordings.push(rec);
  m.status = "processando";
  return rec;
}

/** Resumo escrito por quem conduziu, quando o microfone não está disponível. Não gera gravação. */
export function submitWrittenSummary(db: DB, a: Actor, meetingId: string, text: string) {
  const m = meetingFor(db, a, meetingId);
  if (m.status !== "pronta") fail("Esta reunião ainda não está pronta para acontecer.");
  if (a.userId !== m.conductedBy) fail(MSG.onlyConductor);
  if (text.trim().length < 5) fail("Escreva o resumo da reunião.");
  m.status = "processando";
}

function draftMinutes(db: DB, m: Meeting, summary?: string): Omit<MeetingMinutes, "id" | "version"> {
  const first = db.students.find((s) => s.id === m.studentId)?.name.split(" ")[0] ?? "a criança";
  const source = recordingOf(db, m.id)?.kind === "reuniao" ? "da gravação da reunião" : "do resumo de quem conduziu";
  return {
    meetingId: m.id,
    agenda: [m.subject, `Como ${first} tem passado os dias na escola`, "O que a família observa em casa"],
    points: [
      `A escola contou o que observou de ${first} nas últimas semanas, com exemplos de sala.`,
      "A família contou como tem sido a rotina em casa e tirou dúvidas.",
      "Escola e família compararam o que cada uma observou, sem comparar com outras crianças.",
    ],
    agreements: [
      "A escola avisa a família, pelo canal combinado, quando houver novidade.",
      `A família mantém em casa a rotina combinada com ${first}.`,
    ],
    nextSteps: ["Nova conversa em cerca de 30 dias para ver como as coisas caminharam."],
    text:
      summary?.trim() ||
      `Reunião sobre “${m.subject}”. Este texto foi montado a partir ${source} e precisa ser lido por uma pessoa antes de ir para a família. (Texto fictício da demonstração.)`,
    alerts: [],
    alertsResolved: false,
    status: "em_revisao",
  };
}

/**
 * Simula a IA: cria a ata v1 e manda para revisão.
 * Banco real: o n8n transcreve, monta a ata e faz INSERT em `reuniao_atas`.
 */
export function generateMinutes(db: DB, meetingId: string, summary?: string): MeetingMinutes {
  const m = db.meetings.find((x) => x.id === meetingId);
  if (!m) fail("Reunião não encontrada.");
  if (m.status !== "processando") fail("A ata só é criada depois da reunião.");
  const minutes: MeetingMinutes = {
    ...draftMinutes(db, m, summary),
    id: nextId("ata", db.meetingMinutes),
    version: 1,
  };
  db.meetingMinutes.push(minutes);
  m.status = "ata_em_revisao";
  return minutes;
}

// ---------- 4. cópia da gravação ----------

/** Só para o responsável que aceitou, por link que expira em até 7 dias. */
export function sendRecordingCopy(
  db: DB,
  a: Actor,
  meetingId: string,
  participantId: string,
  now: Date,
  days = COPY_LINK_MAX_DAYS,
): MeetingDelivery {
  const m = meetingFor(db, a, meetingId);
  const rec = recordingOf(db, m.id);
  if (!rec || rec.kind !== "reuniao") fail(MSG.noRecording);
  const p = db.meetingParticipants.find((x) => x.id === participantId && x.meetingId === m.id);
  if (!p || p.role !== "responsavel" || p.consent !== true) fail(MSG.copyOnlyAccepted);
  if (!(days >= 1 && days <= COPY_LINK_MAX_DAYS)) fail(MSG.copyMaxDays);
  return deliver(db, p, "copia_gravacao", now, {
    link: `https://kuida.exemplo/gravacao/${rec.id}/${p.id}`,
    expiresAt: addDaysStamp(now, days),
  });
}

// ---------- 5. ata ----------

function reviewable(db: DB, a: Actor, meetingId: string) {
  const m = meetingFor(db, a, meetingId);
  const minutes = currentMinutes(db, m.id);
  if (!minutes) fail("Esta reunião ainda não tem ata.");
  if (minutes.status !== "em_revisao") fail(MSG.locked);
  return { m, minutes };
}

function requireReviewer(a: Actor, m: Meeting) {
  const reason = reviewBlockReason(a, m);
  if (reason) fail(reason);
}

/** Ajuste do texto enquanto a ata está em revisão. Depois de aprovada, a ata não muda. */
export function editMinutesText(db: DB, a: Actor, meetingId: string, text: string) {
  const { minutes } = reviewable(db, a, meetingId);
  if (text.trim().length < 5) fail("O texto da ata não pode ficar vazio.");
  minutes.text = text.trim();
}

/** O alerta do Guardião só some com uma nota de quem revisou. */
export function resolveAlerts(db: DB, a: Actor, meetingId: string, note: string) {
  const { m, minutes } = reviewable(db, a, meetingId);
  requireReviewer(a, m);
  if (note.trim().length < ALERT_NOTE_MIN) fail(MSG.shortNote);
  minutes.alertsResolved = true;
  minutes.alertsNote = note.trim();
}

/**
 * "Pedir ajuste": a versão atual vira "substituida" e nasce a seguinte, em revisão.
 * Na demonstração, a nova versão sai sem os trechos apontados pelo Guardião.
 */
export function requestAdjustment(db: DB, a: Actor, meetingId: string): MeetingMinutes {
  const { m, minutes } = reviewable(db, a, meetingId);
  requireReviewer(a, m);
  minutes.status = "substituida";
  const flagged = minutes.alerts.map((x) => x.excerpt).filter(Boolean);
  const clean = (items: string[]) => items.filter((i) => !flagged.some((f) => i.includes(f)));
  const next: MeetingMinutes = {
    id: nextId("ata", db.meetingMinutes),
    meetingId: m.id,
    version: minutes.version + 1,
    agenda: clean(minutes.agenda),
    points: clean(minutes.points),
    agreements: clean(minutes.agreements),
    nextSteps: clean(minutes.nextSteps),
    text: clean(minutes.text.split(/(?<=[.!?])\s+/)).join(" "),
    alerts: [],
    alertsResolved: false,
    status: "em_revisao",
  };
  db.meetingMinutes.push(next);
  return next;
}

/** Só coordenação ou direção, nunca quem conduziu, e nunca com alerta em aberto. */
export function approveMinutes(db: DB, a: Actor, meetingId: string, now: Date) {
  const { m, minutes } = reviewable(db, a, meetingId);
  requireReviewer(a, m);
  if (minutes.alerts.length && !minutes.alertsResolved) fail(MSG.alertsOpen);
  minutes.status = "aprovada";
  minutes.approvedBy = a.userId;
  minutes.approvedAt = stamp(now);
  m.status = "ata_aprovada";
}

// ---------- 6. assinatura ----------

/** Quem assina: os responsáveis e quem conduziu. */
export function signersOf(db: DB, meetingId: string) {
  return participantsOf(db, meetingId);
}

/**
 * Só ata aprovada vai. Na demonstração só muda a situação e gera links fictícios;
 * a chamada real à plataforma de assinatura acontece no n8n (src/integrations/assinatura.ts).
 */
export function sendForSignature(db: DB, a: Actor, meetingId: string, now: Date) {
  const m = meetingFor(db, a, meetingId);
  const minutes = currentMinutes(db, m.id);
  if (!minutes || minutes.status !== "aprovada") fail(MSG.onlyApproved);
  minutes.status = "em_assinatura";
  m.status = "em_assinatura";
  signersOf(db, m.id).forEach((p) => {
    p.signStatus = "enviada";
    delete p.signedAt;
    deliver(db, p, "pedido_assinatura", now, {
      link: `https://assinatura.exemplo/demonstracao/${minutes.id}/${p.id}`,
    });
  });
}

/**
 * Aviso da plataforma de assinatura. A ata só fica "assinada" quando TODOS assinaram;
 * "visualizou" depois de "assinou" não desfaz; uma recusa devolve a ata para revisão.
 * Banco real: `registrar_evento_assinatura(...)`, chamada pelo n8n (assinatura-3-receber-aviso.js).
 */
export function recordSignEvent(
  db: DB,
  meetingId: string,
  participantId: string,
  event: "visualizou" | "assinou" | "recusou",
  now: Date,
) {
  const m = db.meetings.find((x) => x.id === meetingId);
  const p = db.meetingParticipants.find((x) => x.id === participantId && x.meetingId === meetingId);
  const minutes = currentMinutes(db, meetingId);
  if (!m || !p || !minutes) fail("Reunião ou participante não encontrado.");
  if (m.status !== "em_assinatura" || minutes.status !== "em_assinatura") fail(MSG.notSigning);

  if (event === "visualizou") {
    if (p.signStatus !== "assinou") p.signStatus = "visualizou";
    return;
  }
  if (event === "assinou") {
    p.signStatus = "assinou";
    p.signedAt = stamp(now);
    const signers = signersOf(db, m.id);
    if (signers.every((s) => s.signStatus === "assinou")) {
      minutes.status = "assinada";
      m.status = "assinada";
      signers
        .filter((s) => s.role === "responsavel" && hasContact(s))
        .forEach((s) =>
          deliver(db, s, "ata_assinada", now, {
            link: `https://assinatura.exemplo/demonstracao/${minutes.id}/assinada`,
          }),
        );
    }
    return;
  }
  // recusa: a ata aprovada não muda — ela fica como "recusada" e nasce uma nova versão em revisão
  minutes.status = "recusada";
  const { id: _id, version, approvedBy: _by, approvedAt: _at, ...rest } = minutes;
  db.meetingMinutes.push({
    ...rest,
    id: nextId("ata", db.meetingMinutes),
    version: version + 1,
    status: "em_revisao",
  });
  signersOf(db, m.id).forEach((s) => {
    s.signStatus = "pendente";
    delete s.signedAt;
  });
  m.status = "ata_em_revisao";
}

// ---------- dados fictícios ----------

type MeetingSeed = Pick<
  DB,
  "meetings" | "meetingParticipants" | "meetingRecordings" | "meetingMinutes" | "meetingDeliveries"
>;

/** Três reuniões fictícias: aguardando consentimento, ata em revisão com alerta e assinada. */
export function buildMeetingSeed(students: Student[], classes: Klass[]): MeetingSeed {
  const klass = classes.find((k) => k.teacherId === "prof-2");
  const mine = students.filter((s) => s.klassId === klass?.id);
  const a = mine[1] ?? students[0];
  const b = mine[4] ?? students[1];
  const c = students.filter((s) => s.klassId !== klass?.id)[20] ?? students[2];
  const out: MeetingSeed = {
    meetings: [],
    meetingParticipants: [],
    meetingRecordings: [],
    meetingMinutes: [],
    meetingDeliveries: [],
  };
  if (!a || !b || !c) return out;
  const last = (s: Student) => s.name.split(" ").slice(-1)[0] ?? "";
  const first = (s: Student) => s.name.split(" ")[0] ?? s.name;
  const env = (
    n: number,
    meetingId: string,
    participantId: string,
    kind: DeliveryKind,
    channel: "whatsapp" | "email",
    at: string,
    extra: { link?: string; expiresAt?: string } = {},
  ): MeetingDelivery => ({ id: `envio-${n}`, meetingId, participantId, kind, channel, at, ...extra });

  // 1 — aguardando o sim dos responsáveis
  out.meetings.push({
    id: "reu-1",
    studentId: a.id,
    conductedBy: "prof-2",
    mode: "presencial",
    subject: "Adaptação à rotina da tarde",
    scheduledAt: "2026-12-10T17:30",
    status: "aguardando_consentimento",
    willRecord: null,
  });
  out.meetingParticipants.push(
    { id: "part-1", meetingId: "reu-1", role: "responsavel", name: a.guardianName, whatsapp: "(19) 90000-0101", consent: true, consentAt: "2026-12-03T19:12", signStatus: "pendente" },
    { id: "part-2", meetingId: "reu-1", role: "responsavel", name: `Paulo ${last(a)}`, email: "paulo@exemplo.com", consent: null, signStatus: "pendente" },
    { id: "part-3", meetingId: "reu-1", role: "escola", name: "", consent: null, signStatus: "pendente" },
  );
  out.meetingDeliveries.push(
    env(1, "reu-1", "part-1", "pedido_consentimento", "whatsapp", "2026-12-03T16:40"),
    env(2, "reu-1", "part-2", "pedido_consentimento", "email", "2026-12-03T16:40"),
  );

  // 2 — ata em revisão, com 1 alerta do Guardião
  const link2 = "https://meet.google.com/demonstracao-reu-2";
  out.meetings.push({
    id: "reu-2",
    studentId: b.id,
    conductedBy: "prof-2",
    mode: "meet",
    subject: "Conflitos na hora do parque",
    scheduledAt: "2026-12-02T18:00",
    link: link2,
    status: "ata_em_revisao",
    willRecord: true,
  });
  out.meetingParticipants.push(
    { id: "part-4", meetingId: "reu-2", role: "responsavel", name: b.guardianName, whatsapp: "(19) 90000-0102", email: "familia2@exemplo.com", consent: true, consentAt: "2026-11-27T20:05", signStatus: "pendente" },
    { id: "part-5", meetingId: "reu-2", role: "escola", name: "", consent: null, signStatus: "pendente" },
  );
  out.meetingRecordings.push({ id: "grav-1", meetingId: "reu-2", kind: "reuniao", origin: "meet", durationSec: 1560, deleteAt: "2027-03-02" });
  out.meetingMinutes.push({
    id: "ata-1",
    meetingId: "reu-2",
    version: 1,
    agenda: ["Conflitos na hora do parque", `Como ${first(b)} tem brincado com a turma`, "O que a família observa em casa"],
    points: [
      `A professora contou que, em três dias da última semana, ${first(b)} saiu da brincadeira chorando quando perdeu a vez no escorregador.`,
      `Em um desses dias, ${first(b)} empurrou a colega Helena na fila do escorregador.`,
      "A família contou que em casa a espera pela vez também tem sido difícil, principalmente no fim do dia.",
    ],
    agreements: [
      "A professora vai combinar a ordem da fila com a turma antes de ir para o parque.",
      "A família vai usar em casa o mesmo combinado de esperar a vez, com as mesmas palavras.",
    ],
    nextSteps: ["Nova conversa em 30 dias para ver como ficou a hora do parque."],
    text: `Reunião pelo Google Meet sobre os conflitos na hora do parque. A escola relatou o que observou e a família contou como tem sido em casa. Em um dos dias, ${first(b)} empurrou a colega Helena na fila do escorregador. Ficaram combinadas as mesmas palavras para esperar a vez na escola e em casa.`,
    alerts: [{ type: "Cita outra criança pelo nome", excerpt: "a colega Helena" }],
    alertsResolved: false,
    status: "em_revisao",
  });
  out.meetingDeliveries.push(
    env(3, "reu-2", "part-4", "pedido_consentimento", "whatsapp", "2026-11-27T15:10"),
    env(4, "reu-2", "part-4", "link_reuniao", "whatsapp", "2026-11-27T20:05", { link: link2 }),
  );

  // 3 — assinada, sem gravação (um responsável preferiu não gravar)
  const link3 = "https://teams.microsoft.com/l/meetup-join/demonstracao-reu-3";
  const sign3 = "https://assinatura.exemplo/demonstracao/ata-2";
  out.meetings.push({
    id: "reu-3",
    studentId: c.id,
    conductedBy: "coord-1",
    mode: "teams",
    subject: "Combinados para a lição de casa",
    scheduledAt: "2026-11-18T17:00",
    link: link3,
    status: "assinada",
    willRecord: false,
  });
  out.meetingParticipants.push(
    { id: "part-6", meetingId: "reu-3", role: "responsavel", name: c.guardianName, whatsapp: "(19) 90000-0103", consent: true, consentAt: "2026-11-12T12:20", signStatus: "assinou", signedAt: "2026-11-21T21:14" },
    { id: "part-7", meetingId: "reu-3", role: "responsavel", name: `Sandra ${last(c)}`, email: "sandra@exemplo.com", consent: false, consentAt: "2026-11-12T18:47", signStatus: "assinou", signedAt: "2026-11-22T08:30" },
    { id: "part-8", meetingId: "reu-3", role: "escola", name: "", consent: null, signStatus: "assinou", signedAt: "2026-11-20T10:02" },
  );
  out.meetingRecordings.push({ id: "grav-2", meetingId: "reu-3", kind: "resumo_falado", origin: "app", durationSec: 95, deleteAt: "2027-02-16" });
  out.meetingMinutes.push({
    id: "ata-2",
    meetingId: "reu-3",
    version: 1,
    agenda: ["Combinados para a lição de casa", `Como ${first(c)} tem feito as atividades em sala`, "Rotina da tarde em casa"],
    points: [
      `A coordenação contou que ${first(c)} termina as atividades em sala quando elas são divididas em partes menores.`,
      "A família contou que a lição costuma ficar para depois do jantar, quando o cansaço já é grande.",
    ],
    agreements: [
      "A lição passa a ser feita antes do jantar, em duas partes de 15 minutos.",
      "A professora manda a lição já dividida em partes.",
    ],
    nextSteps: ["A família conta, na ficha de dezembro, como ficou a hora da tarefa."],
    text: "Reunião pelo Microsoft Teams sobre os combinados para a lição de casa. Escola e família contaram o que observam e combinaram um novo horário e a lição dividida em partes.",
    alerts: [],
    alertsResolved: false,
    status: "assinada",
    approvedBy: "dir-1",
    approvedAt: "2026-11-19T11:30",
  });
  out.meetingDeliveries.push(
    env(5, "reu-3", "part-6", "pedido_consentimento", "whatsapp", "2026-11-12T09:00"),
    env(6, "reu-3", "part-7", "pedido_consentimento", "email", "2026-11-12T09:00"),
    env(7, "reu-3", "part-6", "link_reuniao", "whatsapp", "2026-11-12T18:47", { link: link3 }),
    env(8, "reu-3", "part-7", "link_reuniao", "email", "2026-11-12T18:47", { link: link3 }),
    env(9, "reu-3", "part-6", "pedido_assinatura", "whatsapp", "2026-11-19T11:45", { link: `${sign3}/part-6` }),
    env(10, "reu-3", "part-7", "pedido_assinatura", "email", "2026-11-19T11:45", { link: `${sign3}/part-7` }),
    env(11, "reu-3", "part-8", "pedido_assinatura", "email", "2026-11-19T11:45", { link: `${sign3}/part-8` }),
    env(12, "reu-3", "part-6", "ata_assinada", "whatsapp", "2026-11-22T08:30", { link: `${sign3}/assinada` }),
    env(13, "reu-3", "part-7", "ata_assinada", "email", "2026-11-22T08:30", { link: `${sign3}/assinada` }),
  );
  return out;
}

/** Dados salvos antes deste módulo ganham as reuniões fictícias, sem perder o resto. */
export function withMeetingDefaults(db: DB): DB {
  if (!db.meetings) Object.assign(db, buildMeetingSeed(db.students, db.classes));
  db.meetingParticipants ??= [];
  db.meetingRecordings ??= [];
  db.meetingMinutes ??= [];
  db.meetingDeliveries ??= [];
  nameSchoolParticipants(db);
  return db;
}

/** Preenche o nome de quem conduziu nos participantes da escola do seed. */
export function nameSchoolParticipants(db: Pick<DB, "meetings" | "meetingParticipants" | "teachers">) {
  db.meetingParticipants.forEach((p) => {
    if (p.role !== "escola" || p.name) return;
    const m = db.meetings.find((x) => x.id === p.meetingId);
    p.name = db.teachers.find((t) => t.id === m?.conductedBy)?.name ?? "Escola";
  });
}
