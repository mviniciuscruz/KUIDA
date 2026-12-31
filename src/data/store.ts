import {
  acceptSuggestion,
  adjustSuggestion,
  classAgreements,
  discardSuggestion,
  guideQuestions,
  markAgreementDone,
  newSuggestionsCount,
  studentSuggestions,
  suggestionBoard,
  withSuggestionDefaults,
  nextFriday,
  type AdjustedAction,
  type SuggestionTab,
} from "./sugestoes";
import type { SuggestionDiscardReason, DiaryItem, DiaryPeriod } from "./types";
import { classPanel, familiesPanel, panelStudents, studentYearPanel, teacherPanel } from "./paineis";
import {
  addDiaryEntry,
  canConfigureDiary as canConfigureDiaryRule,
  diaryBoard,
  diaryOffInClass,
  enableDiaryForClass,
  diarySettingOf,
  setDiarySetting,
  undoDiaryEntry,
  withDiaryDefaults,
  type DiaryInput,
} from "./diario";
import {
  acceptFollowUp,
  addEvaluation,
  canRegisterEvaluation,
  discardFollowUp,
  followUpBoard,
  newFollowUpsCount,
  studentPsyView,
  withPsyDefaults,
  type EvaluationInput,
} from "./psico";
import { canWriteReport, simulateTranscription, suggestTrack, writeReports, type ReportInput } from "./relatos";
import {
  addCaseNote,
  answerDoubt,
  approveRecord,
  canApproveRecords,
  canFlagRecords,
  classAudioView,
  closeCase,
  exampleClassAudio,
  flagRecord,
  logCaseRead,
  openDoubts,
  openRestrictedCount,
  pendingRecords,
  resolveRecordAlert,
  restrictedCases,
  restrictedNotices,
  sendClassAudio,
  splitClassAudio,
  withClassAudioDefaults,
  type ClassAudioInput,
} from "./audio-turma";
import { ensureWatchList, watchView, withWatchDefaults } from "./deOlhoHoje";
import {
  addPerson, applyImport, canManageRegistry, classRoster, createStudent, endLink, importHistory, moveStudents, revertToSystem, saveStudent, searchContacts,
  simulateImport, studentRegistry, updateClass, updatePerson, withRegistryDefaults,
  type ImportMapping, type KlassInput, type RegistryActor, type StudentInput,
} from "./cadastro";
import { classGuardianRows, sendFamilyBatch, sendTeamBatch, type FamilyBatchRow, type TeamBatchRow } from "./lote";
import {
  activeCode, cancelCode, familyFormerStudents, generateCode, receivedTrajectoryOf, redeemCode, trajectoryFile, trajectoryPreview, withTrajectoryDefaults,
  type TrajectoryChoices,
} from "./trajetoria";
import { myTickets, openTicket, rateTicket, reopenTicket, replyTicket, simulateSupportReply, teamTickets, withSupportDefaults, type SupportActor, type TicketInput } from "./suporte";
import { flushOffline, queueOffline, withOfflineDefaults } from "./offline";
import {
  addHandwritten,
  approvePedagogy,
  buildReport,
  canSeeClassPedagogy,
  classMap,
  createStory,
  imageConsentView,
  keepSentence,
  mapClasses,
  pedagogyQueue,
  recordFields,
  releasePedagogy,
  removeSentence,
  removeStory,
  reportView,
  returnPedagogy,
  setImageConsent,
  setRecordFields,
  staffPortfolio,
  storySources,
  studentReports,
  studentStories,
  submitPedagogy,
  withPedagogyDefaults,
  type StoryInput,
} from "./pedagogico";
import { trackSituation } from "./evolucao";
import { useSyncExternalStore } from "react";
import { buildSeed } from "./seed";
import {
  acceptTrust, addCaseNote as addVooNote, answerTalk, canOpenVooTeam, casesView, closeVooCase, logQueueRead, pousoView, publishAnswer, questionsView, queueView,
  replyMessage, requestTalk, revealAuthor, revoadaView, sendCheckin, sendMessage, sendReport, setCaseFamily, showsHelp, takeCase, talkRequestsFor,
  updateVooSettings, vooSettingsView, votePoll, withVooDefaults, type SendInput, type StaffActor, type VooSettingsPatch,
} from "./voo";
import type { VooMood } from "./types";
import type { FamilyFormSettings, FamilyResponse, FamilyTemplate } from "./family-form";
import { canEditTemplate as canEditTemplateRule, defaultTemplate } from "./family-form";
import {
  allows,
  canEditPermissions,
  permissionAudit,
  recordPeiFamilyAudit,
  restoreDefaultPermissions,
  roleThatAllows,
  setPermission,
  withPermissionDefaults,
  type PermissionActor,
} from "./permissoes";
import { accessNotice, canOpenPath, sortRoles, type GateAccess } from "./pessoas";
import { canReleaseToFamily } from "./portal";
import type { ExperienceField, PermissionAction, PermissionAuditKind, PermissionModule } from "./types";
import {
  canEditQuestions,
  clampPerStudent,
  isQuestionTrack,
  questionsForStudent,
  roundStudents,
  validateQuestionText,
  withRoundDefaults,
} from "./rounds";
import {
  answerConsent,
  approveMinutes,
  editMinutesText,
  generateMinutes,
  recordSignEvent,
  registerRecording,
  requestAdjustment,
  requestConsent,
  resolveAlerts,
  scheduleMeeting as scheduleMeetingRule,
  sendForSignature,
  sendRecordingCopy,
  submitWrittenSummary,
  visibleMeetings,
  withMeetingDefaults,
  type Actor,
  type ScheduleInput,
} from "./meetings";
import {
  academicSettingsView,
  canSeeAcademic as canSeeAcademicRule,
  confirmSpreadsheet,
  linkStudentToCode as linkStudentToCodeRule,
  previewSpreadsheet,
  setAcademicSystem as setAcademicSystemRule,
  studentAcademicView,
  studentsWithoutLink,
  withAcademicDefaults,
} from "./academico";
import { canSeeCommute as canSeeCommuteRule, commuteReport, withCommuteDefaults, type CommuteFilters } from "./commute";
import {
  addTestimonialNote as addTestimonialNoteRule,
  answerMarketingConsent,
  archiveTestimonial as archiveTestimonialRule,
  DEMO_TODAY,
  demoNow,
  logTestimonialsOpened,
  markTestimonialRead as markTestimonialReadRule,
  newTestimonialsCount,
  registerInPersonTestimonial as registerInPersonRule,
  replyToTestimonial as replyToTestimonialRule,
  requestMarketingConsent,
  setTestimonialKind as setTestimonialKindRule,
  takeToCasaTrack,
  testimonialsOf,
  visibleTestimonials,
  withTestimonialDefaults,
  type InPersonInput,
} from "./depoimentos";
import {
  coordinationReminders,
  dailyNotesOf,
  familyStatus,
  logStudentNotesOpened,
  logTodayNotesOpened,
  markNoteSeen as markNoteSeenRule,
  noteDemoNow,
  purgeExpiredNotes,
  replyToNote as replyToNoteRule,
  sendDailyNote as sendDailyNoteRule,
  todaysDailyNotes,
  unseenTodayByStudent,
  withDailyNoteDefaults,
  type DailyNoteInput,
} from "./recados";
import {
  familyAccessOf,
  familyAnswerConsent as familyAnswerConsentRule,
  familyChildren,
  familyComparison,
  familyPanel,
  familySendNote as familySendNoteRule,
  familySendTestimonial as familySendTestimonialRule,
  logFamilyView,
  markSummaryRead,
  releaseBlockReason,
  releaseRecord as releaseRecordRule,
  setFamilyAccessSuspended as setFamilyAccessSuspendedRule,
  setShowMoodToFamily as setShowMoodToFamilyRule,
  withPortalDefaults,
  withdrawRecord as withdrawRecordRule,
  type FamilyActor,
} from "./portal";
import {
  canEditFamilyCircle,
  canOpenFamilyPreview,
  canSeeDatesPlanning,
  canSeeFamilyCircle as canSeeFamilyCircleRule,
  datesPlanning,
  familyCircleOf,
  familyFormDraft,
  logDatesPlanningOpened,
  logFamilyCircleOpened,
  registerCourtRestriction as registerCourtRestrictionRule,
  removeCourtRestriction as removeCourtRestrictionRule,
  resolveFamilySuggestion as resolveFamilySuggestionRule,
  saveFamilyCircleByFamily,
  saveFamilyCircleByOffice,
  suggestFamilyCorrection as suggestFamilyCorrectionRule,
  withFamilyCircleDefaults,
  type CourtRestrictionInput,
  type FamilyCircleInput,
  type OfficeFamilyInput,
} from "./familia";
import {
  acceptInvite as acceptInviteRule,
  authenticate,
  cancelInvite as cancelInviteRule,
  canManagePeople as canManagePeopleRule,
  chooseRole,
  demoAccounts,
  editPersonRoles as editPersonRolesRule,
  invitePerson as invitePersonRule,
  logSignOut,
  peopleRows,
  personById,
  setPersonActive as setPersonActiveRule,
  startSession,
  withPeopleDefaults,
  type PeopleActor,
  type PeopleFilters,
  type PersonInput,
  type RolesInput,
  type Session,
} from "./pessoas";
import {
  addHealthLeave as addHealthLeaveRule,
  addInclusionReview as addInclusionReviewRule,
  addMedicalDocument as addMedicalDocumentRule,
  canManageInclusion as canManageInclusionRule,
  canSeeInclusion as canSeeInclusionRule,
  checkInclusionRecord,
  concludeCaseStudy as concludeCaseStudyRule,
  diagnosisGuard,
  emergencyCardOf,
  emergencyCardsOfClass,
  generateDeviceOpinion as generateDeviceOpinionRule,
  goalsForRecord,
  inclusionBadges,
  inclusionOf,
  inclusionPanel,
  legalChecklist,
  logInclusionOpened,
  logMedicalDocumentOpened,
  notifyGuardians as notifyGuardiansRule,
  openHealthCrisisAlert,
  registerAdministration as registerAdministrationRule,
  releasePeiToFamily as releasePeiToFamilyRule,
  saveCaseStudy as saveCaseStudyRule,
  saveEmergencyPlan as saveEmergencyPlanRule,
  saveFoodCare as saveFoodCareRule,
  saveHealthCondition as saveHealthConditionRule,
  saveMedication as saveMedicationRule,
  savePei as savePeiRule,
  saveSupports as saveSupportsRule,
  setChecklistItem as setChecklistItemRule,
  signDeviceOpinion as signDeviceOpinionRule,
  simulateMedicationAuthorization as simulateMedicationAuthorizationRule,
  startInclusionPlan as startInclusionPlanRule,
  withInclusionDefaults,
  withdrawPeiFromFamily as withdrawPeiFromFamilyRule,
  type CaseStudyInput,
  type EmergencyPlanInput,
  type HealthLeaveInput,
  type MedicalDocumentInput,
  type MedicationInput,
  type PeiInput,
  type SupportsInput,
} from "./inclusao";
import {
  ACADEMIC_SYSTEM_LABEL,
  CYCLE_LABEL,
  MONTHS,
  type AcademicSystem,
  type AudioSubmission,
  type DailyNote,
  type DailyNoteReason,
  type FoodCare,
  type QuestionSettings,
  type QuestionTrack,
  type Alert_,
  type Assessment,
  type Instrument,
  type DB,
  type FamilySummary,
  type Record_,
  type Role,
  type Situation,
  type Student,
  type TestimonialKind,
  type TrackId,
} from "./types";

const STORAGE_KEY = "trilha-demo-v4";
/** Sessão da demonstração: fica no estado local do navegador, nunca em cookie real. */
const SESSION_KEY = "kuida-session-v1";
const DEFAULT_ROLE: Role = "coordenacao";
const DEFAULT_TEACHER = "prof-2";

interface AppState {
  db: DB;
  /** perfil em uso (um dos perfis da pessoa logada) */
  role: Role;
  /** quem está logado quando o perfil em uso é Professora */
  currentTeacherId: string;
  /** quem entrou; ausente ou null = ninguém logado. Banco real: sessão do Supabase Auth. */
  session?: Session | null;
}

/** Deriva perfil e professora a partir da sessão, conferindo se ela ainda vale. */
function withSession(db: DB, session: Session | null): AppState {
  const person = session ? personById(db, session.personId) : undefined;
  if (!session || !person || !person.active) return { db, role: DEFAULT_ROLE, currentTeacherId: DEFAULT_TEACHER, session: null };
  const role = session.role && person.roles.includes(session.role) ? session.role : null;
  return {
    db,
    role: role ?? DEFAULT_ROLE,
    currentTeacherId: role === "professora" ? person.id : DEFAULT_TEACHER,
    session: { personId: person.id, role },
  };
}

function load(): AppState {
  const fresh: AppState = { db: buildSeed(), role: DEFAULT_ROLE, currentTeacherId: DEFAULT_TEACHER, session: null };
  if (typeof window === "undefined") return fresh;
  let db = fresh.db;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as DB;
      if (saved?.students?.length && saved.familyForm) db = withVooDefaults(withTrajectoryDefaults(withRegistryDefaults(withSupportDefaults(withWatchDefaults(withPedagogyDefaults(withOfflineDefaults(withClassAudioDefaults(withPsyDefaults(withDiaryDefaults(withSuggestionDefaults(withPermissionDefaults(withInclusionDefaults(withPortalDefaults(withPeopleDefaults(withAcademicDefaults(withFamilyCircleDefaults(withDailyNoteDefaults(withTestimonialDefaults(withCommuteDefaults(withMeetingDefaults(withRoundDefaults(saved)))))))))))))))))))), DEMO_TODAY), DEMO_TODAY);
    }
    const rawSession = window.localStorage.getItem(SESSION_KEY);
    return withSession(db, rawSession ? (JSON.parse(rawSession) as Session) : null);
  } catch {
    /* ignora e recomeça com dados fictícios */
  }
  return { ...fresh, db };
}

let state: AppState = load();
/** Estado igual ao do servidor, usado na hidratação para evitar divergência. */
const serverState: AppState = { db: buildSeed(), role: DEFAULT_ROLE, currentTeacherId: DEFAULT_TEACHER, session: null };
let hydrated = typeof window !== "undefined";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
    if (state.session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    /* armazenamento cheio: a demonstração segue em memória */
  }
}

export function subscribe(l: () => void) {
  if (!hydrated) {
    state = load();
    hydrated = true;
  }
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getState(): AppState {
  return state;
}

function setDb(mutate: (db: DB) => void) {
  const db = JSON.parse(JSON.stringify(state.db)) as DB;
  mutate(db);
  state = { ...state, db };
  persist();
  emit();
}

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, () => serverState);
}

export function resetDemo() {
  // quem foi convidado depois some com os dados fictícios: a sessão só continua se a conta existir
  state = withSession(buildSeed(), state.session ?? null);
  persist();
  emit();
}

// ---------- login de demonstração e perfil em uso (regras em pessoas.ts) ----------

function applySession(db: DB, session: Session | null) {
  state = withSession(db, session);
  persist();
  emit();
}

const cloneDb = () => JSON.parse(JSON.stringify(state.db)) as DB;

/** Banco real: Supabase Auth. Lança "E-mail ou senha incorretos." sem dizer qual errou. */
export function signIn(email: string, password: string) {
  const person = authenticate(state.db, email, password);
  const session = startSession(person);
  const db = cloneDb();
  if (session.role) chooseRole(db, person.id, session.role, new Date());
  applySession(db, session);
  return session;
}

/** Escolhe ou troca o perfil em uso — só entre os perfis da própria pessoa. */
export function switchRole(role: Role) {
  const session = state.session;
  if (!session) throw new Error("Entre no Kuida primeiro.");
  const db = cloneDb();
  applySession(db, chooseRole(db, session.personId, role, new Date(), session.role));
}

/** Volta para a tela "Entrar como", sem sair da conta. */
export function openRoleChooser() {
  if (state.session) applySession(state.db, { personId: state.session.personId, role: null });
}

export function signOut() {
  const db = cloneDb();
  if (state.session) logSignOut(db, state.session, new Date());
  applySession(db, null);
}

export function currentPerson(s: AppState = state) {
  return s.session ? personById(s.db, s.session.personId) : undefined;
}

export function getDemoAccounts(s: AppState = state) {
  return demoAccounts(s.db);
}

// ---------- Pessoas da escola (regras em pessoas.ts) ----------

function peopleActor(s: AppState = state): PeopleActor {
  return { personId: s.session?.personId ?? currentActor(s).userId, role: roleFor("pessoas", "ver", s) ?? s.role };
}

function peopleAction<T>(run: (db: DB, actor: PeopleActor, at: Date) => T): T {
  const actor = peopleActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, new Date());
  });
  return out;
}

/** A tela Pessoas segue a matriz; quem convida e edita continua nas regras de pessoas.ts. */
export function canManagePeople(s: Access) {
  const role = roleFor("pessoas", "ver", s);
  return !!role && canManagePeopleRule(role);
}

/** Banco real: SELECT em `usuarios`, `usuario_perfis` e `convites`. */
export function getPeopleRows(filters: PeopleFilters = {}, s: AppState = state) {
  return peopleRows(s.db, peopleActor(s), filters);
}

export function invitePerson(input: PersonInput) {
  requireCan("pessoas", "criar");
  return peopleAction((db, actor, at) => invitePersonRule(db, actor, input, at));
}

export function simulateInviteAccepted(inviteId: string) {
  return peopleAction((db, actor, at) => acceptInviteRule(db, actor, inviteId, at));
}

export function cancelInvite(inviteId: string) {
  peopleAction((db, actor, at) => cancelInviteRule(db, actor, inviteId, at));
}

export function editPersonRoles(personId: string, input: RolesInput) {
  requireCan("pessoas", "editar");
  peopleAction((db, actor, at) => editPersonRolesRule(db, actor, personId, input, at));
}

export function setPersonActive(personId: string, active: boolean) {
  requireCan("pessoas", "excluir");
  peopleAction((db, actor, at) => setPersonActiveRule(db, actor, personId, active, at));
}

// ---------- ações ----------

/**
 * Salva os registros confirmados. O Guardião recusa hipótese de diagnóstico; menção de crise de
 * saúde abre um alerta para a coordenação. Devolve os alunos cujo registro abriu esse alerta,
 * para a tela mostrar o cartão de emergência.
 * Banco real: INSERT em `registros`, com o Guardião no n8n e um gatilho que abre o alerta.
 */
export function saveRecords(items: ReportInput[]): { crisisStudentIds: string[] } {
  requireCan("registros", "criar");
  const actor = currentActor(state);
  let out!: { crisisStudentIds: string[] };
  setDb((db) => {
    const res = writeReports(db, actor, items, demoNow());
    res.records.forEach((r) => {
      const name = db.students.find((x) => x.id === r.studentId)?.name ?? "um aluno";
      pushLog(db, `Registrou relato ${r.audio ? "em áudio" : "escrito"} sobre ${name}`);
    });
    out = { crisisStudentIds: res.crisisStudentIds };
  });
  return out;
}

/** Transcrição simulada do áudio de um relato (demonstração). */
export function getSimulatedTranscription(where: { klassId: string; studentId?: string }, s: AppState = state) {
  return simulateTranscription(s.db, where);
}

/** O que o Guardião diria deste texto antes de salvar; null = pode seguir. */
export function guardRecordText(text: string) {
  return diagnosisGuard(text);
}

export function decideSummary(ids: string[], status: FamilySummary["status"], by: string, text?: string) {
  requireCan("aprovacoes", "aprovar");
  setDb((db) => {
    db.summaries.forEach((s) => {
      if (!ids.includes(s.id)) return;
      s.status = status;
      s.decidedBy = by;
      if (text !== undefined) s.text = text;
      if (status === "aprovado") s.sentAt = "2026-10-10";
    });
  });
}

export function updateSummaryText(id: string, text: string) {
  requireCan("aprovacoes", "aprovar");
  setDb((db) => {
    const s = db.summaries.find((x) => x.id === id);
    if (s) s.text = text;
  });
}

export function closeAlert(id: string, note: string, by: string) {
  requireCan("alertas", "editar");
  setDb((db) => {
    const a = db.alerts.find((x) => x.id === id);
    if (a) {
      a.status = "encerrado";
      a.resolution = { note, by, at: "2026-10-10" };
    }
  });
}

export function setRetentionStatus(id: string, status: Alert_["status"] extends never ? never : "atencao" | "acompanhando" | "resolvido") {
  setDb((db) => {
    const r = db.retention.find((x) => x.id === id);
    if (r) r.status = status;
  });
}

export function saveParecer(studentId: string, text: string) {
  setDb((db) => {
    const p = db.pareceres.find((x) => x.studentId === studentId);
    if (p) p.text = text;
  });
}

export function signParecer(studentId: string, by: string) {
  setDb((db) => {
    const p = db.pareceres.find((x) => x.studentId === studentId);
    if (p) {
      p.signedBy = by;
      p.signedAt = "2026-10-10";
    }
  });
}

export function escalateConversation(id: string) {
  setDb((db) => {
    const c = db.conversations.find((x) => x.id === id);
    if (c) c.escalated = true;
  });
}

export function updateSchool(patch: Partial<DB["school"]>) {
  requireCan("configuracoes", "editar");
  setDb((db) => {
    // a opção do humor da chegada só muda por setShowMoodToFamily (só a direção)
    const { showArrivalMoodToFamily: _onlyDirection, ...rest } = patch;
    db.school = { ...db.school, ...rest };
  });
}

export function importStudentsCsv(csv: string): { added: number; errors: string[] } {
  requireCan("configuracoes", "editar");
  const errors: string[] = [];
  let added = 0;
  setDb((db) => {
    const lines = csv.split(/\r?\n/).filter((l) => l.trim());
    let n = db.students.length + 1;
    lines.forEach((line, i) => {
      if (i === 0 && /nome/i.test(line)) return;
      const [name, klassName, guardian] = line.split(/[,;]/).map((s) => s?.trim());
      const klass = db.classes.find((k) => k.name.toLowerCase() === (klassName ?? "").toLowerCase());
      if (!name || !klass) {
        errors.push(`Linha ${i + 1}: turma não encontrada ou nome vazio`);
        return;
      }
      db.students.push({
        id: `al-i${n++}`,
        name,
        klassId: klass.id,
        guardianName: guardian || "Responsável",
        support: false,
        birthDate: "2020-01-01",
        distanceBand: null,
      });
      added++;
    });
  });
  return { added, errors };
}

// ---------- permissões ----------
// A matriz (permissoes.ts) decide menu, telas e botões. As regras de sigilo de cada módulo
// continuam valendo por baixo dela, com o perfil em uso.

/** O mínimo para consultar a matriz; os testes de regra passam só o perfil. */
type Access = Pick<AppState, "role"> & { db?: Pick<Partial<DB>, "permissionOverrides" | "people">; session?: Session | null };

/**
 * Perfis que valem agora: o perfil em uso primeiro e, depois, os outros perfis da pessoa na
 * escola (vale a soma). Com o perfil Responsável em uso, só ele — nenhuma tela da escola abre.
 */
export function activeRoles(s: Access = state): Role[] {
  if (s.role === "responsavel") return ["responsavel"];
  if (s.role === "aluno") return ["aluno"];
  const person = s.session ? s.db?.people?.find((p) => p.id === s.session?.personId && p.active) : undefined;
  const others = person ? sortRoles(person.roles).filter((r) => r !== "responsavel" && r !== s.role) : [];
  return [s.role, ...others];
}

/** A pessoa pode esta ação neste módulo? Banco real: função `pode(modulo, acao)`. */
export function can(module: PermissionModule, action: PermissionAction, s: Access = state): boolean {
  return allows(s.db?.permissionOverrides, activeRoles(s), module, action);
}

/** Com qual dos perfis dela a pessoa age no módulo: o em uso, se ele puder; senão outro dela. */
export function roleFor(module: PermissionModule, action: PermissionAction, s: Access = state): Role | null {
  return roleThatAllows(s.db?.permissionOverrides, activeRoles(s), module, action);
}

/** A tela abre para esta pessoa? Mesma regra do porteiro (gateFor). */
export function canOpen(pathname: string, s: Access = state): boolean {
  return canOpenPath(s.role, pathname, gateAccess(s));
}

export function gateAccess(s: Access = state): GateAccess {
  return { roles: activeRoles(s), ...(s.db?.permissionOverrides ? { overrides: s.db.permissionOverrides } : {}) };
}

/** Botão "Novo relato" / "Gravar relato": a matriz e, por baixo, a regra de quem escreve. */
export const canWriteReports = (s: Access = state) => can("registros", "criar", s) && canWriteReport(s.role);
/** Aprovar, editar ou rejeitar resumos do mês. */
export const canApproveSummaries = (s: Access = state) => can("aprovacoes", "aprovar", s);
/** Registrar a providência e encerrar alertas. */
export const canCloseAlerts = (s: Access = state) => can("alertas", "editar", s);
/** "Liberar para a família": a matriz e, por baixo, a regra do portal (coordenação e direção em uso). */
export const canShareWithFamily = (s: Access = state) => can("registros", "compartilhar", s) && canReleaseToFamily(s);
/** "Liberar a versão do PEI/PAEE para a família": a matriz e, por baixo, a regra da inclusão (coordenação e direção em uso). */
export const canSharePeiWithFamily = (s: Access = state) => can("inclusao", "compartilhar", s) && canManageInclusionRule(s);
/** Alterar dados em Configurações. */
export const canEditSettings = (s: Access = state) => can("configuracoes", "editar", s);
/** Aviso de acesso da tela atual (null = pode abrir). Mesma regra do porteiro. */
export const getAccessNotice = (pathname: string, s: AppState = state) => accessNotice(s.session, pathname, gateAccess(s));

function requireCan(module: PermissionModule, action: PermissionAction) {
  if (!can(module, action, state)) throw new Error("Seu perfil não tem permissão para esta ação. Fale com a direção.");
}

function permissionActor(s: AppState = state): PermissionActor {
  return { roles: activeRoles(s), name: currentUserName(s) };
}

/** Registro de auditoria da tela Permissões; as entradas do PEI só para quem vê a Inclusão. */
export function getPermissionAudit(kind?: PermissionAuditKind, s: AppState = state) {
  return permissionAudit(s.db.permissionLog, { canSeeInclusion: can("inclusao", "ver", s), kind });
}

export function canChangePermissions(s: Access = state) {
  return canEditPermissions({ roles: activeRoles(s) });
}

/** Banco real: `definir_permissao(perfil, modulo, acao, permitido)` — só a direção. */
export function setRolePermission(role: Role, module: PermissionModule, action: PermissionAction, allowed: boolean) {
  const actor = permissionActor(state);
  setDb((db) => {
    const change = setPermission(db, actor, role, module, action, allowed, new Date());
    if (change) pushLog(db, `Permissões: ${change.what}`);
  });
}

/** Banco real: `restaurar_permissoes_padrao()` — só a direção. */
export function restorePermissions() {
  const actor = permissionActor(state);
  setDb((db) => {
    const change = restoreDefaultPermissions(db, actor, new Date());
    pushLog(db, `Permissões: ${change.what}`);
  });
}

export function visibleClasses(s: AppState) {
  // com o perfil Responsável em uso, nenhuma tela da escola abre — nem os dados delas
  if (s.role === "responsavel" || s.role === "aluno") return [];
  if (s.role === "professora") {
    return s.db.classes.filter(
      (k) => k.teacherId === s.currentTeacherId || k.assistantTeacherId === s.currentTeacherId,
    );
  }
  return s.db.classes;
}

export function visibleStudents(s: AppState): Student[] {
  const ids = new Set(visibleClasses(s).map((k) => k.id));
  return s.db.students.filter((st) => ids.has(st.klassId));
}

/** Alertas dos alunos que a pessoa acompanha; os marcados para um só perfil ficam com ele. */
export function visibleAlerts(s: AppState) {
  const ids = new Set(visibleStudents(s).map((x) => x.id));
  // "passou mal" no diário é aviso de saúde para a coordenação; a direção também acompanha
  return s.db.alerts.filter((a) => ids.has(a.studentId) && (!a.onlyFor || a.onlyFor === s.role || (a.rule === "passou_mal" && s.role === "direcao")));
}

/** Dados de apoio/inclusão só para quem atende o aluno. */
export function canSeeSupport(s: AppState, student: Student) {
  if (s.role === "responsavel") return false;
  if (!student.support && !s.db.inclusionPlans.some((p) => p.studentId === student.id)) return false;
  if (s.role === "professora") {
    const k = s.db.classes.find((c) => c.id === student.klassId);
    return !!k && (k.teacherId === s.currentTeacherId || k.assistantTeacherId === s.currentTeacherId);
  }
  return true;
}

/** Só a psicóloga escolar vê o conteúdo sigiloso das avaliações. */
export function canSeeAssessmentDetails(s: Pick<AppState, "role">) {
  return s.role === "psicologa";
}

/** Visão pública: existe avaliação e qual o status. Nada além disso. */
export function assessmentStatusList(s: AppState) {
  const ids = new Set(visibleStudents(s).map((x) => x.id));
  return s.db.assessments
    .filter((a) => ids.has(a.studentId))
    .map((a) => ({ id: a.id, studentId: a.studentId, status: a.status }));
}

/** Recomendações compartilhadas — sem queixa, resultados ou laudo. */
export function sharedRecommendations(s: AppState, studentId: string) {
  if (!visibleStudents(s).some((x) => x.id === studentId)) return [];
  return s.db.assessments
    .filter((a) => a.studentId === studentId && a.recommendations.shared && a.recommendations.text.trim())
    .map((a) => ({ id: a.id, text: a.recommendations.text, by: s.db.psychologist.name }));
}

export function canRequestAssessment(s: Access) {
  return can("avaliacoes", "criar", s);
}

export function canScheduleSession(a: Assessment) {
  return !!a.authorization?.date && !!a.authorization.guardian && !!a.authorization.termFile;
}

function now() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function logAccess(what: string) {
  const by = currentUserName(state);
  const role = state.role;
  setDb((db) => {
    db.accessLog.unshift({ id: `log-${Date.now()}-${db.accessLog.length}`, at: now(), by, role, what });
  });
}

export function requestAssessment(studentId: string, facts: string) {
  const by = currentUserName(state);
  setDb((db) => {
    const id = `av-${db.assessments.length + 1}-${Date.now() % 10000}`;
    db.assessments.push({
      id, studentId, status: "solicitada", complaintSummary: facts.slice(0, 80), complaint: facts,
      referredBy: "Coordenação", requestedBy: by, requestedAt: today(), updatedAt: today(), hypotheses: "",
      battery: [], sessions: [], results: [],
      report: { identificacao: "", demanda: "", procedimento: "", analise: "", conclusao: "", referencias: "" },
      recommendations: { text: "", shared: false },
    });
  });
}

export function createAssessment(a: Omit<Assessment, "id" | "battery" | "sessions" | "results" | "report" | "recommendations" | "requestedAt" | "updatedAt" | "status" | "requestedBy">) {
  const by = currentUserName(state);
  let id = "";
  setDb((db) => {
    id = `av-${db.assessments.length + 1}-${Date.now() % 10000}`;
    db.assessments.push({
      ...a, id, requestedBy: by, requestedAt: today(), updatedAt: today(),
      status: a.authorization ? "em_andamento" : "aguardando_autorizacao",
      battery: [], sessions: [], results: [],
      report: { identificacao: "", demanda: "", procedimento: "", analise: "", conclusao: "", referencias: "" },
      recommendations: { text: "", shared: false },
    });
  });
  return id;
}

/** Atualiza uma avaliação — apenas a psicóloga escolar. */
export function updateAssessment(id: string, mutate: (a: Assessment) => void) {
  if (state.role !== "psicologa") return false;
  setDb((db) => {
    const a = db.assessments.find((x) => x.id === id);
    if (a) {
      mutate(a);
      a.updatedAt = today();
    }
  });
  return true;
}

export function scheduleSession(id: string, date: string): { ok: boolean; error?: string } {
  const a = state.db.assessments.find((x) => x.id === id);
  if (!a) return { ok: false, error: "Avaliação não encontrada" };
  if (!canScheduleSession(a)) return { ok: false, error: "Registre a autorização da família antes de agendar." };
  updateAssessment(id, (x) => {
    x.sessions.push({ id: `ses-${Date.now()}`, date, instrumentIds: [], observations: "", attachments: [], done: false });
    if (x.status === "solicitada" || x.status === "aguardando_autorizacao") x.status = "em_andamento";
  });
  return { ok: true };
}

export function saveInstrument(ins: Instrument) {
  if (state.role !== "psicologa") return;
  setDb((db) => {
    const i = db.instruments.findIndex((x) => x.id === ins.id);
    if (i >= 0) db.instruments[i] = ins;
    else db.instruments.push(ins);
  });
}

function today() {
  return now().slice(0, 10);
}

export function canSeeRetention(s: Access) {
  return can("radar", "ver", s);
}

export function currentUserName(s: AppState) {
  const person = s.session ? personById(s.db, s.session.personId) : undefined;
  if (person) return person.name;
  if (s.role === "direcao") return s.db.teachers.find((t) => t.role === "direcao")!.name;
  if (s.role === "coordenacao") return s.db.teachers.find((t) => t.role === "coordenacao")!.name;
  if (s.role === "psicologa") return s.db.psychologist.name;
  return s.db.teachers.find((t) => t.id === s.currentTeacherId)?.name ?? "Professora";
}

// ---------- consultas derivadas ----------

export function recordsOf(s: AppState, studentId: string) {
  const student = s.db.students.find((x) => x.id === studentId);
  const showSupport = student ? canSeeSupport(s, student) : false;
  return s.db.records
    .filter((r) => r.studentId === studentId && (showSupport || !r.isSupportData))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function monthTracksOf(s: AppState, studentId: string, month: string) {
  return s.db.monthTracks.filter((m) => m.studentId === studentId && m.month === month);
}

export function coverage(s: AppState, klassId: string, month: string) {
  const sts = s.db.students.filter((x) => x.klassId === klassId);
  if (!sts.length) return 0;
  const withRecord = sts.filter((st) =>
    s.db.records.some((r) => r.studentId === st.id && r.date.startsWith(month)),
  ).length;
  return Math.round((withRecord / sts.length) * 100);
}

export function classMonthlySeries(s: AppState) {
  return MONTHS.map((m) => {
    const row: Record<string, string | number> = { month: m };
    visibleClasses(s).forEach((k) => {
      row[k.name] = coverage(s, k.id, m);
    });
    return row;
  });
}

/** Mesma regra que o Portal da Família usa (evolucao.ts), para as duas visões baterem. */
export function studentSituation(s: AppState, studentId: string, track: TrackId, month: string): Situation | null {
  return trackSituation(s.db, studentId, track, month);
}

export function overview(s: AppState, month = "2026-10") {
  const students = visibleStudents(s);
  const ids = new Set(students.map((x) => x.id));
  const followed = students.filter((st) =>
    s.db.records.some((r) => r.studentId === st.id && r.date.startsWith(month)),
  ).length;
  const openAlerts = visibleAlerts(s).filter((a) => a.status === "aberto");
  const pending = s.db.summaries.filter((x) => x.status === "aguardando" && ids.has(x.studentId));
  const familiesAttention = canSeeRetention(s)
    ? s.db.retention.filter((r) => r.status !== "resolvido" && ids.has(r.studentId)).length
    : null;
  const classes = visibleClasses(s);
  const avgCoverage = classes.length
    ? Math.round(classes.reduce((acc, k) => acc + coverage(s, k.id, month), 0) / classes.length)
    : 0;
  return {
    followed,
    total: students.length,
    avgCoverage,
    openAlerts: openAlerts.length,
    pending: pending.length,
    familiesAttention,
  };
}

/** Texto do resumo para a família: remove o nome de outros alunos. */
export function sanitizeForFamily(s: AppState, text: string, exceptStudentId: string) {
  let out = text;
  s.db.students.forEach((st) => {
    if (st.id === exceptStudentId) return;
    const first = st.name.split(" ")[0];
    out = out.replaceAll(st.name, "um colega").replaceAll(new RegExp(`\\b${first}\\b`, "g"), "um colega");
  });
  return out;
}

/** Identifica alunos citados no texto do relato (simulação da transcrição de áudio). */
export function detectStudents(s: AppState, klassId: string, text: string) {
  const sts = s.db.students.filter((x) => x.klassId === klassId);
  const lower = text.toLowerCase();
  return sts.filter((st) => {
    const first = st.name.split(" ")[0].toLowerCase();
    return lower.includes(first);
  });
}

export { suggestTrack };

/** Divide um relato em frases, uma por aluno citado. */
export function splitReport(s: AppState, klassId: string, text: string) {
  const sentences = text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const detected = detectStudents(s, klassId, text);
  const out: { student: Student; text: string; track: TrackId }[] = [];
  detected.forEach((st) => {
    const first = st.name.split(" ")[0].toLowerCase();
    const mine = sentences.filter((sen) => sen.toLowerCase().includes(first));
    const body = (mine.length ? mine : sentences).join(" ");
    out.push({ student: st, text: body, track: suggestTrack(body) });
  });
  return out;
}

// ---------- Ficha da família ----------


export function updateFamilyTemplate(mutate: (t: FamilyTemplate) => void) {
  if (!canEditFamilyTemplate(state)) return false;
  setDb((db) => {
    mutate(db.familyForm.template);
    db.familyForm.template.questions.forEach((q) => {
      if (q.special === "evento") q.required = false;
    });
  });
  return true;
}

export function restoreFamilyTemplate() {
  if (!canEditFamilyTemplate(state)) return false;
  setDb((db) => {
    db.familyForm.template = defaultTemplate();
  });
  return true;
}

/** Modelo e envio da ficha: a matriz e a regra da ficha (coordenação e direção). */
export function canEditFamilyTemplate(s: Access = state) {
  return can("ficha_familia", "editar", s) && canEditTemplateRule(s);
}

export function updateFamilySettings(patch: Partial<FamilyFormSettings>) {
  if (!canEditFamilyTemplate(state)) return false;
  setDb((db) => {
    db.familyForm.settings = { ...db.familyForm.settings, ...patch };
  });
  return true;
}

/** Simula o envio da ficha pelo responsável (pré-visualização). Substitui a do mesmo mês. */
export function submitFamilyResponse(resp: Omit<FamilyResponse, "id" | "submittedAt" | "questions" | "blocks">) {
  setDb((db) => {
    const t = db.familyForm.template;
    db.familyForm.responses = db.familyForm.responses.filter(
      (r) => !(r.studentId === resp.studentId && r.month === resp.month),
    );
    db.familyForm.responses.push({
      ...resp,
      id: `ff-${resp.studentId}-${resp.month}-${Date.now() % 100000}`,
      submittedAt: today(),
      questions: JSON.parse(JSON.stringify(t.questions.filter((q) => q.enabled))),
      blocks: JSON.parse(JSON.stringify(t.blocks)),
    });
  });
}

// ---------- Perguntas de recorrência e Rodada de áudios ----------

function pushLog(db: DB, what: string) {
  db.accessLog.unshift({
    id: `log-${Date.now()}-${db.accessLog.length}`,
    at: now(),
    by: currentUserName(state),
    role: state.role,
    what,
  });
}

function reorder(db: DB) {
  db.schoolQuestions.sort((a, b) => a.order - b.order).forEach((q, i) => (q.order = i + 1));
}

type QuestionResult = { ok: true } | { ok: false; error: string };
const NO_PERMISSION: QuestionResult = { ok: false, error: "Só Direção e Coordenação alteram as perguntas." };

/** Banco real: UPDATE em `escolas` (ciclo, perguntas_por_aluno). */
export function updateQuestionSettings(patch: Partial<QuestionSettings>): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  setDb((db) => {
    if (patch.cycle && patch.cycle !== db.questionSettings.cycle) {
      db.questionSettings.cycle = patch.cycle;
      pushLog(db, `Alterou o ciclo de recorrência para ${CYCLE_LABEL[patch.cycle]}`);
    }
    if (patch.perStudent !== undefined) {
      const n = clampPerStudent(patch.perStudent);
      if (n !== db.questionSettings.perStudent) {
        db.questionSettings.perStudent = n;
        pushLog(db, `Alterou as perguntas por aluno para ${n}`);
      }
    }
  });
  return { ok: true };
}

/** Banco real: INSERT em `perguntas_escola` (sugestao_id aponta para `perguntas_sugeridas`). */
export function addSchoolQuestion(text: string, track: QuestionTrack, suggestionId?: string): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  if (!isQuestionTrack(track)) return { ok: false, error: "Escolha uma trilha respondida pela professora." };
  const error = validateQuestionText(text);
  if (error) return { ok: false, error };
  if (suggestionId && state.db.schoolQuestions.some((q) => q.suggestionId === suggestionId)) {
    return { ok: false, error: "Esta sugestão já foi adicionada." };
  }
  setDb((db) => {
    const order = db.schoolQuestions.reduce((m, q) => Math.max(m, q.order), 0) + 1;
    db.schoolQuestions.push({
      id: `perg-${Date.now()}-${order}`,
      text: text.trim(),
      track,
      active: true,
      order,
      ...(suggestionId ? { suggestionId } : {}),
    });
    pushLog(db, `Adicionou a pergunta de recorrência: “${text.trim()}”`);
  });
  return { ok: true };
}

/** Banco real: UPDATE em `perguntas_escola`. */
export function editSchoolQuestion(id: string, text: string, track: QuestionTrack): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  if (!isQuestionTrack(track)) return { ok: false, error: "Escolha uma trilha respondida pela professora." };
  const error = validateQuestionText(text);
  if (error) return { ok: false, error };
  setDb((db) => {
    const q = db.schoolQuestions.find((x) => x.id === id);
    if (!q) return;
    if (q.text !== text.trim()) delete q.suggestionId;
    q.text = text.trim();
    q.track = track;
    pushLog(db, `Editou a pergunta de recorrência: “${q.text}”`);
  });
  return { ok: true };
}

export function toggleSchoolQuestion(id: string, active: boolean): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  setDb((db) => {
    const q = db.schoolQuestions.find((x) => x.id === id);
    if (!q) return;
    q.active = active;
    pushLog(db, `${active ? "Ativou" : "Desativou"} a pergunta de recorrência: “${q.text}”`);
  });
  return { ok: true };
}

export function moveSchoolQuestion(id: string, dir: -1 | 1): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  setDb((db) => {
    reorder(db);
    const i = db.schoolQuestions.findIndex((x) => x.id === id);
    const a = db.schoolQuestions[i];
    const b = db.schoolQuestions[i + dir];
    if (!a || !b) return;
    [a.order, b.order] = [b.order, a.order];
    reorder(db);
    pushLog(db, `Reordenou a pergunta de recorrência: “${a.text}”`);
  });
  return { ok: true };
}

/** Banco real: DELETE em `perguntas_escola`. */
export function removeSchoolQuestion(id: string): QuestionResult {
  if (!canEditQuestions(state)) return NO_PERMISSION;
  setDb((db) => {
    const q = db.schoolQuestions.find((x) => x.id === id);
    if (!q) return;
    db.schoolQuestions = db.schoolQuestions.filter((x) => x.id !== id);
    reorder(db);
    pushLog(db, `Excluiu a pergunta de recorrência: “${q.text}”`);
  });
  return { ok: true };
}

/**
 * Alunos da rodada: pendentes e já comentados pela professora no ciclo atual.
 * Banco real: função `alunos_da_rodada(turma)` — a professora vem da sessão.
 */
export function getRoundStudents(klassId: string, teacherId: string, s: AppState = state, at: Date = new Date()) {
  return roundStudents(s.db, klassId, teacherId, at);
}

/**
 * Perguntas da vez para um aluno (rodízio).
 * Banco real: função `perguntas_da_vez(aluno)`, lendo `perguntas_escola` e `mensagens`.
 */
export function getQuestionsForStudent(studentId: string, s: AppState = state) {
  return questionsForStudent(s.db, studentId);
}

/**
 * Envio da rodada pela professora logada. O áudio não é guardado: só os dados do envio.
 * Banco real: INSERT em `mensagens` com canal "app".
 */
export function submitRound(
  input: Pick<AudioSubmission, "studentId" | "klassId" | "kind"> & { durationSec?: number; text?: string; inclusionGoalId?: string },
): AudioSubmission | null {
  if (state.role !== "professora") return null;
  // Guardião: hipótese de diagnóstico não entra no relato
  const blocked = input.text ? diagnosisGuard(input.text) : null;
  if (blocked) throw new Error(blocked);
  if (input.inclusionGoalId) checkInclusionRecord(state.db, currentActor(state), input.studentId, input.inclusionGoalId);
  const teacherId = state.currentTeacherId;
  const klass = state.db.classes.find((k) => k.id === input.klassId);
  const student = state.db.students.find((x) => x.id === input.studentId && x.klassId === input.klassId);
  if (!klass || !student) return null;
  if (klass.teacherId !== teacherId && klass.assistantTeacherId !== teacherId) return null;
  const sub: AudioSubmission = {
    id: `env-${Date.now()}-${state.db.audioSubmissions.length + 1}`,
    studentId: student.id,
    klassId: klass.id,
    teacherId,
    at: new Date().toISOString(),
    kind: input.kind,
    ...(input.durationSec !== undefined ? { durationSec: Math.round(input.durationSec) } : {}),
    ...(input.text ? { text: input.text.trim() } : {}),
    status: "recebida",
    ...(input.inclusionGoalId ? { inclusionGoalId: input.inclusionGoalId } : {}),
  };
  setDb((db) => {
    // sem internet (simulado): o envio fica guardado no "aparelho" e sai quando a conexão voltar
    if (db.offline.on) queueOffline(db, { id: sub.id, kind: "rodada", label: `Rodada: ${student.name}`, queuedAt: sub.at, payload: sub });
    else deliverRound(db, sub);
  });
  return sub;
}

function deliverRound(db: DB, sub: AudioSubmission) {
  if (db.audioSubmissions.some((x) => x.id === sub.id)) return;
  const name = db.students.find((x) => x.id === sub.studentId)?.name ?? "um aluno";
  db.audioSubmissions.push(sub);
  if (sub.text) openHealthCrisisAlert(db, sub.studentId, sub.text, demoNow());
  pushLog(db, `Enviou ${sub.kind === "audio" ? "áudio" : "relato escrito"} da rodada sobre ${name}`);
}

// ---------- "Simular sem internet" (regras em offline.ts) ----------

export const getOffline = (s: AppState = state) => s.db.offline;

/** Liga ou desliga a simulação. Ao desligar, a conexão "volta" e o que estava guardado é enviado uma vez só. */
export function setOfflineMode(on: boolean): number {
  let sent = 0;
  setDb((db) => {
    db.offline.on = on;
    if (on) return;
    sent = flushOffline(db, (item) => {
      if (item.kind === "rodada") deliverRound(db, item.payload as AudioSubmission);
      else {
        const p = item.payload as { actor: Actor; input: ClassAudioInput };
        sendClassAudio(db, p.actor, p.input, demoNow());
      }
    });
  });
  return sent;
}

// ---------- Reuniões com a família ----------
// As regras ficam em src/data/meetings.ts (funções puras, iguais às do banco real).
// Aqui só entram quem está logado, a data de agora e o histórico de acesso.
// Toda função lança um erro em português quando a regra não deixa.

/** Quem está logado na simulação. Banco real: a sessão (auth.uid() e o papel). */
export function currentActor(s: AppState = state): Actor {
  // logado: a mesma pessoa age com o perfil em uso (ex.: a professora que também é da direção)
  if (s.session && s.role !== "psicologa") return { role: s.role, userId: s.session.personId };
  const userId =
    s.role === "professora"
      ? s.currentTeacherId
      : s.role === "psicologa"
        ? s.db.psychologist.id
        : (s.db.teachers.find((t) => t.role === s.role)?.id ?? "");
  return { role: s.role, userId };
}

function meetingAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, new Date());
  });
  return out;
}

function meetingLabel(db: DB, meetingId: string) {
  const m = db.meetings.find((x) => x.id === meetingId);
  const student = db.students.find((x) => x.id === m?.studentId);
  return `a reunião com a família de ${student?.name ?? "um aluno"}`;
}

/** Banco real: SELECT em `reunioes` — a política de acesso (RLS) já filtra quem vê. */
export function getVisibleMeetings(s: AppState = state) {
  return visibleMeetings(s.db, currentActor(s));
}

/** Devolve undefined quando a reunião não existe ou quem está logado não pode vê-la. */
export function getMeeting(id: string, s: AppState = state) {
  return getVisibleMeetings(s).find((m) => m.id === id);
}

/**
 * Agenda em nome de quem está logado e já pede o consentimento aos responsáveis.
 * Banco real: `agendar_reuniao(...)` + `pedir_consentimento(reuniao)`; INSERT em `reuniao_envios`.
 */
export function scheduleMeeting(input: ScheduleInput): string {
  return meetingAction((db, actor, at) => {
    const m = scheduleMeetingRule(db, actor, input);
    requestConsent(db, actor, m.id, at);
    pushLog(db, `Agendou ${meetingLabel(db, m.id)} e pediu o consentimento para gravar`);
    return m.id;
  });
}

/** Demonstração: faz o papel do responsável. Banco real: `responder_consentimento(participante, aceita)`. */
export function simulateConsent(meetingId: string, participantId: string, accept: boolean) {
  meetingAction((db, _actor, at) => {
    answerConsent(db, meetingId, participantId, accept, at);
    pushLog(db, `Simulou a resposta de um responsável (${accept ? "aceitou" : "não aceitou"} gravar) para ${meetingLabel(db, meetingId)}`);
  });
}

/**
 * Gravação enviada pelo app; em seguida a ata v1 é criada (simulação da IA).
 * Banco real: INSERT em `reuniao_gravacoes`; o n8n cria a linha em `reuniao_atas`.
 */
export function sendMeetingRecording(meetingId: string, input: { kind: "reuniao" | "resumo_falado"; durationSec: number }) {
  meetingAction((db, actor, at) => {
    registerRecording(db, actor, meetingId, input, at);
    generateMinutes(db, meetingId);
    pushLog(db, `Enviou ${input.kind === "reuniao" ? "a gravação" : "o resumo falado"} de ${meetingLabel(db, meetingId)}`);
  });
}

/** Resumo escrito, quando não há microfone. Não cria gravação. */
export function sendMeetingWrittenSummary(meetingId: string, text: string) {
  meetingAction((db, actor) => {
    submitWrittenSummary(db, actor, meetingId, text);
    generateMinutes(db, meetingId, text);
    pushLog(db, `Enviou o resumo escrito de ${meetingLabel(db, meetingId)}`);
  });
}

/** Demonstração: a plataforma (Teams ou Meet) avisa que a reunião gravada terminou. */
export function simulateOnlineEnd(meetingId: string) {
  meetingAction((db, actor, at) => {
    registerRecording(db, actor, meetingId, { kind: "reuniao", durationSec: 1500 }, at);
    generateMinutes(db, meetingId);
    pushLog(db, `Simulou o fim de ${meetingLabel(db, meetingId)}`);
  });
}

/** Banco real: `enviar_copia_gravacao(participante)`; INSERT em `reuniao_envios`. */
export function sendMeetingRecordingCopy(meetingId: string, participantId: string) {
  meetingAction((db, actor, at) => {
    sendRecordingCopy(db, actor, meetingId, participantId, at);
    pushLog(db, `Enviou a cópia da gravação de ${meetingLabel(db, meetingId)} a um responsável`);
  });
}

/** Banco real: UPDATE em `reuniao_atas` (só em revisão). */
export function editMeetingMinutes(meetingId: string, text: string) {
  meetingAction((db, actor) => {
    editMinutesText(db, actor, meetingId, text);
    pushLog(db, `Editou o texto da ata de ${meetingLabel(db, meetingId)}`);
  });
}

/** Banco real: `resolver_alertas_ata(ata, nota)`. */
export function resolveMeetingAlerts(meetingId: string, note: string) {
  meetingAction((db, actor) => {
    resolveAlerts(db, actor, meetingId, note);
    pushLog(db, `Resolveu os alertas da ata de ${meetingLabel(db, meetingId)}`);
  });
}

/** Banco real: `pedir_ajuste_ata(ata)` — cria a versão seguinte. */
export function requestMeetingAdjustment(meetingId: string) {
  meetingAction((db, actor) => {
    const next = requestAdjustment(db, actor, meetingId);
    pushLog(db, `Pediu ajuste na ata de ${meetingLabel(db, meetingId)} (versão ${next.version})`);
  });
}

/** Banco real: `aprovar_ata(ata)`. */
export function approveMeetingMinutes(meetingId: string) {
  meetingAction((db, actor, at) => {
    approveMinutes(db, actor, meetingId, at);
    pushLog(db, `Aprovou a ata de ${meetingLabel(db, meetingId)}`);
  });
}

/**
 * Demonstração: só muda a situação e gera links fictícios.
 * Banco real: o n8n chama a plataforma de assinatura (ver src/integrations/assinatura.ts).
 */
export function sendMeetingForSignature(meetingId: string) {
  meetingAction((db, actor, at) => {
    sendForSignature(db, actor, meetingId, at);
    pushLog(db, `Enviou para assinatura a ata de ${meetingLabel(db, meetingId)}`);
  });
}

/** Demonstração: faz o papel do aviso da plataforma de assinatura. */
export function simulateSignature(meetingId: string, participantId: string, event: "visualizou" | "assinou" | "recusou") {
  meetingAction((db, _actor, at) => {
    recordSignEvent(db, meetingId, participantId, event, at);
    pushLog(db, `Simulou a assinatura (${event}) na ata de ${meetingLabel(db, meetingId)}`);
  });
}

// ---------- Deslocamento até a escola ----------
// As regras ficam em commute.ts; aqui só entra o perfil de quem está logado.

/** Só a direção vê o painel de deslocamento. */
export function canSeeCommute(s: Access = state) {
  return can("deslocamento", "ver", s);
}

/**
 * Banco real: função `painel_deslocamento(periodo, turma)`, que lê `alunos.faixa_distancia`
 * e `chamada_marcacoes`, devolve só números agrupados e recusa quem não é da direção.
 */
export function getCommuteReport(filters: CommuteFilters, s: AppState = state) {
  return commuteReport(s.db, { role: roleFor("deslocamento", "ver", s) ?? s.role }, filters);
}

// ---------- Depoimentos da família ----------
// As regras ficam em src/data/depoimentos.ts (funções puras, iguais às do banco real).
// Aqui só entram quem está logado e o "agora" da demonstração. Toda função lança um erro
// em português quando a regra não deixa.

function testimonialAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

/** Banco real: SELECT em `depoimentos_familia` — a política de acesso (RLS) filtra e mascara. */
export function getTestimonials(studentId: string, s: AppState = state) {
  return testimonialsOf(s.db, currentActor(s), studentId);
}

/** Depoimentos novos que quem está logado pode ver (de um aluno ou da escola toda). */
export function getNewTestimonialsCount(s: AppState = state, studentId?: string) {
  return newTestimonialsCount(s.db, currentActor(s), studentId);
}

/** Alunos com depoimento novo, para o atalho da Visão geral. */
export function getStudentsWithNewTestimonials(s: AppState = state) {
  const byStudent = new Map<string, number>();
  visibleTestimonials(s.db, currentActor(s))
    .filter((t) => t.status === "novo")
    .forEach((t) => byStudent.set(t.studentId, (byStudent.get(t.studentId) ?? 0) + 1));
  return [...byStudent.entries()].map(([studentId, count]) => {
    const student = s.db.students.find((x) => x.id === studentId);
    return {
      studentId,
      count,
      name: student?.name ?? "Aluno",
      klassName: s.db.classes.find((k) => k.id === student?.klassId)?.name ?? "",
    };
  });
}

/** Toda leitura entra no histórico de acesso. Banco real: INSERT em `historico_acesso`. */
export function logTestimonialsRead(studentId: string) {
  testimonialAction((db, actor, at) => logTestimonialsOpened(db, actor, studentId, at));
}

/** Banco real: `marcar_depoimento_lido(depoimento)`. */
export function markTestimonialRead(id: string) {
  testimonialAction((db, actor, at) => markTestimonialReadRule(db, actor, id, at));
}

/** Banco real: `responder_depoimento(depoimento, texto)`; o n8n envia pelo WhatsApp da escola. */
export function replyToTestimonial(id: string, text: string) {
  testimonialAction((db, actor, at) => replyToTestimonialRule(db, actor, id, text, at));
}

/** Banco real: INSERT em `depoimento_notas`. */
export function addTestimonialNote(id: string, text: string) {
  testimonialAction((db, actor, at) => addTestimonialNoteRule(db, actor, id, text, at));
}

/** Banco real: `arquivar_depoimento(depoimento)` — nada é apagado. */
export function archiveTestimonial(id: string) {
  testimonialAction((db, actor, at) => archiveTestimonialRule(db, actor, id, at));
}

/** Banco real: UPDATE em `depoimentos_familia.tipo`. */
export function setTestimonialKind(id: string, kind: TestimonialKind) {
  testimonialAction((db, actor, at) => setTestimonialKindRule(db, actor, id, kind, at));
}

/** Banco real: `pedir_autorizacao_divulgacao(depoimento)` — só registra o pedido. */
export function requestTestimonialMarketing(id: string) {
  testimonialAction((db, actor, at) => requestMarketingConsent(db, actor, id, at));
}

/** Demonstração: faz o papel da família respondendo ao pedido de divulgação. */
export function simulateMarketingAnswer(id: string, accept: boolean) {
  testimonialAction((db, _actor, at) => {
    answerMarketingConsent(db, id, accept, at);
    pushLog(db, `Simulou a resposta da família (${accept ? "autorizou" : "não autorizou"}) ao pedido de divulgação de um elogio`);
  });
}

/** Banco real: `levar_depoimento_para_casa(depoimento)` — INSERT em `registros` com o vínculo. */
export function takeTestimonialToCasa(id: string) {
  return testimonialAction((db, actor, at) => takeToCasaTrack(db, actor, id, at));
}

/** Banco real: INSERT em `depoimentos_familia` com canal "presencial". */
export function registerInPersonTestimonial(input: InPersonInput) {
  return testimonialAction((db, actor, at) => registerInPersonRule(db, actor, input, at));
}

// ---------- Recado do dia ----------
// As regras ficam em src/data/recados.ts (funções puras, iguais às do banco real).
// Aqui só entram quem está logado e o "agora" da demonstração (o dia do histórico fictício, às 8h30).

function noteAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  let out!: T;
  setDb((db) => {
    const at = noteDemoNow();
    purgeExpiredNotes(db, at);
    out = run(db, actor, at);
  });
  return out;
}

/** Recados de hoje para quem está logado. Banco real: SELECT em `recados_do_dia` (RLS). */
export function getTodaysDailyNotes(s: AppState = state) {
  return todaysDailyNotes(s.db, currentActor(s), noteDemoNow());
}

/** Histórico dos últimos 30 dias na ficha do aluno. */
export function getDailyNotesOf(studentId: string, s: AppState = state) {
  return dailyNotesOf(s.db, currentActor(s), studentId, noteDemoNow());
}

/** Recados de hoje ainda sem "Ciente", por aluno — o envelope ao lado do nome. */
export function getUnseenNotesByStudent(s: AppState = state) {
  return unseenTodayByStudent(s.db, currentActor(s), noteDemoNow());
}

/** Lembretes para a coordenação: sem "Ciente" 1 hora depois do início das aulas. */
export function getNoteReminders(s: AppState = state) {
  return coordinationReminders(s.db, currentActor(s), noteDemoNow());
}

/** Toda leitura entra no histórico de acesso. */
export function logTodayNotesRead() {
  noteAction((db, actor, at) => logTodayNotesOpened(db, actor, at));
}

export function logStudentNotesRead(studentId: string) {
  noteAction((db, actor, at) => logStudentNotesOpened(db, actor, studentId, at));
}

/** Banco real: `marcar_recado_ciente(recado)`. */
export function markDailyNoteSeen(id: string) {
  noteAction((db, actor, at) => markNoteSeenRule(db, actor, id, at));
}

/** Banco real: `responder_recado(recado, texto)`; o n8n envia pelo WhatsApp da escola. */
export function replyToDailyNote(id: string, text: string) {
  noteAction((db, actor, at) => replyToNoteRule(db, actor, id, text, at));
}

/**
 * Demonstração: faz o papel da família na prévia "Ver como a família".
 * `sentTime` simula a hora do envio ("21:00" = depois do horário da escola).
 */
export function simulateFamilyDailyNote(input: DailyNoteInput, sentTime?: string) {
  return noteAction((db, _actor, now) => {
    const at = new Date(now.getTime());
    if (sentTime) {
      const [h, m] = sentTime.split(":").map(Number);
      at.setHours(h ?? 0, m ?? 0, 0, 0);
    }
    const note = sendDailyNoteRule(db, input, at);
    pushLog(db, "Simulou o envio de um recado do dia pela família (prévia)");
    return note;
  });
}

/** O que a família vê sobre o próprio recado ("A professora viu ✓ às 7h42"). */
export function getFamilyNoteStatus(note: DailyNote, s: AppState = state) {
  return familyStatus(note, s.db.school, noteDemoNow());
}

// ---------- Família da criança ----------
// As regras ficam em src/data/familia.ts (funções puras, iguais às do banco real).
// Aqui só entram quem está logado e o "agora" da demonstração. Não há consulta por tipo de
// família: só por aluno, e o planejamento de datas comemorativas por turma.

function familyAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

/** Banco real: RLS em `familia_da_crianca`. */
export function canSeeFamilyCircle(studentId: string, s: AppState = state) {
  return canSeeFamilyCircleRule(s.db, currentActor(s), studentId);
}

export function canEditFamily(s: Pick<AppState, "role"> = state) {
  return canEditFamilyCircle(s);
}

export function canPreviewFamilyForm(s: Pick<AppState, "role"> = state) {
  return canOpenFamilyPreview(s);
}

/** A família de uma criança, já recortada para o perfil. Banco real: view `familia_da_crianca_visivel`. */
export function getFamilyCircle(studentId: string, s: AppState = state) {
  return familyCircleOf(s.db, currentActor(s), studentId);
}

/** O que já foi preenchido, para abrir o formulário (coordenação e direção). */
export function getFamilyFormDraft(studentId: string, s: AppState = state) {
  return familyFormDraft(s.db, currentActor(s), studentId);
}

/** Toda leitura entra no histórico de acesso. */
export function logFamilyCircleRead(studentId: string) {
  familyAction((db, actor, at) => logFamilyCircleOpened(db, actor, studentId, at));
}

/** Demonstração: faz o papel da família na prévia "Ver como a família". */
export function simulateFamilyCircleForm(studentId: string, input: FamilyCircleInput) {
  return familyAction((db, actor, at) => {
    if (!canOpenFamilyPreview(actor)) throw new Error("A prévia da família fica com a coordenação e a direção.");
    const c = saveFamilyCircleByFamily(db, studentId, input, at);
    pushLog(db, "Simulou o preenchimento da família da criança pela família (prévia)");
    return c;
  });
}

/** Banco real: `salvar_familia_pela_secretaria(aluno, dados)`. */
export function saveFamilyCircle(studentId: string, input: OfficeFamilyInput) {
  return familyAction((db, actor, at) => saveFamilyCircleByOffice(db, actor, studentId, input, at));
}

/** Banco real: `registrar_restricao_judicial(...)` — só direção, com documento. */
export function registerCourtRestriction(studentId: string, input: CourtRestrictionInput) {
  return familyAction((db, actor, at) => registerCourtRestrictionRule(db, actor, studentId, input, at));
}

export function removeCourtRestriction(studentId: string) {
  return familyAction((db, actor, at) => removeCourtRestrictionRule(db, actor, studentId, at));
}

/** A professora não edita: sugere a correção para a coordenação. */
export function suggestFamilyCorrection(studentId: string, text: string) {
  return familyAction((db, actor, at) => suggestFamilyCorrectionRule(db, actor, studentId, text, at));
}

export function resolveFamilySuggestion(studentId: string, suggestionId: string) {
  return familyAction((db, actor, at) => resolveFamilySuggestionRule(db, actor, studentId, suggestionId, at));
}

export function canSeeDatesPlanningOf(klassId: string, s: AppState = state) {
  return canSeeDatesPlanning(s.db, currentActor(s), klassId);
}

/**
 * Datas comemorativas da turma. `at` permite à demonstração mostrar como fica em maio ou agosto;
 * sem ele vale a data da demonstração. Banco real: `datas_comemorativas_da_turma(turma)`.
 */
export function getDatesPlanning(klassId: string, at: Date = demoNow(), s: AppState = state) {
  return datesPlanning(s.db, currentActor(s), klassId, at);
}

export function logDatesPlanningRead(klassId: string) {
  familyAction((db, actor, at) => logDatesPlanningOpened(db, actor, klassId, at));
}

// ---------- Notas e faltas ----------
// As regras ficam em src/data/academico.ts. O sistema acadêmico da escola é o dono dos dados:
// aqui não existe função de alterar nota, e nada devolve alunos ordenados por nota ou falta.

function academicAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  // a mesma pessoa age com o perfil dela que tem acesso às notas (soma dos perfis)
  const actor = { ...currentActor(state), role: roleFor("notas", "ver", state) ?? state.role };
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

/** Só coordenação e direção. Banco real: RLS nas tabelas `academico_*`. */
export function canSeeAcademic(s: Access = state) {
  const role = roleFor("notas", "ver", s);
  return !!role && canSeeAcademicRule({ role });
}

/** Notas e faltas de um aluno. Banco real: SELECT em `academico_resultados` do aluno. */
export function getStudentAcademic(studentId: string, s: AppState = state) {
  return studentAcademicView(s.db, { role: roleFor("notas", "ver", s) ?? s.role }, studentId);
}

/** Toda leitura entra no histórico de acesso. */
export function logAcademicRead(studentId: string) {
  academicAction((db, actor) => {
    if (!canSeeAcademicRule(actor)) return;
    const name = db.students.find((x) => x.id === studentId)?.name ?? "um aluno";
    pushLog(db, `Abriu as notas e faltas de ${name}`);
  });
}

/** Sistema, últimas importações e pendências. Banco real: `academico_fontes` e `academico_importacoes`. */
export function getAcademicSettings(s: AppState = state) {
  return academicSettingsView(s.db, { role: s.role });
}

export function getStudentsWithoutLink(search: string, s: AppState = state) {
  return studentsWithoutLink(s.db, { role: s.role }, search);
}

/** Banco real: INSERT em `academico_vinculos`. */
export function linkStudentToCode(studentId: string, externalCode: string) {
  return academicAction((db, actor, at) => {
    const link = linkStudentToCodeRule(db, actor, studentId, externalCode, at);
    const name = db.students.find((x) => x.id === studentId)?.name ?? "um aluno";
    pushLog(db, `Vinculou ${name} ao RA ${link.externalCode}`);
    return link;
  });
}

/** Banco real: UPDATE em `academico_fontes.ativa`. */
export function setAcademicSystem(system: AcademicSystem) {
  academicAction((db, actor) => {
    setAcademicSystemRule(db, actor, system);
    pushLog(db, `Definiu o sistema acadêmico da escola: ${ACADEMIC_SYSTEM_LABEL[system]}`);
  });
}

/** Prévia da planilha: nada é gravado. */
export function previewAcademicSpreadsheet(csv: string, s: AppState = state) {
  return previewSpreadsheet(s.db, { role: s.role }, csv);
}

/** Banco real: o n8n grava `academico_resultados` e `academico_importacoes`. */
export function confirmAcademicSpreadsheet(csv: string) {
  return academicAction((db, actor, at) => {
    const imp = confirmSpreadsheet(db, actor, csv, at);
    pushLog(db, `Enviou a planilha de notas e faltas (${imp.okCount} linhas aceitas, ${imp.rejectedCount} recusadas)`);
    return imp;
  });
}

// ---------- Portal da Família ----------
// As regras ficam em src/data/portal.ts (funções puras). Com o perfil Responsável em uso, a tela
// só chama o que está aqui embaixo — o equivalente às funções `familia_meus_filhos`,
// `familia_painel` e `familia_enviar_recado` do banco real. Nenhuma tela da família lê state.db.

function familyActor(s: AppState = state): FamilyActor {
  if (!s.session || s.role !== "responsavel") throw new Error("Esta área é só para responsáveis.");
  return { personId: s.session.personId };
}

function familyPortalAction<T>(at: () => Date, run: (db: DB, actor: FamilyActor, at: Date) => T): T {
  const actor = familyActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, at());
  });
  return out;
}

/** Banco real: função `familia_meus_filhos()`. */
export function getFamilyChildren(s: AppState = state) {
  return familyChildren(s.db, familyActor(s));
}

/** Banco real: função `familia_painel(aluno)`. */
export function getFamilyPanel(studentId: string, s: AppState = state) {
  return familyPanel(s.db, familyActor(s), studentId, noteDemoNow());
}

/** Comparativo por período (padrão: mês atual × mês anterior). Banco real: função `familia_comparativo(...)`. */
export function getFamilyComparison(studentId: string, choice: { period?: string; compare?: string } = {}, s: AppState = state) {
  return familyComparison(s.db, familyActor(s), studentId, noteDemoNow(), choice);
}

/** Toda visualização do portal grava "Família visualizou" no histórico de acessos. */
export function logFamilyPortalView(studentId: string, what: string) {
  familyPortalAction(demoNow, (db, actor, at) => logFamilyView(db, actor, studentId, what, at));
}

export function familyOpenSummary(summaryId: string) {
  familyPortalAction(demoNow, (db, actor, at) => markSummaryRead(db, actor, summaryId, at));
}

/** Banco real: função `familia_enviar_recado(...)`. O recado cai no "Recado do dia" da escola. */
export function familySendNote(studentId: string, input: { reasons: DailyNoteReason[]; text?: string }) {
  return familyPortalAction(noteDemoNow, (db, actor, at) => familySendNoteRule(db, actor, studentId, input, at));
}

/** Banco real: função `familia_enviar_recado(...)`. O depoimento cai em "Depoimentos" na ficha. */
export function familySendTestimonial(studentId: string, text: string) {
  return familyPortalAction(demoNow, (db, actor, at) => familySendTestimonialRule(db, actor, studentId, text, at));
}

export function familyAnswerConsent(meetingId: string, accept: boolean) {
  familyPortalAction(() => new Date(), (db, actor, at) => familyAnswerConsentRule(db, actor, meetingId, accept, at));
}

// --- do lado da escola ---

function portalSchoolAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

/** Motivo de "Liberar para a família" estar indisponível neste registro; null = pode liberar. */
export function getReleaseBlockReason(record: Record_, s: AppState = state) {
  return releaseBlockReason(s.db, currentActor(s), record);
}

export function releaseRecordToFamily(recordId: string, text: string, help: { attention?: boolean; tipIds?: string[] } = {}) {
  requireCan("registros", "compartilhar");
  return portalSchoolAction((db, actor, at) => releaseRecordRule(db, actor, recordId, text, at, help));
}

export function withdrawRecordFromFamily(recordId: string) {
  return portalSchoolAction((db, actor, at) => withdrawRecordRule(db, actor, recordId, at));
}

/** Bloco "Acesso da família" da ficha do aluno (coordenação e direção). */
export function getFamilyAccess(studentId: string, s: AppState = state) {
  return familyAccessOf(s.db, currentActor(s), studentId);
}

export function setFamilyAccessSuspended(personId: string, studentId: string, suspended: boolean) {
  portalSchoolAction((db, actor, at) => setFamilyAccessSuspendedRule(db, actor, personId, studentId, suspended, at));
}

/** Configurações → "Mostrar à família o humor da chegada" (só a direção). */
export function setShowMoodToFamily(on: boolean) {
  portalSchoolAction((db, actor, at) => setShowMoodToFamilyRule(db, actor, on, at));
}

// ---------- Inclusão e cuidados ----------
// As regras ficam em src/data/inclusao.ts (funções puras). Aqui só entram quem está logado e o
// "agora" da demonstração. Toda função lança um erro em português quando a regra não deixa.

function inclusionAction<T>(run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = currentActor(state);
  const db = cloneDb();
  const out = run(db, actor, demoNow());
  state = { ...state, db };
  persist();
  emit();
  return out;
}

/** Banco real: RLS em `inclusao_*` e `saude_*`. */
export function canSeeInclusion(studentId: string, s: AppState = state) {
  return canSeeInclusionRule(s.db, currentActor(s), studentId);
}

export function canManageInclusion(s: Access = state) {
  return can("inclusao", "editar", s) && canManageInclusionRule(s);
}

/** Selos "Plano de inclusão" e "Cuidados de saúde" — nunca dizem a condição. */
export function getInclusionBadges(studentId: string, s: AppState = state) {
  return inclusionBadges(s.db, currentActor(s), studentId);
}

/** O módulo de um estudante, já recortado para o perfil. */
export function getInclusion(studentId: string, s: AppState = state) {
  return inclusionOf(s.db, currentActor(s), studentId, demoNow());
}

/** Toda leitura entra no histórico de acessos. */
export function logInclusionRead(studentId: string) {
  inclusionAction((db, actor, at) => logInclusionOpened(db, actor, studentId, at));
}

export function logMedicalDocumentRead(studentId: string, documentId: string) {
  inclusionAction((db, actor, at) => logMedicalDocumentOpened(db, actor, studentId, documentId, at));
}

export function startInclusionPlan(studentId: string) {
  return inclusionAction((db, actor, at) => startInclusionPlanRule(db, actor, studentId, at));
}

export function saveCaseStudy(studentId: string, input: CaseStudyInput) {
  return inclusionAction((db, actor, at) => saveCaseStudyRule(db, actor, studentId, input, at));
}

/** Banco real: `concluir_estudo_de_caso(plano)` — recusa sem a família. */
export function concludeCaseStudy(studentId: string, input: CaseStudyInput) {
  return inclusionAction((db, actor, at) => concludeCaseStudyRule(db, actor, studentId, input, at));
}

/** Banco real: `salvar_pei(plano, dados)` — sempre cria uma versão nova. */
export function savePei(studentId: string, input: PeiInput) {
  return inclusionAction((db, actor, at) => savePeiRule(db, actor, studentId, input, at));
}

/** Quem agiu, para o registro de auditoria: a hora é a real, como nas mudanças da matriz. */
const auditBy = () => ({ name: currentUserName(state), role: state.role });

export function releasePeiToFamily(studentId: string) {
  requireCan("inclusao", "compartilhar");
  inclusionAction((db, actor, at) => {
    recordPeiFamilyAudit(db, auditBy(), new Date(), releasePeiToFamilyRule(db, actor, studentId, at));
  });
}

export function withdrawPeiFromFamily(studentId: string) {
  inclusionAction((db, actor, at) => {
    recordPeiFamilyAudit(db, auditBy(), new Date(), withdrawPeiFromFamilyRule(db, actor, studentId, at));
  });
}

export function saveInclusionSupports(studentId: string, input: SupportsInput) {
  return inclusionAction((db, actor, at) => saveSupportsRule(db, actor, studentId, input, at));
}

export function generateDeviceOpinion(studentId: string) {
  return inclusionAction((db, actor, at) => generateDeviceOpinionRule(db, actor, studentId, at));
}

export function signDeviceOpinion(studentId: string) {
  inclusionAction((db, actor, at) => signDeviceOpinionRule(db, actor, studentId, at));
}

export function addInclusionReview(studentId: string, note: string) {
  return inclusionAction((db, actor, at) => addInclusionReviewRule(db, actor, studentId, note, at));
}

/** Metas que a professora pode marcar num registro ou num áudio da rodada. */
export function getInclusionGoals(studentId: string, s: AppState = state) {
  return goalsForRecord(s.db, currentActor(s), studentId);
}

export function saveHealthCondition(studentId: string, input: { conditionByFamily: string; familyConsent: boolean }) {
  return inclusionAction((db, actor, at) => saveHealthConditionRule(db, actor, studentId, input, at));
}

export function addMedicalDocument(studentId: string, input: MedicalDocumentInput) {
  return inclusionAction((db, actor, at) => addMedicalDocumentRule(db, actor, studentId, input, at));
}

export function saveEmergencyPlan(studentId: string, input: EmergencyPlanInput) {
  return inclusionAction((db, actor, at) => saveEmergencyPlanRule(db, actor, studentId, input, at));
}

/** Cartão de emergência de um estudante, para quem o acompanha. */
export function getEmergencyCard(studentId: string, s: AppState = state) {
  return emergencyCardOf(s.db, currentActor(s), studentId, demoNow());
}

/** Cartões de emergência da turma — o topo da Rodada de áudios. */
export function getEmergencyCardsOfClass(klassId: string, s: AppState = state) {
  return emergencyCardsOfClass(s.db, currentActor(s), klassId, demoNow());
}

/** "Avisar responsáveis" (simulado). */
export function notifyGuardiansOfEmergency(studentId: string) {
  inclusionAction((db, actor, at) => notifyGuardiansRule(db, actor, studentId, at));
}

export function saveMedication(studentId: string, input: MedicationInput) {
  return inclusionAction((db, actor, at) => saveMedicationRule(db, actor, studentId, input, at));
}

/** Demonstração: faz o papel do responsável assinando a autorização. */
export function simulateMedicationAuthorization(studentId: string, medicationId: string) {
  inclusionAction((db, actor, at) => simulateMedicationAuthorizationRule(db, actor, studentId, medicationId, at));
}

/** Banco real: `registrar_administracao(medicacao, observacao)`. */
export function registerAdministration(studentId: string, medicationId: string, note: string) {
  return inclusionAction((db, actor, at) => registerAdministrationRule(db, actor, studentId, medicationId, note, at));
}

export function saveFoodCare(studentId: string, input: FoodCare) {
  return inclusionAction((db, actor, at) => saveFoodCareRule(db, actor, studentId, input, at));
}

export function addHealthLeave(studentId: string, input: HealthLeaveInput) {
  return inclusionAction((db, actor, at) => addHealthLeaveRule(db, actor, studentId, input, at));
}

/** Painel "Inclusão na escola" (coordenação e direção). Banco real: função `painel_inclusao()`. */
export function getInclusionPanel(s: AppState = state) {
  return inclusionPanel(s.db, { role: s.role }, demoNow());
}

export function getLegalChecklist(s: AppState = state) {
  return legalChecklist(s.db, { role: s.role });
}

export function setLegalChecklistItem(id: string, input: { checked: boolean; evidence?: string }) {
  return inclusionAction((db, actor, at) => setChecklistItemRule(db, actor, id, input, at));
}

// ---------- Sugestão semanal (copiloto pedagógico) ----------
// As regras ficam em src/data/sugestoes.ts. Só direção e coordenação veem e decidem (trava na
// matriz); a professora recebe apenas os combinados e a pergunta guia, na Rodada de áudios.
// A semana é a do relógio da demonstração, para combinar com o histórico fictício.

/** Com qual perfil a pessoa age nas sugestões: o em uso, se ele puder; senão outro perfil dela. */
function suggestionActor(s: AppState = state): Actor {
  const base = currentActor(s);
  const role = roleFor("sugestoes", "ver", s);
  return role && role !== base.role ? { ...base, role } : base;
}

function suggestionAction<T>(run: (db: DB, actor: Actor, at: Date) => T, actor: Actor = suggestionActor(state)): T {
  const db = cloneDb();
  const out = run(db, actor, demoNow());
  state = { ...state, db };
  persist();
  emit();
  return out;
}

export const canSeeWeeklySuggestions = (s: Access = state) => can("sugestoes", "ver", s);
export const canDecideSuggestions = (s: Access = state) => can("sugestoes", "editar", s);

/** Banco real: view `sugestoes_da_semana(semana, turma)`. */
export function getSuggestionBoard(f: { week?: string | undefined; klassId?: string | undefined; tab: SuggestionTab }, s: AppState = state) {
  return suggestionBoard(s.db, suggestionActor(s), f);
}

export function getNewSuggestionsCount(s: AppState = state) {
  return canSeeWeeklySuggestions(s) ? newSuggestionsCount(s.db, suggestionActor(s).role) : 0;
}

export function getStudentSuggestions(studentId: string, s: AppState = state) {
  return canSeeWeeklySuggestions(s) ? studentSuggestions(s.db, suggestionActor(s), studentId) : [];
}

const suggestionWho = (db: DB, id: string) => db.students.find((x) => x.id === db.weeklySuggestions.find((g) => g.id === id)?.studentId)?.name ?? "aluno";

/** Banco real: `aceitar_sugestao(id)`. */
export function acceptWeeklySuggestion(id: string) {
  requireCan("sugestoes", "editar");
  suggestionAction((db, a, at) => {
    acceptSuggestion(db, a, id, at);
    pushLog(db, `Sugestão da semana: aceitou a sugestão sobre ${suggestionWho(db, id)}`);
  });
}

/** Banco real: `ajustar_sugestao(id, acoes)`. */
export function adjustWeeklySuggestion(id: string, actions: AdjustedAction[]) {
  requireCan("sugestoes", "editar");
  suggestionAction((db, a, at) => {
    adjustSuggestion(db, a, id, actions, at);
    pushLog(db, `Sugestão da semana: ajustou a sugestão sobre ${suggestionWho(db, id)}`);
  });
}

/** Banco real: `descartar_sugestao(id, motivo, texto)`. */
export function discardWeeklySuggestion(id: string, input: { reason?: SuggestionDiscardReason | undefined; text?: string | undefined }) {
  requireCan("sugestoes", "editar");
  suggestionAction((db, a, at) => {
    discardSuggestion(db, a, id, input, at);
    pushLog(db, `Sugestão da semana: descartou a sugestão sobre ${suggestionWho(db, id)}`);
  });
}

/** Combinados para a professora, ainda não feitos, da turma escolhida na Rodada. Banco real: `combinados_da_turma(turma)`. */
export function getClassAgreements(klassId: string, s: AppState = state) {
  return classAgreements(s.db, suggestionActor(s), klassId);
}

/** Pergunta guia por aluno da turma. Banco real: `perguntas_guia(turma)`. */
export function getGuideQuestions(klassId: string, s: AppState = state) {
  return guideQuestions(s.db, suggestionActor(s), klassId, demoNow());
}

/** "Feito" + "Como foi?". Banco real: `marcar_combinado_feito(id, como_foi)`. */
export function markWeeklyAgreementDone(suggestionId: string, agreementId: string, howItWent: string) {
  suggestionAction((db, a, at) => {
    markAgreementDone(db, a, suggestionId, agreementId, howItWent, at);
    pushLog(db, `Combinado da semana: marcou como feito o combinado sobre ${suggestionWho(db, suggestionId)}`);
  });
}

/** Prazo sugerido ao ajustar: a próxima sexta-feira no relógio da demonstração. */
export const getDefaultAgreementDue = () => nextFriday(demoNow());

// ---------- Painéis (regras em paineis.ts) ----------
// Só direção e coordenação. Nenhuma lista sai ordenada por resultado: sempre por nome.

function panelActor(s: AppState = state): { role: Role } {
  return { role: roleFor("paineis", "ver", s) ?? s.role };
}

export const canSeePanels = (s: Access = state) => can("paineis", "ver", s);

type PanelFilter = { period?: string | undefined; klassId?: string | undefined };

/** Banco real: `painel_turmas(periodo, turma)`. */
export const getClassPanel = (f: PanelFilter, s: AppState = state) => classPanel(s.db, panelActor(s), f, DEMO_TODAY);
/** Banco real: `painel_professoras(periodo, turma)`. */
export const getTeacherPanel = (f: PanelFilter, s: AppState = state) => teacherPanel(s.db, panelActor(s), f, DEMO_TODAY);
/** Banco real: `painel_familias(periodo, turma)`. */
export const getFamiliesPanel = (f: PanelFilter, s: AppState = state) => familiesPanel(s.db, panelActor(s), f, DEMO_TODAY);
export const getPanelStudents = (klassId: string | undefined, s: AppState = state) => panelStudents(s.db, panelActor(s), klassId);
/** Banco real: `painel_aluno(aluno, ano)`. */
export const getStudentYearPanel = (studentId: string, year: number | undefined, s: AppState = state) => studentYearPanel(s.db, panelActor(s), studentId, year, DEMO_TODAY);

// ---------- Diário do dia (regras em diario.ts) ----------
// O dia é o do relógio da demonstração, com a hora real, para a linha do tempo fazer sentido.

function actorFor(module: PermissionModule, s: AppState = state): Actor {
  const base = currentActor(s);
  const role = roleFor(module, "ver", s);
  return role && role !== base.role ? { ...base, role } : base;
}

function demoAction<T>(module: PermissionModule, run: (db: DB, actor: Actor, at: Date) => T): T {
  const actor = actorFor(module, state);
  const db = cloneDb();
  const out = run(db, actor, demoNow());
  state = { ...state, db };
  persist();
  emit();
  return out;
}

export const canWriteDiary = (s: Access = state) => can("diario", "criar", s);
/** Interruptor "Diário do dia" na ficha: a matriz e, por baixo, a regra (direção e coordenação). */
export const canConfigureDiary = (s: AppState = state) => can("diario", "editar", s) && canConfigureDiaryRule(actorFor("diario", s));

export const getDiaryBoard = (klassId: string | undefined, s: AppState = state, period?: DiaryPeriod) => diaryBoard(s.db, actorFor("diario", s), DEMO_TODAY, klassId, period);
/** Quantas crianças da turma ainda estão com o diário desligado. */
export const getDiaryOffCount = (klassId: string, s: AppState = state) => diaryOffInClass(s.db, klassId).length;

/** "Ligar para a turma toda": só quem está desligado; devolve quantas crianças foram ligadas. */
export function enableClassDiary(klassId: string, input: { period: DiaryPeriod; items: DiaryItem[] }) {
  requireCan("diario", "editar");
  return demoAction("diario", (db, a, at) => {
    const ids = enableDiaryForClass(db, a, klassId, input, at);
    const name = db.classes.find((k) => k.id === klassId)?.name ?? "turma";
    pushLog(db, `Ligou o Diário do dia para ${ids.length} criança(s) da turma ${name}`);
    return ids.length;
  });
}
export const getDiarySetting = (studentId: string, s: AppState = state) => diarySettingOf(s.db, studentId);

export function saveDiarySetting(studentId: string, input: { enabled: boolean; items: DiaryItem[]; period?: DiaryPeriod }) {
  requireCan("diario", "editar");
  return demoAction("diario", (db, a, at) => {
    const out = setDiarySetting(db, a, studentId, input, at);
    const name = db.students.find((x) => x.id === studentId)?.name ?? "um aluno";
    pushLog(db, `${input.enabled ? "Ligou" : "Desligou"} o Diário do dia de ${name}`);
    return out;
  });
}

export function addDiaryItem(studentId: string, input: DiaryInput) {
  requireCan("diario", "criar");
  return demoAction("diario", (db, a, at) => addDiaryEntry(db, a, studentId, input, at));
}

export function undoDiaryItem(entryId: string) {
  requireCan("diario", "criar");
  demoAction("diario", (db, a, at) => undoDiaryEntry(db, a, entryId, at));
}

// ---------- Psicóloga: avaliações e sugestão de acompanhamento (regras em psico.ts) ----------
// Só psicóloga, coordenação e direção. Nada daqui chega à família nem à professora.

export const canSeePsyFollowUp = (s: Access = state) => can("acompanhamento", "ver", s);
export const canDecidePsyFollowUp = (s: Access = state) => can("acompanhamento", "editar", s);
export const canRegisterPsyEvaluation = (s: AppState = state) => can("acompanhamento", "criar", s) && canRegisterEvaluation(s.role);

export function getStudentPsy(studentId: string, s: AppState = state) {
  return canSeePsyFollowUp(s) ? studentPsyView(s.db, actorFor("acompanhamento", s), studentId) : null;
}

export const getFollowUpBoard = (s: AppState = state) => followUpBoard(s.db, actorFor("acompanhamento", s));

export function getNewFollowUpsCount(s: AppState = state) {
  return canSeePsyFollowUp(s) ? newFollowUpsCount(s.db, actorFor("acompanhamento", s).role) : 0;
}

export function registerPsyEvaluation(studentId: string, input: EvaluationInput) {
  requireCan("acompanhamento", "criar");
  return demoAction("acompanhamento", (db, a, at) => {
    const out = addEvaluation(db, a, studentId, input, at);
    pushLog(db, `Registrou uma avaliação da psicóloga de ${db.students.find((x) => x.id === studentId)?.name ?? "um aluno"}`);
    return out;
  });
}

export function acceptPsyFollowUp(id: string, input: { plan: string; familyTalkDate?: string | undefined }) {
  requireCan("acompanhamento", "editar");
  return demoAction("acompanhamento", (db, a, at) => acceptFollowUp(db, a, id, input, at));
}

export function discardPsyFollowUp(id: string, reason: string) {
  requireCan("acompanhamento", "editar");
  return demoAction("acompanhamento", (db, a, at) => discardFollowUp(db, a, id, reason, at));
}

// ---------- Áudio da turma, fila de registros e casos restritos (regras em audio-turma.ts) ----------

export const canSendClassAudio = (s: Access = state) => can("audio_turma", "criar", s);
/** Turmas em que a pessoa pode enviar o áudio da turma (as que ela pode ver). */
export const getClassAudioClasses = (s: AppState = state) => (canSendClassAudio(s) ? visibleClasses(s) : []);
export const getClassAudioExample = (klassId: string, s: AppState = state) => exampleClassAudio(s.db, klassId);
export const getClassAudioView = (audioId: string, s: AppState = state) => classAudioView(s.db, currentActor(s), audioId);
/** "Perguntas para você": dúvidas do áudio da turma que esperam a resposta de quem está logado. */
export const getOpenDoubts = (s: AppState = state) => (s.session === null ? [] : openDoubts(s.db, currentActor(s)));

/** Devolve null quando o envio ficou guardado, aguardando conexão. */
export function submitClassAudio(input: ClassAudioInput) {
  requireCan("audio_turma", "criar");
  return demoAction("audio_turma", (db, actor, at) => {
    if (!db.offline.on) return sendClassAudio(db, actor, input, at);
    // confere agora o que dá para conferir sem conexão; o envio de verdade acontece depois
    splitClassAudio(db, actor, input.klassId, input.text);
    const klassName = db.classes.find((k) => k.id === input.klassId)?.name ?? "turma";
    queueOffline(db, { id: `fila-at-${at.getTime()}`, kind: "audio_turma", label: `Áudio da turma: ${klassName}`, queuedAt: at.toISOString(), payload: { actor, input } });
    return null;
  });
}

export function answerClassAudioDoubt(doubtId: string, studentId: string | null) {
  requireCan("audio_turma", "criar");
  return demoAction("audio_turma", (db, actor, at) => answerDoubt(db, actor, doubtId, studentId, at));
}

/** Aprovar registros: coordenação e direção, se a matriz deixar aprovar. */
export const canApprovePendingRecords = (s: AppState = state) => can("aprovacoes", "aprovar", s) && canApproveRecords(currentActor(s));
export const getPendingRecords = (s: AppState = state) => {
  const ids = new Set(visibleStudents(s).map((x) => x.id));
  return pendingRecords(s.db, currentActor(s)).filter((r) => ids.has(r.studentId));
};

export function approvePendingRecord(recordId: string, input: { text?: string | undefined; decision?: string | undefined }) {
  requireCan("aprovacoes", "aprovar");
  return demoAction("aprovacoes", (db, actor, at) => approveRecord(db, actor, recordId, input, at));
}

/** "Marcar alerta neste registro": coordenação e direção, se a matriz deixar tratar alertas. */
export const canFlagRecord = (s: AppState = state) => can("alertas", "editar", s) && canFlagRecords(currentActor(s));

export function flagRecordAlert(recordId: string, input: Parameters<typeof flagRecord>[3]) {
  requireCan("alertas", "editar");
  return demoAction("alertas", (db, actor, at) => flagRecord(db, actor, recordId, input, at));
}

export function resolveRecordAlertNote(recordId: string, note: string) {
  requireCan("alertas", "editar");
  return demoAction("alertas", (db, actor, at) => resolveRecordAlert(db, actor, recordId, note, at));
}

export const canSeeRestrictedCases = (s: Access = state) => can("casos_restritos", "ver", s);
export const getRestrictedCases = (s: AppState = state) => (canSeeRestrictedCases(s) ? restrictedCases(s.db, actorFor("casos_restritos", s)) : []);
export const getOpenRestrictedCount = (s: AppState = state) => (canSeeRestrictedCases(s) ? openRestrictedCount(s.db, actorFor("casos_restritos", s)) : 0);
export const getRestrictedNotices = (studentId: string, s: AppState = state) => restrictedNotices(s.db, currentActor(s), studentId);

export function openRestrictedCase(caseId: string) {
  requireCan("casos_restritos", "ver");
  demoAction("casos_restritos", (db, actor, at) => logCaseRead(db, actor, caseId, at));
}

export function addRestrictedCaseNote(caseId: string, note: string) {
  requireCan("casos_restritos", "editar");
  demoAction("casos_restritos", (db, actor, at) => addCaseNote(db, actor, caseId, note, at));
}

export function closeRestrictedCase(caseId: string) {
  requireCan("casos_restritos", "editar");
  demoAction("casos_restritos", (db, actor, at) => closeCase(db, actor, caseId, at));
}

// ---------- Pedagógico com prova de origem (regras em pedagogico.ts) ----------

export const canSeePedagogy = (s: Access = state) => can("pedagogico", "ver", s);
export const canWritePedagogy = (s: Access = state) => can("pedagogico", "criar", s);
export const canApprovePedagogy = (s: Access = state) => can("pedagogico", "aprovar", s);
export const canSharePedagogy = (s: Access = state) => can("pedagogico", "compartilhar", s);
const pedActor = (s: AppState = state) => currentActor(s);

/** A pessoa acompanha esta criança no pedagógico (professora da turma, coordenação ou direção)? */
export function canSeeStudentPedagogy(studentId: string, s: AppState = state) {
  const st = s.db.students.find((x) => x.id === studentId);
  return !!st && canSeePedagogy(s) && canSeeClassPedagogy(s.db, pedActor(s), st.klassId);
}

export const getRecordFields = (r: Record_, s: AppState = state) => recordFields(s.db, r);
export const getMapClasses = (s: AppState = state) => (canSeePedagogy(s) ? mapClasses(s.db, pedActor(s)) : []);
export const getClassMap = (klassId: string, periodId: string | undefined, s: AppState = state) => classMap(s.db, pedActor(s), klassId, periodId);
export const getStudentReports = (studentId: string, s: AppState = state) => (canSeePedagogy(s) ? studentReports(s.db, pedActor(s), studentId) : []);
export const getReportView = (reportId: string, s: AppState = state) => (canSeePedagogy(s) ? reportView(s.db, pedActor(s), reportId) : null);
export const getStudentStories = (studentId: string, s: AppState = state) => (canSeePedagogy(s) ? studentStories(s.db, pedActor(s), studentId) : []);
export const getStorySources = (studentId: string, s: AppState = state) => (canSeePedagogy(s) ? storySources(s.db, pedActor(s), studentId) : []);
export const getStaffPortfolio = (studentId: string, s: AppState = state) => (canSeePedagogy(s) ? staffPortfolio(s.db, pedActor(s), studentId) : []);
export const getImageConsent = (studentId: string, s: AppState = state) => imageConsentView(s.db, pedActor(s), studentId);
export const getPedagogyQueue = (s: AppState = state) => (canSeePedagogy(s) ? pedagogyQueue(s.db, pedActor(s)) : []);

function pedAction<T>(action: PermissionAction, run: (db: DB, actor: Actor, at: Date) => T): T {
  requireCan("pedagogico", action);
  return demoAction("pedagogico", run);
}

export const confirmRecordFields = (recordId: string, ids: ExperienceField[]) => pedAction("criar", (db, a, at) => setRecordFields(db, a, recordId, ids, at));
export const buildStudentReport = (studentId: string, periodId: string) => pedAction("criar", (db, a, at) => buildReport(db, a, studentId, periodId, at));
export const addReportSentence = (reportId: string, sectionKey: string, text: string) => pedAction("criar", (db, a, at) => addHandwritten(db, a, reportId, sectionKey, text, at));
export const removeReportSentence = (reportId: string, sentenceId: string) => pedAction("criar", (db, a) => removeSentence(db, a, reportId, sentenceId));
export const keepReportSentence = (reportId: string, sentenceId: string) => pedAction("criar", (db, a, at) => keepSentence(db, a, reportId, sentenceId, at));
export const createMiniStory = (input: StoryInput) => pedAction("criar", (db, a, at) => createStory(db, a, input, at));
export const removeMiniStory = (id: string) => pedAction("criar", (db, a) => removeStory(db, a, id));
export const submitPedagogyItem = (kind: "parecer" | "historia", id: string) => pedAction("criar", (db, a, at) => submitPedagogy(db, a, kind, id, at));
export const approvePedagogyItem = (kind: "parecer" | "historia", id: string) => pedAction("aprovar", (db, a, at) => approvePedagogy(db, a, kind, id, at));
export const returnPedagogyItem = (kind: "parecer" | "historia", id: string, comment: string) => pedAction("aprovar", (db, a, at) => returnPedagogy(db, a, kind, id, comment, at));
export const releasePedagogyItem = (kind: "parecer" | "historia", id: string) => pedAction("compartilhar", (db, a, at) => releasePedagogy(db, a, kind, id, at));
export const registerImageConsent = (studentId: string, authorized: boolean) => pedAction("ver", (db, a, at) => setImageConsent(db, a, studentId, authorized, at));

// ---------- "De olho hoje" (regras em deOlhoHoje.ts) ----------

/** Cartão da turma; null para quem não vê (família, psicóloga, professora de outra turma). */
export const getWatchView = (klassId: string, s: AppState = state) => (s.role === "responsavel" || !can("rodada", "ver", s) ? null : watchView(s.db, currentActor(s), klassId, DEMO_TODAY));

/** Salva a lista do dia das turmas pedidas, se ainda não houver: depois disso ela não muda mais no dia. */
export function saveWatchLists(klassIds: string[]) {
  const actor = currentActor(state);
  const missing = klassIds.filter((id) => {
    const view = watchView(state.db, actor, id, DEMO_TODAY);
    return !!view && view.items.length > 0 && !state.db.watchLists.some((l) => l.klassId === id && l.date === view.date);
  });
  if (!missing.length || state.role === "responsavel") return;
  setDb((db) => missing.forEach((id) => ensureWatchList(db, id, DEMO_TODAY, demoNow())));
}

// ---------- Ajuda e suporte (regras em suporte.ts) ----------

function supportActor(s: AppState = state): SupportActor {
  return { personId: s.session?.personId ?? currentActor(s).userId, role: s.role, name: currentUserName(s) };
}

export const getMyTickets = (s: AppState = state) => myTickets(s.db, supportActor(s), demoNow());
/** Só a direção recebe algo aqui: os chamados da equipe da escola, nunca os da família. */
export const getTeamTickets = (s: AppState = state) => teamTickets(s.db, supportActor(s), demoNow());

function supportAction<T>(run: (db: DB, actor: SupportActor, at: Date) => T): T {
  const actor = supportActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

export const openSupportTicket = (input: TicketInput) => supportAction((db, a, at) => openTicket(db, a, input, at));
export const replySupportTicket = (id: string, text: string) => supportAction((db, a, at) => replyTicket(db, a, id, text, at));
export const reopenSupportTicket = (id: string, text: string) => supportAction((db, a, at) => reopenTicket(db, a, id, text, at));
export const rateSupportTicket = (id: string, rating: number, note: string) => supportAction((db, a) => rateTicket(db, a, id, rating, note));
export const simulateSupport = (id: string) => supportAction((db, a, at) => simulateSupportReply(db, a, id, at));

// ---------- Cadastro, importação e convites em lote (regras em cadastro.ts e lote.ts) ----------
// Só direção e coordenação: regra fixa, fora da matriz, porque aqui ficam CPF, endereço e
// responsável financeiro.

export const canSeeRegistry = (s: AppState = state) => canManageRegistry(s.role);

function registryActor(s: AppState = state): RegistryActor {
  const role = s.role;
  return { role, name: currentUserName(s) };
}

function registryAction<T>(run: (db: DB, actor: RegistryActor, at: Date) => T): T {
  const actor = registryActor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, actor, demoNow());
  });
  return out;
}

export const getClassRoster = (klassId: string | null, search = "", s: AppState = state) => classRoster(s.db, registryActor(s), klassId, search);
export const getStudentRegistry = (studentId: string, s: AppState = state) => studentRegistry(s.db, registryActor(s), studentId);
export const findRegistryContacts = (query: string, exceptStudentId?: string, s: AppState = state) => searchContacts(s.db, registryActor(s), query, exceptStudentId);
export const getImportHistory = (s: AppState = state) => importHistory(s.db, registryActor(s));

export const saveRegistryStudent = (studentId: string, input: StudentInput) => registryAction((db, a, at) => saveStudent(db, a, studentId, input, at));
export const createRegistryStudent = (input: StudentInput) => registryAction((db, a, at) => createStudent(db, a, input, at));
export const addRegistryPerson = (studentId: string, input: Parameters<typeof addPerson>[3]) => registryAction((db, a, at) => addPerson(db, a, studentId, input, at));
export const updateRegistryPerson = (linkId: string, input: Parameters<typeof updatePerson>[3]) => registryAction((db, a, at) => updatePerson(db, a, linkId, input, at));
export const endRegistryLink = (linkId: string) => registryAction((db, a, at) => endLink(db, a, linkId, at));
export const revertRegistryToSystem = (target: Parameters<typeof revertToSystem>[2]) => registryAction((db, a, at) => revertToSystem(db, a, target, at));
export const saveRegistryClass = (klassId: string, input: KlassInput) => registryAction((db, a, at) => updateClass(db, a, klassId, input, at));
export const moveRegistryStudents = (studentIds: string[], klassId: string) => registryAction((db, a, at) => moveStudents(db, a, studentIds, klassId, at));

/** Simulação: nada é gravado. */
export const simulateRegistryImport = (rows: string[][], mapping: ImportMapping, s: AppState = state) => simulateImport(s.db, registryActor(s), rows, mapping);
export const applyRegistryImport = (rows: string[][], mapping: ImportMapping, source: "planilha" | "sistema", label: string) =>
  registryAction((db, a, at) => applyImport(db, a, rows, mapping, source, label, at));

export const getClassGuardianRows = (klassId: string, s: AppState = state) => classGuardianRows(s.db, {personId:s.session?.personId ?? "",role:s.role}, klassId);
export const sendFamilyInvites = (rows: FamilyBatchRow[]) => registryAction((db, a, at) => sendFamilyBatch(db, {personId:state.session?.personId ?? "",role:a.role}, rows, at));
export const sendTeamInvites = (rows: TeamBatchRow[]) => registryAction((db, a, at) => sendTeamBatch(db, {personId:state.session?.personId ?? "",role:a.role}, rows, at));

// ---------- Trajetória (regras em trajetoria.ts) ----------
// Só a família gera; a escola só recebe, com o código.

export const getFormerStudents = (s: AppState = state) => familyFormerStudents(s.db, familyActor(s));
export const getTrajectoryPreview = (studentId: string, s: AppState = state) => trajectoryPreview(s.db, familyActor(s), studentId, noteDemoNow());
export const getActiveTrajectoryCode = (studentId: string, s: AppState = state) => activeCode(s.db, familyActor(s), studentId, noteDemoNow());
export const getTrajectoryFile = (studentId: string, choices: TrajectoryChoices, s: AppState = state) => trajectoryFile(s.db, familyActor(s), studentId, choices, noteDemoNow());
export const generateTrajectoryCode = (studentId: string, choices: TrajectoryChoices) =>
  familyPortalAction(noteDemoNow, (db, a, at) => generateCode(db, a, studentId, choices, at));
export const cancelTrajectoryCode = (code: string) => familyPortalAction(noteDemoNow, (db, a, at) => cancelCode(db, a, code, at));

export const redeemTrajectoryCode = (studentId: string, code: string) => registryAction((db, a, at) => redeemCode(db, a, studentId, code, at));
/** "Trajetória anterior": só para quem já vê a ficha do aluno; psicóloga e família não recebem. */
export function getReceivedTrajectory(studentId: string, s: AppState = state) {
  const st = s.db.students.find((x) => x.id === studentId);
  if (!st || !visibleClasses(s).some((k) => k.id === st.klassId)) return null;
  return receivedTrajectoryOf(s.db, s.role, studentId);
}

// ---------- Kuida Voo (regras em voo.ts) ----------
// O aluno age com a própria conta; a equipe, com o perfil em uso. Nada daqui passa por registros.

const vooStudentActor = (s: AppState = state) => ({ personId: s.session?.personId ?? "" });
const vooStaffActor = (s: AppState = state): StaffActor => ({ personId: s.session?.personId ?? currentActor(s).userId, role: s.role });

function vooAction<A, T>(actor: (s: AppState) => A, run: (db: DB, a: A, at: Date) => T): T {
  const a = actor(state);
  let out!: T;
  setDb((db) => {
    out = run(db, a, demoNow());
  });
  return out;
}

/** O Pouso do aluno logado; null para qualquer outro perfil. */
export const getPouso = (s: AppState = state) => (s.role === "aluno" ? pousoView(s.db, vooStudentActor(s), demoNow()) : null);
export const acceptVooTrust = () => vooAction(vooStudentActor, (db, a, at) => acceptTrust(db, a, at));
export const sendVooCheckin = (mood: VooMood) => vooAction(vooStudentActor, (db, a, at) => sendCheckin(db, a, mood, at));
export const sendVooMessage = (input: SendInput) =>
  vooAction(vooStudentActor, (db, a, at) => {
    const m = sendMessage(db, a, input, at);
    return { level: m.level, reply: m.autoReply, showHelp: showsHelp(m.level) };
  });
export const voteVooPoll = (pollId: string, option: number) => vooAction(vooStudentActor, (db, a) => votePoll(db, a, pollId, option));
export const requestVooTalk = (input: { toPersonId: string; when: string; note?: string }) => vooAction(vooStudentActor, (db, a, at) => requestTalk(db, a, input, at));
export const sendVooReport = (input: { kind: "bullying" | "briga" | "perigo"; text: string; where?: string }) => vooAction(vooStudentActor, (db, a, at) => sendReport(db, a, input, at));

/** Fila, casos e Revoada: só psicóloga, coordenação e direção, e só enquanto a matriz deixar. */
export const canSeeVooTeam = (s: AppState = state) => canOpenVooTeam(s.role) && can("voo", "ver", s);
export const getVooQueue = (s: AppState = state) => (canSeeVooTeam(s) ? queueView(s.db, vooStaffActor(s), demoNow()) : []);
export const getVooQuestions = (s: AppState = state) => (canSeeVooTeam(s) ? questionsView(s.db, vooStaffActor(s)) : []);
export const getVooCases = (s: AppState = state) => (canSeeVooTeam(s) ? casesView(s.db, vooStaffActor(s)) : []);
export const getRevoada = (s: AppState = state) => (canSeeVooTeam(s) ? revoadaView(s.db, vooStaffActor(s), demoNow()) : []);
/** Pedidos de conversa feitos à pessoa logada — é a única coisa do Pouso que uma professora vê. */
export const getVooTalks = (s: AppState = state) => (s.session ? talkRequestsFor(s.db, vooStaffActor(s)) : []);
export const getVooSettings = (s: AppState = state) => (s.role === "direcao" || s.role === "coordenacao" ? vooSettingsView(s.db, vooStaffActor(s)) : null);

export const logVooQueueRead = () => vooAction(vooStaffActor, (db, a, at) => logQueueRead(db, a, at));
export const replyVooMessage = (id: string, text: string) => vooAction(vooStaffActor, (db, a, at) => replyMessage(db, a, id, text, at));
export const revealVooAuthor = (id: string, reason: string) => vooAction(vooStaffActor, (db, a, at) => revealAuthor(db, a, id, reason, at));
export const publishVooAnswer = (id: string, text: string) => vooAction(vooStaffActor, (db, a, at) => publishAnswer(db, a, id, text, at));
export const answerVooTalk = (id: string, text: string) => vooAction(vooStaffActor, (db, a, at) => answerTalk(db, a, id, text, at));
export const addVooCaseNote = (id: string, text: string, advance: boolean) => vooAction(vooStaffActor, (db, a, at) => addVooNote(db, a, id, text, advance, at));
export const setVooCaseFamily = (id: string, on: boolean) => vooAction(vooStaffActor, (db, a, at) => setCaseFamily(db, a, id, on, at));
export const takeVooCase = (id: string) => vooAction(vooStaffActor, (db, a, at) => takeCase(db, a, id, at));
export const closeVooCaseNow = (id: string, text: string) => vooAction(vooStaffActor, (db, a, at) => closeVooCase(db, a, id, text, at));
export const saveVooSettings = (patch: VooSettingsPatch) => vooAction(vooStaffActor, (db, a, at) => updateVooSettings(db, a, patch, at));
