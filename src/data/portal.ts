// Portal da Família — regras puras (recebem o DB, quem age e a data).
//
// Princípio: a ficha do aluno é um prontuário. A escola tem anotações internas; a família recebe
// o "laudo": só o que a escola LIBEROU e só dos filhos DELA.
//
// Banco real (migração 0007): o responsável NUNCA lê as tabelas da escola. Ele só chama três funções:
//   - `familia_meus_filhos()`            → familyChildren()
//   - `familia_painel(aluno)`            → familyPanel()
//   - `familia_enviar_recado(aluno, …)`  → familySendNote() e familySendTestimonial()
// Nada aqui devolve o texto interno de um registro, alertas, radar, ocorrências, notas internas,
// restrição judicial, conteúdo da psicóloga, histórico de acessos ou dados de outros alunos.

import { MIN_ATTENDANCE, familyAcademicView, type StudentAcademicView } from "./academico";
import { isCourtRestricted } from "./familia";
import { ageOn, suggestTips, tipLibrary, tipsByIds, validateTipIds, type FamilyTip } from "./dicas";
import { familyDiaryDays, type DiaryDayView } from "./diario";
import { familyTrackEvolution, type FamilyTrackEvolution } from "./evolucao";
import { familyGoalEvolution, familyPeiView, type FamilyGoalRow, type FamilyPeiView } from "./inclusao";
import { addStep } from "./caminho";
import { familyPedagogy, type FamilyPedagogy } from "./pedagogico";
import { DEMO_TODAY, detectGuardianFlags, receiveFamilyAppTestimonial } from "./depoimentos";
import { answerConsent, currentMinutes, formatDayTime, type Actor } from "./meetings";
import { NOTE_TEXT_MAX, familyStatus, sendDailyNote } from "./recados";
import { hasLabelOrDiagnosis } from "./rounds";
import {
  MEETING_MODE_LABEL,
  MONTH_LABEL,
  TESTIMONIAL_KIND_LABEL,
  trackLabel,
  type ArrivalMood,
  type DB,
  type DailyNoteReason,
  type FamilyAccess,
  type Meeting,
  type MeetingMinutes,
  type Person,
  type Record_,
  type Role,
} from "./types";

export interface FamilyActor {
  personId: string;
}

export const RELEASE_MIN = 10;
export const RELEASE_MAX = 600;
export const TESTIMONIAL_MAX = 1000;
export const PORTAL_DAYS = 30;

export const PORTAL_MSG = {
  noAccess: "Esta área é só para responsáveis.",
  notYourChild: "Esta criança não está ligada à sua conta.",
  court: "Procure a secretaria da escola",
  attendance: "A frequência mínima é 75%; fale com a escola se precisar de ajuda",
  infantil: "Educação Infantil: a avaliação é feita pelos registros, sem nota",
  onlyManagers: "Só a coordenação e a direção liberam registros para a família.",
  onlyConfirmed: "Só um registro confirmado pode ser liberado para a família.",
  ownRecord: "Quem escreveu o registro não libera o próprio. Peça a outra pessoa da coordenação ou da direção.",
  otherChild: "Este registro envolve outra criança e não pode ser liberado para a família.",
  restricted: "Este registro é restrito e não pode ser liberado para a família.",
  openAlert: "Este registro tem um alerta do Guardião em aberto. Resolva o alerta antes de liberar.",
  recordNotFound: "Registro não encontrado.",
  textLength: `A versão para a família precisa ter entre ${RELEASE_MIN} e ${RELEASE_MAX} caracteres.`,
  textOtherChild: "A versão para a família não pode citar o nome de outra criança.",
  textLabel: "Escreva o que a criança fez ou disse. Rótulos e diagnósticos não vão para a família.",
  textSensitive: "Este texto traz um assunto delicado. Converse com a família pessoalmente em vez de liberar por aqui.",
  notReleased: "Este registro não está liberado para a família.",
  onlyDirection: "Só a direção altera esta opção.",
  personNotFound: "Responsável não encontrado.",
  notParticipant: "Você não é participante desta reunião.",
  summaryNotFound: "Resumo não encontrado.",
  longTestimonial: `O depoimento pode ter até ${TESTIMONIAL_MAX} caracteres.`,
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

const p2 = (n: number) => String(n).padStart(2, "0");
/** ISO local sem fuso, igual no servidor e no navegador. */
const stamp = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const dayOf = (d: Date) => stamp(d).slice(0, 10);
const parseDay = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};
const addDays = (day: string, n: number) => {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};
/** "09/10/2026" */
export const formatPortalDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** "09/10 às 7h42" */
export const formatPortalMoment = (iso: string) => {
  const [h, m] = [iso.slice(11, 13), iso.slice(14, 16)];
  const time = h ? ` às ${Number(h)}h${m && m !== "00" ? m : ""}` : "";
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}${time}`;
};
const firstName = (name: string) => name.split(" ")[0] ?? name;

function log(db: DB, by: string, role: Role, at: Date, what: string) {
  db.accessLog.unshift({ id: `log-fam-${at.getTime()}-${db.accessLog.length}`, at: stamp(at).replace("T", " "), by, role, what });
}

// ---------- quem é a família e quais filhos ela vê ----------

function guardian(db: Pick<DB, "people">, a: FamilyActor): Person {
  const person = db.people.find((p) => p.id === a.personId);
  if (!person || !person.active || !person.roles.includes("responsavel")) fail(PORTAL_MSG.noAccess);
  return person;
}

const accessRow = (db: Pick<DB, "familyAccess">, personId: string, studentId: string) =>
  (db.familyAccess ?? []).find((x) => x.personId === personId && x.studentId === studentId);

function ensureAccessRow(db: DB, personId: string, studentId: string): FamilyAccess {
  db.familyAccess ??= [];
  let row = accessRow(db, personId, studentId);
  if (!row) {
    row = { personId, studentId };
    db.familyAccess.push(row);
  }
  return row;
}

export interface PortalChild {
  studentId: string;
  name: string;
  firstName: string;
  klassName: string;
  relation: string;
  /** true = não abre o portal desta criança; a tela mostra só `message`, sem dizer o motivo */
  blocked: boolean;
  message?: string;
}

/**
 * Os filhos do responsável logado. O filho com acesso suspenso pela escola some da lista.
 * Banco real: função `familia_meus_filhos()`.
 */
export function familyChildren(db: DB, a: FamilyActor): PortalChild[] {
  const person = guardian(db, a);
  return person.children.flatMap((c): PortalChild[] => {
    const student = db.students.find((s) => s.id === c.studentId);
    if (!student || accessRow(db, person.id, student.id)?.suspended) return [];
    // quem tem restrição judicial registrada para a criança não acessa o portal dela
    const blocked = isCourtRestricted(db, student.id, person.name);
    return [
      {
        studentId: student.id,
        name: student.name,
        firstName: firstName(student.name),
        klassName: db.classes.find((k) => k.id === student.klassId)?.name ?? "",
        relation: c.relation,
        blocked,
        ...(blocked ? { message: PORTAL_MSG.court } : {}),
      },
    ];
  });
}

function ownChild(db: DB, a: FamilyActor, studentId: string) {
  const person = guardian(db, a);
  const child = familyChildren(db, a).find((c) => c.studentId === studentId);
  if (!child) fail(PORTAL_MSG.notYourChild);
  if (child.blocked) fail(PORTAL_MSG.court);
  const student = db.students.find((s) => s.id === studentId)!;
  return { person, child, student };
}

// ---------- o que pode sair de um registro ----------

const SENSITIVE: string[] = ["violencia", "saude", "juizo_outra_familia"];

/** Alerta do Guardião em aberto no texto interno do registro. */
export function recordHasGuardianAlert(db: Pick<DB, "students">, r: Pick<Record_, "studentId" | "text">) {
  return detectGuardianFlags(db, r.studentId, r.text).some((f) => SENSITIVE.includes(f.type));
}

/** Por que este registro não pode ir para a família (sem olhar quem está pedindo); null = pode. */
export function recordBlockReason(db: Pick<DB, "students">, r: Record_): string | null {
  if (r.status !== "confirmado") return PORTAL_MSG.onlyConfirmed;
  if (r.involvesOtherStudentId) return PORTAL_MSG.otherChild;
  if (r.restrictedToDirection || r.isSupportData) return PORTAL_MSG.restricted;
  // alerta marcado no registro: em aberto bloqueia; resolvido por escrito, vale a decisão de quem resolveu
  if (r.guardianAlert ? r.guardianAlert.status === "aberto" : recordHasGuardianAlert(db, r)) return PORTAL_MSG.openAlert;
  return null;
}

/**
 * A família só vê o registro liberado que continua podendo ser liberado: se ele voltar a pendente,
 * ganhar um alerta ou for restrito depois, some do portal mesmo com a versão escrita.
 */
export function isVisibleToFamily(db: Pick<DB, "students">, r: Record_) {
  return !!r.familyRelease && recordBlockReason(db, r) === null;
}

export const canReleaseToFamily = (a: Pick<Actor, "role">) => a.role === "coordenacao" || a.role === "direcao";

/** Motivo de o botão "Liberar para a família" estar indisponível para esta pessoa; null = pode. */
export function releaseBlockReason(db: Pick<DB, "students">, a: Actor, r: Record_): string | null {
  if (!canReleaseToFamily(a)) return PORTAL_MSG.onlyManagers;
  const reason = recordBlockReason(db, r);
  if (reason) return reason;
  if (r.teacherId === a.userId || r.authorId === a.userId) return PORTAL_MSG.ownRecord;
  return null;
}

/** Troca o nome de outras crianças por "um colega". */
export function maskOtherChildren(db: Pick<DB, "students">, studentId: string, text: string) {
  const own = db.students.find((s) => s.id === studentId);
  const ownFirst = own ? firstName(own.name) : "";
  let out = text;
  db.students.forEach((st) => {
    if (st.id === studentId) return;
    out = out.replaceAll(st.name, "um colega");
    const first = firstName(st.name);
    if (first !== ownFirst) out = out.replace(new RegExp(`(?<![\\p{L}])${first}(?![\\p{L}])`, "gu"), "um colega");
  });
  return out;
}

/** Texto que já vem no campo: acolhedor, sem nome de colega. Quem libera sempre pode reescrever. */
export function suggestFamilyVersion(db: Pick<DB, "students">, r: Record_) {
  const own = db.students.find((s) => s.id === r.studentId);
  let text = maskOtherChildren(db, r.studentId, r.text).trim();
  if (own) text = text.replaceAll(own.name, firstName(own.name));
  if (text && !/[.!?…]$/.test(text)) text += ".";
  return `Uma novidade para contar: ${text}`.slice(0, RELEASE_MAX);
}

function validateFamilyVersion(db: Pick<DB, "students">, studentId: string, raw: string) {
  const text = raw.trim();
  if (text.length < RELEASE_MIN || text.length > RELEASE_MAX) fail(PORTAL_MSG.textLength);
  const flags = detectGuardianFlags(db, studentId, text);
  if (flags.some((f) => f.type === "outra_crianca")) fail(PORTAL_MSG.textOtherChild);
  if (hasLabelOrDiagnosis(text)) fail(PORTAL_MSG.textLabel);
  if (flags.some((f) => SENSITIVE.includes(f.type))) fail(PORTAL_MSG.textSensitive);
  return text;
}

function schoolName(db: Pick<DB, "teachers" | "people">, a: Actor) {
  return db.people.find((p) => p.id === a.userId)?.name ?? db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola";
}
const studentName = (db: Pick<DB, "students">, id: string) => db.students.find((s) => s.id === id)?.name ?? "um aluno";

/**
 * "Liberar para a família": grava a versão para a família de um registro confirmado.
 * Banco real: função `liberar_registro(registro, texto)` — INSERT em `registro_liberacoes`.
 */
export function releaseRecord(db: DB, a: Actor, recordId: string, text: string, at: Date, help: { attention?: boolean; tipIds?: string[] } = {}) {
  const r = db.records.find((x) => x.id === recordId);
  if (!r) fail(PORTAL_MSG.recordNotFound);
  const reason = releaseBlockReason(db, a, r);
  if (reason) fail(reason);
  // "É algo para atenção da família": só com a caixa marcada as dicas escolhidas (até 3) saem junto
  const tipIds = help.attention ? validateTipIds(help.tipIds ?? []) : [];
  r.familyRelease = {
    text: validateFamilyVersion(db, r.studentId, text),
    by: schoolName(db, a),
    byId: a.userId,
    at: stamp(at),
    ...(help.attention ? { attention: true, tipIds } : {}),
  };
  addStep(r, { step: "liberado", by: schoolName(db, a), at: stamp(at) });
  log(db, schoolName(db, a), a.role, at, `Liberou para a família um registro de ${studentName(db, r.studentId)}`);
  return r;
}

/** "Recolher": desfaz a liberação. Banco real: DELETE em `registro_liberacoes`. */
export function withdrawRecord(db: DB, a: Actor, recordId: string, at: Date) {
  if (!canReleaseToFamily(a)) fail(PORTAL_MSG.onlyManagers);
  const r = db.records.find((x) => x.id === recordId);
  if (!r) fail(PORTAL_MSG.recordNotFound);
  if (!r.familyRelease) fail(PORTAL_MSG.notReleased);
  addStep(r, { step: "recolhido", by: schoolName(db, a), at: stamp(at) });
  delete r.familyRelease;
  log(db, schoolName(db, a), a.role, at, `Recolheu da família um registro de ${studentName(db, r.studentId)}`);
  return r;
}

// ---------- opção "Mostrar à família o humor da chegada" ----------

export const canChangeMoodOption = (a: Pick<Actor, "role">) => a.role === "direcao";

/** Banco real: UPDATE em `escolas.familia_ve_humor` — a política só aceita a direção. */
export function setShowMoodToFamily(db: DB, a: Actor, on: boolean, at: Date) {
  if (!canChangeMoodOption(a)) fail(PORTAL_MSG.onlyDirection);
  db.school.showArrivalMoodToFamily = on;
  log(db, schoolName(db, a), a.role, at, `${on ? "Ligou" : "Desligou"} a opção "Mostrar à família o humor da chegada"`);
}

// ---------- "Acesso da família" na ficha do aluno ----------

export interface FamilyAccessRow {
  personId: string;
  name: string;
  email: string;
  relation: string;
  suspended: boolean;
  lastAccessAt: string | null;
}

export interface FamilyAccessView {
  rows: FamilyAccessRow[];
  pendingInvites: { id: string; name: string; email: string; expiresAt: string }[];
}

/** Banco real: SELECT em `responsavel_aluno` + `convites_familia` — só coordenação e direção. */
export function familyAccessOf(db: DB, a: Pick<Actor, "role">, studentId: string): FamilyAccessView | null {
  if (!canReleaseToFamily(a)) return null;
  const rows = db.people
    .filter((p) => p.active && p.roles.includes("responsavel"))
    .flatMap((p): FamilyAccessRow[] => {
      const link = p.children.find((c) => c.studentId === studentId);
      if (!link) return [];
      const row = accessRow(db, p.id, studentId);
      return [{ personId: p.id, name: p.name, email: p.email, relation: link.relation, suspended: !!row?.suspended, lastAccessAt: row?.lastAccessAt ?? null }];
    });
  const pendingInvites = db.invites
    .filter((i) => i.status === "pendente" && i.roles.includes("responsavel") && i.children.some((c) => c.studentId === studentId))
    .map((i) => ({ id: i.id, name: i.name, email: i.email, expiresAt: i.expiresAt }));
  return { rows, pendingInvites };
}

/** "Suspender acesso" / "Reativar". Banco real: UPDATE em `responsavel_aluno.acesso_suspenso`. */
export function setFamilyAccessSuspended(db: DB, a: Actor, personId: string, studentId: string, suspended: boolean, at: Date) {
  if (!canReleaseToFamily(a)) fail(PORTAL_MSG.onlyManagers);
  const person = db.people.find((p) => p.id === personId);
  if (!person || !person.children.some((c) => c.studentId === studentId)) fail(PORTAL_MSG.personNotFound);
  const row = ensureAccessRow(db, personId, studentId);
  if (suspended) row.suspended = { by: schoolName(db, a), at: stamp(at) };
  else delete row.suspended;
  log(db, schoolName(db, a), a.role, at, `${suspended ? "Suspendeu" : "Reativou"} o acesso de ${person.name} ao portal de ${studentName(db, studentId)}`);
}

// ---------- o painel da família ----------

export const MOOD_EMOJI: Record<ArrivalMood, { emoji: string; label: string }> = {
  feliz: { emoji: "😊", label: "chegou feliz" },
  triste: { emoji: "😢", label: "chegou triste" },
  neutro: { emoji: "😐", label: "chegou tranquilo" },
  pensativo: { emoji: "🤔", label: "chegou pensativo" },
  falante: { emoji: "🗣️", label: "chegou falante" },
};

export interface PortalMeeting {
  id: string;
  subject: string;
  when: string;
  mode: string;
  /** null = falta a resposta deste responsável sobre a gravação */
  consent: boolean | null;
  /** os botões "Aceito gravar" / "Prefiro sem gravação" só aparecem enquanto a escola espera a resposta */
  canAnswer: boolean;
}

export interface PortalNote {
  id: string;
  sentAt: string;
  forDate: string;
  reasons: DailyNoteReason[];
  text: string | null;
  /** "A professora viu ✓ às 7h42" ou "Recebido pela escola…" */
  status: string;
  seenAt: string | null;
  reply: string | null;
}

export interface PortalTestimonial {
  id: string;
  receivedAt: string;
  kind: string;
  text: string;
  seenAt: string | null;
  reply: { text: string; at: string } | null;
}

export type PortalDocument =
  | { kind: "ata"; id: string; title: string; date: string; status: string; agenda: string[]; points: string[]; agreements: string[]; nextSteps: string[] }
  | { kind: "parecer"; id: string; title: string; date: string; status: string; text: string };

export interface FamilyPanel {
  child: PortalChild & { teacherName: string; stage: string };
  home: {
    headline: string;
    presences: number;
    absences: number;
    news: number;
    nextMeeting: PortalMeeting | null;
    lastNote: PortalNote | null;
  };
  attendance: {
    weeks: { label: string; present: number; total: number }[];
    /** % de presença nas semanas mostradas; null sem chamada */
    rate: number | null;
    warning: string | null;
  };
  /** null quando a escola não ligou a opção. Nunca traz contagem por humor. */
  moods: { date: string; emoji: string; label: string }[] | null;
  /** `tips`: bloco "Como ajudar em casa" que a coordenação escolheu para esta novidade (pode vir vazio) */
  news: { id: string; date: string; track: string; text: string; tips: FamilyTip[] }[];
  /** página "Como ajudar em casa": a biblioteca por área, só com o que serve para a idade da criança */
  tips: { age: number; areas: { area: string; label: string; tips: FamilyTip[] }[] };
  /** "Como foi o dia": os últimos dias do Diário do integral; null quando o diário está desligado */
  diary: DiaryDayView[] | null;
  summaries: { id: string; month: string; monthLabel: string; text: string; readAt: string | null }[];
  academic: StudentAcademicView;
  documents: PortalDocument[];
  notes: PortalNote[];
  testimonials: PortalTestimonial[];
  meetings: PortalMeeting[];
  /** plano de inclusão: só a versão que a coordenação liberou (metas e combinados) */
  inclusionPlan: FamilyPeiView | null;
  /** pareceres com origem e portfólio: só o que foi aprovado e liberado, sem números nem texto interno */
  pedagogy: FamilyPedagogy;
  generatedOn: string;
}

const UPCOMING: Meeting["status"][] = ["agendada", "aguardando_consentimento", "pronta"];
const SHARED_MINUTES: MeetingMinutes["status"][] = ["aprovada", "em_assinatura", "assinada"];
const MINUTES_LABEL: Partial<Record<MeetingMinutes["status"], string>> = {
  aprovada: "Aprovada pela escola",
  em_assinatura: "Aguardando assinaturas",
  assinada: "Assinada",
};

const mondayOf = (day: string) => {
  const d = parseDay(day);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayOf(d);
};

/** Reuniões deste filho em que ESTE responsável é participante. */
function myMeetings(db: DB, person: Person, studentId: string) {
  return db.meetings.flatMap((m) => {
    if (m.studentId !== studentId) return [];
    const me = db.meetingParticipants.find((p) => p.meetingId === m.id && p.role === "responsavel" && p.personId === person.id);
    return me ? [{ meeting: m, me }] : [];
  });
}

/**
 * Tudo o que a família vê de UM filho, já filtrado.
 * Banco real: função `familia_painel(aluno)` (SECURITY DEFINER): confere `responsavel_aluno`,
 * a suspensão e a restrição judicial, e devolve só o que foi liberado.
 */
export function familyPanel(db: DB, a: FamilyActor, studentId: string, at: Date): FamilyPanel {
  const { person, child, student } = ownChild(db, a, studentId);
  const klass = db.classes.find((k) => k.id === student.klassId);
  const today = dayOf(at);
  const since = addDays(today, -PORTAL_DAYS);

  // presença: só a chamada desta criança
  const marks = db.attendance.filter((m) => m.studentId === studentId && m.date <= today).sort((x, y) => x.date.localeCompare(y.date));
  const last30 = marks.filter((m) => m.date > since);
  const firstWeek = mondayOf(addDays(today, -21));
  const byWeek = new Map<string, { present: number; total: number }>();
  marks.filter((m) => m.date >= firstWeek).forEach((m) => {
    const w = mondayOf(m.date);
    const cur = byWeek.get(w) ?? { present: 0, total: 0 };
    cur.total++;
    if (m.present) cur.present++;
    byWeek.set(w, cur);
  });
  const weeks = [...byWeek.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([w, n]) => ({ label: `Semana de ${w.slice(8, 10)}/${w.slice(5, 7)}`, ...n }));
  const total = weeks.reduce((n, w) => n + w.total, 0);
  const present = weeks.reduce((n, w) => n + w.present, 0);
  const rate = total ? Math.round((present / total) * 100) : null;

  // novidades: só a versão para a família, nunca o texto interno
  const news = db.records
    .filter((r) => r.studentId === studentId && isVisibleToFamily(db, r))
    .sort((x, y) => y.date.localeCompare(x.date))
    .map((r) => ({
      id: r.id,
      date: r.date,
      track: trackLabel(r.track),
      text: maskOtherChildren(db, studentId, r.familyRelease!.text),
      tips: r.familyRelease!.attention ? tipsByIds(r.familyRelease!.tipIds) : [],
    }));

  const summaries = db.summaries
    .filter((s) => s.studentId === studentId && s.status === "aprovado")
    .sort((x, y) => y.month.localeCompare(x.month))
    .map((s) => ({ id: s.id, month: s.month, monthLabel: `${MONTH_LABEL[s.month] ?? s.month} de ${s.month.slice(0, 4)}`, text: s.text, readAt: s.readAt ?? null }));

  const mine = myMeetings(db, person, studentId);
  const meetings = mine
    .filter(({ meeting }) => UPCOMING.includes(meeting.status))
    .sort((x, y) => x.meeting.scheduledAt.localeCompare(y.meeting.scheduledAt))
    .map(({ meeting, me }): PortalMeeting => ({
      id: meeting.id,
      subject: meeting.subject,
      when: formatDayTime(meeting.scheduledAt),
      mode: MEETING_MODE_LABEL[meeting.mode],
      consent: me.consent,
      canAnswer: me.consent === null && meeting.status === "aguardando_consentimento",
    }));

  const documents: PortalDocument[] = [];
  mine.forEach(({ meeting }) => {
    const minutes = currentMinutes(db, meeting.id);
    if (!minutes || !SHARED_MINUTES.includes(minutes.status)) return;
    documents.push({
      kind: "ata",
      id: minutes.id,
      title: `Ata da reunião: ${meeting.subject}`,
      date: meeting.scheduledAt.slice(0, 10),
      status: MINUTES_LABEL[minutes.status] ?? "",
      agenda: minutes.agenda,
      points: minutes.points,
      agreements: minutes.agreements,
      nextSteps: minutes.nextSteps,
    });
  });
  const parecer = db.pareceres.find((p) => p.studentId === studentId);
  if (parecer?.signedBy) {
    documents.push({ kind: "parecer", id: `parecer-${studentId}`, title: `Parecer descritivo · ${parecer.period}`, date: parecer.signedAt ?? today, status: `Assinado por ${parecer.signedBy}`, text: parecer.text });
  }
  documents.sort((x, y) => y.date.localeCompare(x.date));

  // recados e depoimentos: só os que ESTA pessoa enviou; nunca notas internas
  const notes = db.dailyNotes
    .filter((n) => n.studentId === studentId && n.authorPersonId === person.id)
    .sort((x, y) => y.sentAt.localeCompare(x.sentAt))
    .map((n): PortalNote => ({
      id: n.id,
      sentAt: n.sentAt,
      forDate: n.forDate,
      reasons: n.reasons,
      text: n.text ?? null,
      status: n.seenBy ? `A escola viu em ${formatPortalMoment(n.seenBy.at)}` : familyStatus(n, db.school, at),
      seenAt: n.seenBy?.at ?? null,
      reply: n.teacherReply?.text ?? null,
    }));
  const testimonials = db.testimonials
    .filter((t) => t.studentId === studentId && t.authorPersonId === person.id)
    .sort((x, y) => y.receivedAt.localeCompare(x.receivedAt))
    .map((t): PortalTestimonial => ({
      id: t.id,
      receivedAt: t.receivedAt,
      kind: TESTIMONIAL_KIND_LABEL[t.kind],
      text: t.text,
      seenAt: t.readBy[0]?.at ?? null,
      reply: t.reply ? { text: t.reply.text, at: t.reply.at } : null,
    }));

  const moods = db.school.showArrivalMoodToFamily
    ? marks.slice(-10).flatMap((m) => (m.present && m.mood ? [{ date: m.date, ...MOOD_EMOJI[m.mood] }] : []))
    : null;

  const presences = last30.filter((m) => m.present).length;
  const absences = last30.length - presences;
  const recentNews = news.filter((n) => n.date > since).length + summaries.filter((s) => `${s.month}-31` > since).length;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const tone = absences <= 2 ? "Mês tranquilo" : "Mês com algumas faltas";

  const academic = familyAcademicView(db, studentId, today);
  const age = ageOn(student.birthDate, today);

  return {
    pedagogy: familyPedagogy(db, studentId),
    child: { ...child, teacherName: db.teachers.find((t) => t.id === klass?.teacherId)?.name ?? "", stage: klass?.stage ?? "" },
    home: {
      headline: `${tone}: ${plural(presences, "presença", "presenças")}, ${plural(absences, "falta", "faltas")}, ${plural(recentNews, "novidade da escola", "novidades da escola")}`,
      presences,
      absences,
      news: recentNews,
      nextMeeting: meetings[0] ?? null,
      lastNote: notes[0] ?? null,
    },
    attendance: { weeks, rate, warning: rate !== null && rate < MIN_ATTENDANCE ? PORTAL_MSG.attendance : null },
    moods,
    news,
    tips: { age, areas: tipLibrary(age) },
    diary: familyDiaryDays(db, studentId, today),
    summaries,
    academic: academic.kind === "infantil" ? { kind: "infantil", message: PORTAL_MSG.infantil } : academic,
    documents,
    notes,
    testimonials,
    meetings,
    inclusionPlan: familyPeiView(db, studentId),
    generatedOn: formatPortalDay(today),
  };
}

// ---------- comparativo por período ----------
//
// A família escolhe um período e compara com um período anterior. Sem escolha, é sempre o mês
// atual comparado com o mês anterior. Só entram números da PRÓPRIA criança que a família já vê no
// portal (chamada, novidades liberadas, recados que ela enviou, reuniões de que participou).
// Nunca há contagem de humor, comparação com outras crianças ou com a turma.

const MONTH_NAMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const monthName = (ym: string) => MONTH_NAMES[Number(ym.slice(5, 7)) - 1] ?? ym;
const addMonths = (ym: string, n: number) => {
  const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
const monthEnd = (ym: string) => dayOf(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0));
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const daysBetween = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);
const isDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && dayOf(parseDay(day)) === day;

/** Maior intervalo que a família pode escolher em "Escolher datas". */
export const COMPARISON_MAX_DAYS = 92;
export const COMPARISON_LAST3 = "ultimos-3-meses";
export const customPeriodId = (from: string, to: string) => `d-${from}_${to}`;

export interface ComparisonPeriod {
  id: string;
  label: string;
  from: string;
  to: string;
}

export interface ComparisonMetric {
  key: "frequencia" | "presencas" | "faltas" | "novidades" | "recados" | "reunioes";
  label: string;
  unit: "%" | "";
  /** null = sem chamada no período */
  current: number | null;
  previous: number | null;
  delta: number | null;
  /** como ler a diferença: mais é bom, menos é bom, ou só informa */
  sense: "mais" | "menos" | "neutro";
}

export interface FamilyComparison {
  /** períodos que a família pode escolher (meses com chamada + últimos 3 meses) */
  periods: { id: string; label: string }[];
  /** períodos anteriores com que dá para comparar; o primeiro é o padrão */
  compareOptions: { id: string; label: string }[];
  period: ComparisonPeriod;
  /** null = não existe período anterior com dados */
  previous: ComparisonPeriod | null;
  custom: boolean;
  headline: string;
  metrics: ComparisonMetric[];
  /** presença lado a lado, por semana (ou por mês em períodos longos) */
  buckets: { label: string; current: { present: number; total: number }; previous: { present: number; total: number } }[];
  warning: string | null;
  /**
   * Indicadores de evolução no mesmo período: as trilhas (mesmo cálculo da ficha do aluno, só dos
   * meses com resumo aprovado) e as metas do plano que a coordenação liberou.
   */
  evolution: FamilyTrackEvolution & { goals: FamilyGoalRow[]; newsByTrack: Record<string, number> };
}

const monthPeriod = (ym: string, currentMonth: string): ComparisonPeriod => ({
  id: `m-${ym}`,
  label: ym === currentMonth ? `Este mês (${monthName(ym).toLowerCase()})` : `${monthName(ym)} de ${ym.slice(0, 4)}`,
  from: `${ym}-01`,
  to: monthEnd(ym),
});

/**
 * Comparativo de UM filho entre dois períodos. Padrão: mês atual × mês anterior.
 * Banco real: função `familia_comparativo(aluno, inicio, fim, inicio_anterior, fim_anterior)`
 * (SECURITY DEFINER, mesmas conferências de `familia_painel`); devolve só os totais abaixo.
 */
export function familyComparison(db: DB, a: FamilyActor, studentId: string, at: Date, choice: { period?: string; compare?: string } = {}): FamilyComparison {
  const { person } = ownChild(db, a, studentId);
  const today = dayOf(at);
  const currentMonth = today.slice(0, 7);
  const marks = db.attendance.filter((m) => m.studentId === studentId && m.date <= today);
  const firstMonth = marks.reduce((min, m) => (m.date.slice(0, 7) < min ? m.date.slice(0, 7) : min), currentMonth);

  const months: string[] = [];
  for (let ym = currentMonth; ym >= firstMonth && months.length < 24; ym = addMonths(ym, -1)) months.push(ym);

  // período escolhido (qualquer valor inválido volta ao mês atual)
  let period = monthPeriod(currentMonth, currentMonth);
  let previous: ComparisonPeriod | null = null;
  let compareOptions: ComparisonPeriod[] = [];
  const asked = choice.period ?? "";
  const custom = /^d-(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(asked);
  if (asked === COMPARISON_LAST3) {
    period = { id: COMPARISON_LAST3, label: "Últimos 3 meses", from: `${addMonths(currentMonth, -2)}-01`, to: monthEnd(currentMonth) };
    const [pf, pt] = [addMonths(currentMonth, -5), addMonths(currentMonth, -3)];
    compareOptions = [{ id: "anterior", label: `3 meses anteriores (${monthName(pf).toLowerCase()} a ${monthName(pt).toLowerCase()})`, from: `${pf}-01`, to: monthEnd(pt) }];
  } else if (custom && isDay(custom[1]!) && isDay(custom[2]!) && custom[1]! <= custom[2]! && custom[2]! <= monthEnd(currentMonth) && daysBetween(custom[1]!, custom[2]!) < COMPARISON_MAX_DAYS) {
    const [from, to] = [custom[1]!, custom[2]!];
    const days = daysBetween(from, to) + 1;
    period = { id: asked, label: `${shortDay(from)} a ${shortDay(to)}`, from, to };
    const [pf, pt] = [addDays(from, -days), addDays(from, -1)];
    compareOptions = [{ id: "anterior", label: `Período anterior (${shortDay(pf)} a ${shortDay(pt)})`, from: pf, to: pt }];
  } else {
    const ym = months.find((m) => `m-${m}` === asked) ?? currentMonth;
    period = monthPeriod(ym, currentMonth);
    // padrão: o mês imediatamente anterior; a família pode escolher outro mês mais antigo
    compareOptions = months.filter((m) => m < ym).map((m) => monthPeriod(m, currentMonth));
  }
  previous = compareOptions.find((o) => o.id === choice.compare) ?? compareOptions[0] ?? null;

  const news = db.records.filter((r) => r.studentId === studentId && isVisibleToFamily(db, r));
  const notes = db.dailyNotes.filter((n) => n.studentId === studentId && n.authorPersonId === person.id);
  const held = myMeetings(db, person, studentId).filter(({ meeting }) => !UPCOMING.includes(meeting.status) && meeting.status !== "cancelada");
  const measure = (p: ComparisonPeriod | null) => {
    if (!p) return null;
    const inside = (day: string) => day.slice(0, 10) >= p.from && day.slice(0, 10) <= p.to;
    const mine = marks.filter((m) => inside(m.date));
    const present = mine.filter((m) => m.present).length;
    return {
      marks: mine,
      frequencia: mine.length ? Math.round((present / mine.length) * 100) : null,
      presencas: mine.length ? present : null,
      faltas: mine.length ? mine.length - present : null,
      novidades: news.filter((r) => inside(r.date)).length,
      recados: notes.filter((n) => inside(n.sentAt)).length,
      reunioes: held.filter(({ meeting }) => inside(meeting.scheduledAt)).length,
    };
  };
  const cur = measure(period)!;
  const prev = measure(previous);

  const METRICS: Pick<ComparisonMetric, "key" | "label" | "unit" | "sense">[] = [
    { key: "frequencia", label: "Frequência", unit: "%", sense: "mais" },
    { key: "presencas", label: "Presenças", unit: "", sense: "neutro" },
    { key: "faltas", label: "Faltas", unit: "", sense: "menos" },
    { key: "novidades", label: "Novidades da escola", unit: "", sense: "neutro" },
    { key: "recados", label: "Recados que você enviou", unit: "", sense: "neutro" },
    { key: "reunioes", label: "Reuniões com a escola", unit: "", sense: "neutro" },
  ];
  const metrics = METRICS.map((m): ComparisonMetric => {
    const [c, p] = [cur[m.key], prev ? prev[m.key] : null];
    return { ...m, current: c, previous: p, delta: c !== null && p !== null ? c - p : null };
  });

  // presença lado a lado: semana 1 com semana 1, ou mês 1 com mês 1 em períodos longos
  const byMonth = daysBetween(period.from, period.to) > 35;
  const bucketOf = (p: ComparisonPeriod, day: string) =>
    byMonth ? (Number(day.slice(0, 4)) - Number(p.from.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(p.from.slice(5, 7)) : Math.floor(daysBetween(p.from, day) / 7);
  const tally = (p: ComparisonPeriod | null, list: typeof marks) => {
    const out = new Map<number, { present: number; total: number }>();
    if (p) list.forEach((m) => {
      const i = bucketOf(p, m.date);
      const n = out.get(i) ?? { present: 0, total: 0 };
      n.total++;
      if (m.present) n.present++;
      out.set(i, n);
    });
    return out;
  };
  const [curB, prevB] = [tally(period, cur.marks), tally(previous, prev?.marks ?? [])];
  const size = Math.max(-1, ...curB.keys(), ...prevB.keys()) + 1;
  const empty = { present: 0, total: 0 };
  const buckets = Array.from({ length: size }, (_, i) => ({
    label: byMonth ? `${i + 1}º mês` : `Semana ${i + 1}`,
    current: curB.get(i) ?? empty,
    previous: prevB.get(i) ?? empty,
  }));

  const say = (p: ComparisonPeriod, rate: number | null) => (rate === null ? `${p.label}: ainda sem chamada registrada` : `${p.label}: ${rate}% de presença`);
  const headline = previous ? `${say(period, cur.frequencia)}. ${say(previous, prev?.frequencia ?? null)}.` : `${say(period, cur.frequencia)}. Ainda não há período anterior para comparar.`;

  return {
    periods: [...months.map((m) => monthPeriod(m, currentMonth)), { id: COMPARISON_LAST3, label: "Últimos 3 meses" }].map(({ id, label }) => ({ id, label })),
    compareOptions: compareOptions.map(({ id, label }) => ({ id, label })),
    period,
    previous,
    custom: !!custom && period.id === asked,
    headline,
    metrics,
    buckets,
    warning: cur.frequencia !== null && cur.frequencia < MIN_ATTENDANCE ? PORTAL_MSG.attendance : null,
    evolution: {
      ...familyTrackEvolution(db, studentId, period, previous, today),
      goals: familyGoalEvolution(db, studentId, period, previous),
      newsByTrack: news
        .filter((r) => r.date >= period.from && r.date <= period.to)
        .reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.track]: (acc[r.track] ?? 0) + 1 }), {}),
    },
  };
}

/** Mensagem do aviso de frequência da aba Notas e faltas, na voz da família. */
export const familyAttendanceWarning = (view: StudentAcademicView) =>
  view.kind === "fundamental" && view.attendance.belowMinimum ? PORTAL_MSG.attendance : null;

/** Toda visualização do portal entra no histórico de acessos. */
export function logFamilyView(db: DB, a: FamilyActor, studentId: string, what: string, at: Date) {
  const { person, student } = ownChild(db, a, studentId);
  ensureAccessRow(db, person.id, studentId).lastAccessAt = stamp(at);
  log(db, person.name, "responsavel", at, `Família visualizou ${what} de ${student.name}`);
}

/** Ao abrir um resumo aprovado, marca a leitura. Banco real: dentro de `familia_painel`/`familia_marcar_lido`. */
export function markSummaryRead(db: DB, a: FamilyActor, summaryId: string, at: Date) {
  const s = db.summaries.find((x) => x.id === summaryId);
  if (!s || s.status !== "aprovado") fail(PORTAL_MSG.summaryNotFound);
  const { person, student } = ownChild(db, a, s.studentId);
  if (s.readAt) return s;
  s.readAt = dayOf(at);
  log(db, person.name, "responsavel", at, `Família visualizou o resumo de ${MONTH_LABEL[s.month] ?? s.month} de ${student.name}`);
  return s;
}

// ---------- o que a família envia ----------

/**
 * Recado do dia pelo portal: mesmas regras do WhatsApp (horário da escola, Guardião, remédio).
 * Banco real: função `familia_enviar_recado(aluno, 'recado', motivos, texto)`.
 */
export function familySendNote(db: DB, a: FamilyActor, studentId: string, input: { reasons: DailyNoteReason[]; text?: string }, at: Date) {
  const { person, child } = ownChild(db, a, studentId);
  if ((input.text ?? "").trim().length > NOTE_TEXT_MAX) fail(`O recado pode ter até ${NOTE_TEXT_MAX} caracteres.`);
  const note = sendDailyNote(db, { studentId, authorName: person.name, relation: child.relation, reasons: input.reasons, ...(input.text ? { text: input.text } : {}), channel: "app_familia" }, at);
  note.authorPersonId = person.id;
  return note;
}

/**
 * Depoimento espontâneo pelo portal: cai em Depoimentos da família, passando pelo Guardião.
 * Banco real: função `familia_enviar_recado(aluno, 'depoimento', texto)`.
 */
export function familySendTestimonial(db: DB, a: FamilyActor, studentId: string, text: string, at: Date) {
  const { person, child } = ownChild(db, a, studentId);
  if (text.trim().length > TESTIMONIAL_MAX) fail(PORTAL_MSG.longTestimonial);
  return receiveFamilyAppTestimonial(db, { studentId, authorName: person.name, authorPersonId: person.id, relation: child.relation, text }, at);
}

/** "Aceito gravar" / "Prefiro sem gravação". Banco real: função `familia_responder_gravacao(reuniao, aceita)`. */
export function familyAnswerConsent(db: DB, a: FamilyActor, meetingId: string, accept: boolean, at: Date) {
  const meeting = db.meetings.find((m) => m.id === meetingId);
  if (!meeting) fail(PORTAL_MSG.notParticipant);
  const { person } = ownChild(db, a, meeting.studentId);
  const me = db.meetingParticipants.find((p) => p.meetingId === meetingId && p.role === "responsavel" && p.personId === person.id);
  if (!me) fail(PORTAL_MSG.notParticipant);
  answerConsent(db, meetingId, me.id, accept, at);
  log(db, person.name, "responsavel", at, `Família respondeu ao pedido de gravação (${accept ? "aceita gravar" : "prefere sem gravação"})`);
}

// ---------- dados fictícios ----------

const PORTAL_EMAILS = ["familia@demo.kuida", "familia2@demo.kuida", "todos@demo.kuida"];

const SEED_NOTES: { daysAgo: number; time: string; reasons: DailyNoteReason[]; text: string; seen?: string; reply?: string }[] = [
  { daysAgo: 2, time: "07:12", reasons: ["dormiu_mal"], text: "Dormiu tarde ontem por causa de uma festa de família. Pode estar com mais sono hoje.", seen: "07:40", reply: "Obrigada por avisar, vou ficar de olho 💛" },
  { daysAgo: 1, time: "07:25", reasons: ["comeu_pouco"], text: "Não quis tomar o café da manhã hoje." },
];

/**
 * Para as três contas de família: registros liberados, um resumo aprovado ainda não lido, recados
 * enviados (um visto e respondido), uma reunião futura aguardando o "sim" e uma ata assinada.
 */
export function seedFamilyPortal(db: DB) {
  db.familyAccess ??= [];
  const coord = db.teachers.find((t) => t.role === "coordenacao");
  const coordName = coord?.name ?? "Coordenação";
  const coordId = coord?.id ?? "coord-1";

  PORTAL_EMAILS.forEach((email, n) => {
    const person = db.people.find((p) => p.email === email);
    if (!person) return;
    person.children.forEach((link, ci) => {
      const student = db.students.find((s) => s.id === link.studentId);
      if (!student) return;
      const first = firstName(student.name);
      const klass = db.classes.find((k) => k.id === student.klassId);
      const teacherName = db.teachers.find((t) => t.id === klass?.teacherId)?.name ?? "Professora";

      db.records
        .filter((r) => r.studentId === student.id && r.teacherId !== coordId && !recordBlockReason(db, r))
        .sort((x, y) => y.date.localeCompare(x.date))
        .slice(0, 3)
        .forEach((r) => {
          r.familyRelease = { text: suggestFamilyVersion(db, r), by: coordName, byId: coordId, at: `${r.date}T16:20` };
        });
      // e algumas de meses anteriores, para o comparativo por período ter histórico
      [1, 2].forEach((back) => {
        const ym = addMonths(DEMO_TODAY.slice(0, 7), -back);
        db.records
          .filter((r) => r.studentId === student.id && r.date.startsWith(ym) && !r.familyRelease && r.status === "confirmado" && r.teacherId !== coordId && !recordBlockReason(db, r))
          .sort((x, y) => x.date.localeCompare(y.date))
          .slice(0, 3 - back + (ci % 2))
          .forEach((r) => {
            r.familyRelease = { text: suggestFamilyVersion(db, r), by: coordName, byId: coordId, at: `${r.date}T16:20` };
          });
      });

      // o resumo aprovado mais recente fica sem leitura, para a família abrir no portal
      const summary = db.summaries.filter((s) => s.studentId === student.id && s.status === "aprovado").sort((x, y) => y.month.localeCompare(x.month))[0];
      if (summary) delete summary.readAt;

      const parecer = db.pareceres.find((p) => p.studentId === student.id);
      if (parecer && !parecer.signedBy) {
        parecer.signedBy = coordName;
        parecer.signedAt = addDays(DEMO_TODAY, -2);
      }
      db.familyAccess.push({ personId: person.id, studentId: student.id, lastAccessAt: `${addDays(DEMO_TODAY, -1)}T19:4${n}` });

      if (ci > 0 || !klass) return;

      SEED_NOTES.forEach((row, i) => {
        const forDate = addDays(DEMO_TODAY, -row.daysAgo);
        db.dailyNotes.push({
          id: `rec-fam-${n + 1}-${i + 1}`,
          studentId: student.id,
          klassId: klass.id,
          authorName: person.name,
          authorPersonId: person.id,
          relation: link.relation,
          sentAt: `${forDate}T${row.time}`,
          forDate,
          reasons: row.reasons,
          text: row.text,
          format: "texto",
          channel: "app_familia",
          guardianFlags: [],
          ...(row.seen ? { seenBy: { by: teacherName, at: `${forDate}T${row.seen}`, role: "professora" as const } } : {}),
          ...(row.seen && row.reply ? { teacherReply: { text: row.reply, at: `${forDate}T${row.seen}` } } : {}),
          routedTo: "professora",
        });
      });

      // reunião futura aguardando o "sim" deste responsável
      const future = `reu-fam-${n + 1}-a`;
      db.meetings.push({ id: future, studentId: student.id, conductedBy: klass.teacherId, mode: "presencial", subject: `Conversa sobre o semestre de ${first}`, scheduledAt: `2026-12-1${n + 4}T17:30`, status: "aguardando_consentimento", willRecord: null });
      db.meetingParticipants.push(
        { id: `part-fam-${n + 1}-a1`, meetingId: future, role: "responsavel", personId: person.id, name: person.name, email: person.email, consent: null, signStatus: "pendente" },
        { id: `part-fam-${n + 1}-a2`, meetingId: future, role: "escola", name: teacherName, consent: null, signStatus: "pendente" },
      );

      // reunião já feita, com a ata assinada
      const past = `reu-fam-${n + 1}-b`;
      db.meetings.push({ id: past, studentId: student.id, conductedBy: klass.teacherId, mode: "presencial", subject: "Rotina da manhã e chegada na escola", scheduledAt: `2026-09-1${n + 5}T17:30`, status: "assinada", willRecord: false });
      db.meetingParticipants.push(
        { id: `part-fam-${n + 1}-b1`, meetingId: past, role: "responsavel", personId: person.id, name: person.name, email: person.email, consent: false, consentAt: `2026-09-1${n + 2}T20:10`, signStatus: "assinou", signedAt: `2026-09-2${n + 1}T21:05` },
        { id: `part-fam-${n + 1}-b2`, meetingId: past, role: "escola", name: teacherName, consent: null, signStatus: "assinou", signedAt: `2026-09-2${n + 1}T08:15` },
      );
      db.meetingMinutes.push({
        id: `ata-fam-${n + 1}`,
        meetingId: past,
        version: 1,
        agenda: ["Como tem sido a chegada na escola", "Rotina da manhã em casa"],
        points: [
          `A professora contou que ${first} tem chegado mais tranquilamente quando entra junto com a turma.`,
          "A família contou que as manhãs ficam mais calmas quando a mochila já está pronta na noite anterior.",
        ],
        agreements: ["A família arruma a mochila na noite anterior.", `A professora recebe ${first} na porta da sala nas primeiras semanas.`],
        nextSteps: ["Escola e família voltam a conversar no fim do semestre."],
        text: "Reunião presencial sobre a rotina da manhã e a chegada na escola. Escola e família contaram o que observam e fizeram combinados simples para as próximas semanas.",
        alerts: [],
        alertsResolved: false,
        status: "assinada",
        approvedBy: coordId,
        approvedAt: `2026-09-1${n + 7}T10:00`,
      });
    });
  });

  // um depoimento enviado pelo portal, já lido e respondido pela coordenação
  const person = db.people.find((p) => p.email === PORTAL_EMAILS[0]);
  const link = person?.children[0];
  if (person && link) {
    const day = addDays(DEMO_TODAY, -4);
    db.testimonials.push({
      id: "dep-fam-1",
      studentId: link.studentId,
      authorName: person.name,
      authorPersonId: person.id,
      relation: link.relation,
      receivedAt: `${day}T20:15`,
      channel: "app_familia",
      format: "texto",
      text: "Queria agradecer o cuidado na hora da chegada. Em casa a conversa sobre a escola tem sido só alegria.",
      kind: "elogio",
      guardianFlags: [],
      status: "respondido",
      reply: { text: "Que bom saber! Vamos contar para a professora. Obrigada pelo carinho.", by: coordName, at: `${addDays(day, 1)}T09:10` },
      readBy: [{ by: coordName, at: `${addDays(day, 1)}T09:05` }],
      internalNotes: [],
      marketingConsent: false,
    });
  }
  return db;
}

/**
 * Exemplo de "Como ajudar em casa": a novidade liberada mais recente de cada filho das contas
 * de família sai marcada para atenção, com as dicas da trilha e da idade.
 */
export function seedFamilyTips(db: DB, today: string = DEMO_TODAY) {
  const kids = new Set(db.people.filter((p) => PORTAL_EMAILS.includes(p.email)).flatMap((p) => p.children.map((c) => c.studentId)));
  kids.forEach((studentId) => {
    const student = db.students.find((s) => s.id === studentId);
    const latest = db.records.filter((r) => r.studentId === studentId && isVisibleToFamily(db, r)).sort((x, y) => y.date.localeCompare(x.date))[0];
    if (!student || !latest?.familyRelease) return;
    const tips = suggestTips(latest.track, ageOn(student.birthDate, today));
    if (tips.length) latest.familyRelease = { ...latest.familyRelease, attention: true, tipIds: tips.map((t) => t.id) };
  });
}

/** Dados salvos antes do portal ganham os exemplos fictícios, sem perder o resto. */
export function withPortalDefaults(db: DB): DB {
  if (!db.familyAccess) seedFamilyPortal(db);
  return db;
}
