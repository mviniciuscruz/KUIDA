// Inclusão e cuidados — regras puras, sem UI e sem estado global.
// O store (src/data/store.ts) só embrulha estas funções com quem está logado; no banco real
// elas viram funções SQL e políticas de acesso (RLS) com as mesmas regras. Toda função que
// recusa algo lança um erro em português.
//
// Princípios: o atendimento é pedagógico, não clínico (o ponto de partida é o estudo de caso,
// não o laudo); o Kuida nunca sugere diagnóstico nem orienta tratamento; cuidado de saúde só
// segue o que o médico da criança escreveu e a família autorizou.
import { DEMO_TODAY } from "./depoimentos";
import { visibleMeetings, type Actor } from "./meetings";
import {
  MEDICAL_DOC_LABEL,
  PEI_AREA_LABEL,
  type Alert_,
  type AssessmentAdaptation,
  type CaseParticipant,
  type CaseStudyStepId,
  type DB,
  type EmergencyPlan,
  type FoodCare,
  type HealthCare,
  type HealthLeave,
  type HealthLeaveKind,
  type InclusionPlan,
  type InclusionSupports,
  type LegalChecklistMark,
  type MedicalDocKind,
  type MedicalDocument,
  type PeiArea,
  type PeiGoal,
  type PeiVersion,
  type Record_,
  type SchoolMedication,
  type Student,
  type SupportField,
} from "./types";

export const INCLUSION_PRINCIPLES = [
  "O atendimento é pedagógico, não clínico. Não se exige laudo: o ponto de partida é o estudo de caso (Decreto 12.686/2025, art. 11; Nota Técnica MEC 04/2014). Laudo, quando a família quiser entregar, é documento anexo.",
  "O Kuida nunca sugere diagnóstico e nunca orienta tratamento ou remédio. Cuidado de saúde só segue o que o médico da criança escreveu e a família autorizou.",
  "Sem rótulos: aqui se fala em estudante com plano de inclusão, nunca na condição da criança.",
];

export const NO_EXTRA_FEE = "Não pode haver cobrança adicional na mensalidade por esses apoios (LBI, art. 28, §1º).";
export const SCHOOL_DOES_NOT_DIAGNOSE = "A escola não diagnostica. Dúvidas sobre saúde: fale com a família.";
export const NO_MEDICATION_WITHOUT_PAPERS = "Sem receita e autorização, a escola não medica; ligue para a família.";
export const FOOD_EVENTS_WARNING = "Antes de festas, passeios e materiais com alimento, confira as restrições e avise a família.";
export const EXAMPLE_NOTICE = "Exemplo — substituir pelo plano do médico da criança";
export const DIAGNOSIS_HINT = "Descreva o que observou (ex.: cobre os ouvidos quando o sinal toca)";
export const GOAL_STALE_DAYS = 30;
export const EXPIRING_DAYS = 30;
export const STEP_MIN = 10;

export const INCLUSION_MSG = {
  noAccess: "Você não acompanha este estudante.",
  onlyManagers: "Só a coordenação e a direção alteram o plano de inclusão e os cuidados de saúde.",
  onlyDocs: "Os documentos médicos ficam só com a coordenação e a direção.",
  notFound: "Estudante não encontrado.",
  noPlan: "Este estudante ainda não tem plano de inclusão.",
  planExists: "Este estudante já tem um plano de inclusão.",
  familyRequired: "O estudo de caso só é concluído com a participação da família.",
  stepsRequired: "Preencha as quatro etapas do estudo de caso antes de concluir.",
  caseStudyFirst: "Conclua o estudo de caso antes de escrever o PEI/PAEE.",
  goalRequired: "Inclua pelo menos uma meta.",
  goalIncomplete: "Cada meta precisa de objetivo observável, estratégias, quem faz, como acompanhar e data de revisão.",
  noVersion: "Ainda não há PEI/PAEE para liberar.",
  goalNotInPlan: "Esta meta não faz parte do plano de inclusão vigente do estudante.",
  diagnosis: `${DIAGNOSIS_HINT}. Hipótese de diagnóstico não entra no Kuida.`,
  consentRequired: "Registre o consentimento da família antes de guardar dados de saúde (LGPD, art. 11 e art. 14).",
  conditionRequired: "Escreva a condição com as palavras da família.",
  noCare: "Este estudante não tem cuidados de saúde registrados.",
  docIncomplete: "Informe o título e o nome do arquivo do documento.",
  docValidity: "Informe a data de validade do documento do médico.",
  emergencyNeedsDoc: "O plano de emergência precisa do relatório ou do plano do médico anexado.",
  emergencyIncomplete: "Preencha os sinais de alerta, o que fazer e quem ligar.",
  medIncomplete: "Informe nome, dose, horário, via e onde a medicação fica guardada.",
  prescriptionRequired: "Anexe a receita do médico (com validade) antes de vincular à medicação.",
  medNotFound: "Medicação não encontrada.",
  cannotAdminister: "Só a professora da turma, a coordenação ou a direção registram a administração.",
  noPrescription: NO_MEDICATION_WITHOUT_PAPERS,
  leaveInvalid: "Informe o período do afastamento e o plano de atividades combinado.",
  reviewNote: "Escreva o que foi revisto (pelo menos 10 caracteres).",
  checklistNotFound: "Item do checklist não encontrado.",
};

export const prescriptionExpiredMsg = (validUntil: string) =>
  `A receita venceu em ${formatInclusionDay(validUntil)}. A escola não medica com receita vencida; ligue para a família.`;

export const CASE_STUDY_STEPS: { id: CaseStudyStepId; title: string; guide: string[] }[] = [
  {
    id: "demandas",
    title: "Demandas e barreiras observadas",
    guide: ["O que a criança faz, e em que situações, que mostra uma demanda de apoio?", "Que barreiras aparecem no dia a dia (espaço, material, comunicação, atitude)?"],
  },
  {
    id: "analise",
    title: "Análise das barreiras e do contexto escolar",
    guide: ["O que na rotina, na sala ou na proposta dificulta a participação?", "O que a escola já tentou e o que aconteceu?"],
  },
  {
    id: "potencialidades",
    title: "Potencialidades e demandas de apoio",
    guide: ["Do que a criança gosta e o que já faz bem?", "Em que momentos precisa de apoio, e de que tipo?"],
  },
  {
    id: "estrategias",
    title: "Estratégias e recursos de acessibilidade",
    guide: ["Que estratégias e recursos a escola vai oferecer?", "Quem faz o quê, e a partir de quando?"],
  },
];

export const LEGAL_CHECKLIST: { id: string; text: string; source: string }[] = [
  { id: "matricula", text: "Matrícula nunca recusada por deficiência", source: "Lei 12.764/2012, art. 7º" },
  { id: "cobranca", text: "Sem cobrança adicional na mensalidade pelos apoios", source: "LBI, art. 28, §1º" },
  { id: "estudo_pei", text: "Estudo de caso e PEI/PAEE para cada estudante do público da educação especial", source: "Decreto 12.686/2025, arts. 11 e 12" },
  { id: "adaptacoes", text: "Adaptações razoáveis oferecidas", source: "LBI, arts. 27 e 28" },
  { id: "apoio", text: "Profissional de apoio escolar quando o estudo de caso indicar", source: "Decreto 12.686/2025, art. 14" },
  { id: "aprendizagem", text: "Acompanhamento para dislexia, TDAH e outros transtornos de aprendizagem", source: "Lei 14.254/2021" },
  { id: "primeiros_socorros", text: "Equipe capacitada em primeiros socorros neste ano e kit disponível", source: "Lei 13.722/2018 (Lei Lucas)" },
  { id: "medicacao", text: "Protocolo de medicação na escola", source: "SBP – medicamentos na escola" },
  { id: "lgpd", text: "Consentimento da família para dados de saúde", source: "LGPD, art. 11 e art. 14" },
];

// ---------- utilidades ----------

function fail(msg: string): never {
  throw new Error(msg);
}

const p2 = (n: number) => String(n).padStart(2, "0");
const dayOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const stamp = (d: Date) => `${dayOf(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + n));
}

export const formatInclusionDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function plain(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const isManager = (a: Pick<Actor, "role">) => a.role === "direcao" || a.role === "coordenacao";

function actorName(db: Pick<DB, "teachers" | "psychologist">, a: Actor) {
  if (a.role === "psicologa") return db.psychologist.name;
  return db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola";
}

function log(db: DB, a: Actor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-inc-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: actorName(db, a),
    role: a.role,
    what,
  });
}

function studentOf(db: Pick<DB, "students">, studentId: string): Student {
  return db.students.find((s) => s.id === studentId) ?? fail(INCLUSION_MSG.notFound);
}

function teaches(db: Pick<DB, "classes" | "students">, a: Actor, studentId: string) {
  const st = db.students.find((s) => s.id === studentId);
  const k = db.classes.find((c) => c.id === st?.klassId);
  return a.role === "professora" && !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

const planOf = (db: Pick<DB, "inclusionPlans">, studentId: string) => db.inclusionPlans.find((p) => p.studentId === studentId);
const careOf = (db: Pick<DB, "healthCares">, studentId: string) => db.healthCares.find((c) => c.studentId === studentId);
export const currentVersion = (plan: Pick<InclusionPlan, "versions">) => plan.versions.find((v) => v.status === "vigente") ?? null;

// ---------- quem vê ----------

/**
 * Direção, coordenação, psicóloga escolar e as professoras da turma. Outras professoras e a
 * família nunca. Banco real: política de acesso (RLS) em `inclusao_*` e `saude_*`.
 */
export function canSeeInclusion(db: Pick<DB, "classes" | "students">, a: Actor, studentId: string) {
  if (!db.students.some((s) => s.id === studentId)) return false;
  if (isManager(a) || a.role === "psicologa") return true;
  return teaches(db, a, studentId);
}

/** Documentos médicos anexos: só coordenação e direção. Banco real: RLS em `saude_documentos`. */
export const canSeeMedicalDocuments = (a: Pick<Actor, "role">) => isManager(a);

export const canManageInclusion = (a: Pick<Actor, "role">) => isManager(a);

function mustSee(db: DB, a: Actor, studentId: string) {
  studentOf(db, studentId);
  if (!canSeeInclusion(db, a, studentId)) fail(INCLUSION_MSG.noAccess);
}

function mustManage(db: DB, a: Actor, studentId: string) {
  studentOf(db, studentId);
  if (!canManageInclusion(a)) fail(INCLUSION_MSG.onlyManagers);
}

/** Selos discretos da ficha e da lista: só dizem que existe plano e/ou cuidado, nunca a condição. */
export function inclusionBadges(db: DB, a: Actor, studentId: string) {
  if (!canSeeInclusion(db, a, studentId)) return { plan: false, health: false };
  return { plan: !!planOf(db, studentId), health: !!careOf(db, studentId) };
}

// ---------- Guardião ----------

const DIAGNOSIS_WORDS = [
  "autis", "tdah", "hiperativ", "deficit de atencao", "dislex", "discalcul", "transtorno", "sindrome",
  "diagnostic", "asperger", "espectro", "bipolar", "depress", "retardo", "esquizo", "superdotad",
];
const DIAGNOSIS_RE = [/\btea\b/, /\btod\b/, /\btoc\b/];

/**
 * Hipótese de diagnóstico não entra em registro nem em áudio da rodada.
 * Devolve a orientação para a professora, ou null quando o texto pode seguir.
 * Banco real: o n8n confere o texto antes do INSERT em `registros` e `mensagens`.
 */
export function diagnosisGuard(text: string): string | null {
  const t = plain(text);
  const hit = DIAGNOSIS_WORDS.some((w) => t.includes(w)) || DIAGNOSIS_RE.some((re) => re.test(t));
  return hit ? INCLUSION_MSG.diagnosis : null;
}

const CRISIS_WORDS = [
  "convuls", "desmai", "falta de ar", "crise de asma", "crise asmatica", "crise epilep", "hipoglicemi",
  "anafila", "reacao alergica", "perdeu a consciencia", "ficou desacordad", "labios roxos", "labios arroxeados",
  "chiado no peito", "inchaco no rosto", "inchou o rosto", "inchou a boca",
];

/** Trecho do texto que menciona uma crise de saúde, ou null. */
export function healthCrisisMention(text: string): string | null {
  const t = plain(text);
  const word = CRISIS_WORDS.find((w) => t.includes(w));
  if (!word) return null;
  const sentence = text.split(/(?<=[.!?;])\s+|\n+/).find((s) => plain(s).includes(word)) ?? text;
  return sentence.trim().slice(0, 200);
}

export const CRISIS_ALERT_RULE = "crise_saude" as const;

/**
 * Menção de crise de saúde num registro abre um alerta para a coordenação.
 * Banco real: gatilho em `registros` que insere em `alertas` com destinatário "coordenacao".
 */
export function openHealthCrisisAlert(db: DB, studentId: string, text: string, at: Date): Alert_ | null {
  const excerpt = healthCrisisMention(text);
  if (!excerpt) return null;
  const student = studentOf(db, studentId);
  const today = dayOf(at);
  const open = db.alerts.find((x) => x.studentId === studentId && x.rule === CRISIS_ALERT_RULE && x.status === "aberto" && x.createdAt === today);
  if (open) return open;
  const alert: Alert_ = {
    id: `alt-saude-${studentId}-${at.getTime()}`,
    studentId,
    rule: CRISIS_ALERT_RULE,
    reason: `O registro de ${formatInclusionDay(today)} sobre ${student.name} menciona uma possível crise de saúde: “${excerpt}”.`,
    suggestedAction: "Converse com a professora sobre o que aconteceu, confira se o cartão de emergência foi seguido e avise a família.",
    createdAt: today,
    status: "aberto",
    onlyFor: "coordenacao",
  };
  db.alerts.unshift(alert);
  return alert;
}

// ---------- plano de inclusão: estudo de caso ----------

const emptySteps = (): Record<CaseStudyStepId, string> => ({ demandas: "", analise: "", potencialidades: "", estrategias: "" });

export const emptySupports = (): InclusionSupports => ({
  supportProfessional: { needed: false, fields: [] },
  curriculum: "",
  assessment: [],
  material: "",
  environment: "",
  assistiveTech: "",
});

/** Banco real: INSERT em `inclusao_planos` — começa pelo estudo de caso, sem exigir laudo. */
export function startInclusionPlan(db: DB, a: Actor, studentId: string, at: Date): InclusionPlan {
  mustManage(db, a, studentId);
  if (planOf(db, studentId)) fail(INCLUSION_MSG.planExists);
  const plan: InclusionPlan = {
    id: `inc-${studentId}`,
    studentId,
    caseStudy: { steps: emptySteps(), participants: [] },
    versions: [],
    supports: emptySupports(),
    reviews: [],
    createdAt: stamp(at),
    updatedAt: stamp(at),
  };
  db.inclusionPlans.push(plan);
  log(db, a, at, `Iniciou o estudo de caso de ${studentOf(db, studentId).name}`);
  return plan;
}

function mustPlan(db: DB, studentId: string): InclusionPlan {
  return planOf(db, studentId) ?? fail(INCLUSION_MSG.noPlan);
}

export interface CaseStudyInput {
  steps: Record<CaseStudyStepId, string>;
  participants: CaseParticipant[];
}

function writeCaseStudy(plan: InclusionPlan, input: CaseStudyInput) {
  CASE_STUDY_STEPS.forEach((s) => {
    plan.caseStudy.steps[s.id] = (input.steps[s.id] ?? "").trim();
  });
  plan.caseStudy.participants = [...new Set(input.participants)];
}

/** Banco real: UPDATE em `inclusao_estudos_de_caso`. */
export function saveCaseStudy(db: DB, a: Actor, studentId: string, input: CaseStudyInput, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  writeCaseStudy(plan, input);
  plan.updatedAt = stamp(at);
  log(db, a, at, `Atualizou o estudo de caso de ${studentOf(db, studentId).name}`);
  return plan;
}

/** Banco real: `concluir_estudo_de_caso(plano)` — recusa sem a família entre os participantes. */
export function concludeCaseStudy(db: DB, a: Actor, studentId: string, input: CaseStudyInput, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  if (!input.participants.includes("familia")) fail(INCLUSION_MSG.familyRequired);
  if (CASE_STUDY_STEPS.some((s) => (input.steps[s.id] ?? "").trim().length < STEP_MIN)) fail(INCLUSION_MSG.stepsRequired);
  writeCaseStudy(plan, input);
  plan.caseStudy.concludedAt = stamp(at);
  plan.caseStudy.concludedBy = actorName(db, a);
  plan.updatedAt = stamp(at);
  log(db, a, at, `Concluiu o estudo de caso de ${studentOf(db, studentId).name}`);
  return plan;
}

// ---------- plano de inclusão: PEI / PAEE ----------

export type PeiGoalInput = Omit<PeiGoal, "id"> & { id?: string };

export interface PeiInput {
  kind: "PEI" | "PAEE";
  goals: PeiGoalInput[];
  agreements: string;
}

/**
 * Salvar o documento sempre cria uma versão nova; a anterior fica guardada como "substituída".
 * Banco real: `salvar_pei(plano, dados)` — INSERT em `inclusao_documentos`, nunca UPDATE.
 */
export function savePei(db: DB, a: Actor, studentId: string, input: PeiInput, at: Date): PeiVersion {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  if (!plan.caseStudy.concludedAt) fail(INCLUSION_MSG.caseStudyFirst);
  if (!input.goals.length) fail(INCLUSION_MSG.goalRequired);
  const goals = input.goals.map((g, i): PeiGoal => {
    const objective = g.objective.trim();
    if (!objective || !g.strategies.trim() || !g.who.trim() || !g.howToTrack.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(g.reviewDate)) fail(INCLUSION_MSG.goalIncomplete);
    if (diagnosisGuard(objective)) fail(INCLUSION_MSG.diagnosis);
    return {
      id: g.id ?? `meta-${studentId}-${at.getTime()}-${i + 1}`,
      area: g.area,
      ...(g.area === "aprendizagem" && g.component?.trim() ? { component: g.component.trim() } : {}),
      objective,
      strategies: g.strategies.trim(),
      resources: g.resources.trim(),
      who: g.who.trim(),
      howToTrack: g.howToTrack.trim(),
      reviewDate: g.reviewDate,
    };
  });
  plan.versions.forEach((v) => (v.status = "substituida"));
  const version: PeiVersion = {
    version: plan.versions.reduce((m, v) => Math.max(m, v.version), 0) + 1,
    kind: input.kind,
    goals,
    agreements: input.agreements.trim(),
    createdAt: stamp(at),
    createdBy: actorName(db, a),
    status: "vigente",
  };
  plan.versions.push(version);
  plan.updatedAt = stamp(at);
  log(db, a, at, `Salvou a versão ${version.version} do ${version.kind} de ${studentOf(db, studentId).name}`);
  return version;
}

// ---------- versão para a família ----------

export interface FamilyPeiView {
  kind: "PEI" | "PAEE";
  version: number;
  releasedAt: string;
  goals: { area: string; objective: string; reviewDate: string }[];
  agreements: string;
}

/**
 * O que a família vê: só metas e combinados da versão que a coordenação liberou. O estudo de
 * caso, as estratégias internas e as versões não liberadas nunca saem daqui.
 * Banco real: parte de `familia_painel(aluno)`.
 */
export function familyPeiView(db: Pick<DB, "inclusionPlans">, studentId: string): FamilyPeiView | null {
  const plan = planOf(db, studentId);
  const released = plan?.versions.find((v) => v.version === plan.familyRelease?.version);
  if (!plan?.familyRelease || !released) return null;
  return {
    kind: released.kind,
    version: released.version,
    releasedAt: plan.familyRelease.at,
    goals: released.goals.map((g) => ({
      area: g.area === "aprendizagem" && g.component ? `${PEI_AREA_LABEL[g.area]} · ${g.component}` : PEI_AREA_LABEL[g.area],
      objective: g.objective,
      reviewDate: g.reviewDate,
    })),
    agreements: released.agreements,
  };
}

/** Banco real: `liberar_pei_para_familia(plano)` — só coordenação e direção. */
export function releasePeiToFamily(db: DB, a: Actor, studentId: string, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  const current = currentVersion(plan) ?? fail(INCLUSION_MSG.noVersion);
  plan.familyRelease = { version: current.version, by: actorName(db, a), byId: a.userId, at: stamp(at) };
  const what = `Liberou para a família a versão ${current.version} do ${current.kind} de ${studentOf(db, studentId).name}`;
  log(db, a, at, what);
  return what;
}

export function withdrawPeiFromFamily(db: DB, a: Actor, studentId: string, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  delete plan.familyRelease;
  const what = `Recolheu a versão para a família do plano de inclusão de ${studentOf(db, studentId).name}`;
  log(db, a, at, what);
  return what;
}

// ---------- apoios e adaptações razoáveis ----------

export interface SupportsInput {
  supportProfessional: { needed: boolean; fields: SupportField[]; assignedName?: string };
  curriculum: string;
  assessment: AssessmentAdaptation[];
  material: string;
  environment: string;
  assistiveTech: string;
}

/** Banco real: UPDATE em `inclusao_apoios`. */
export function saveSupports(db: DB, a: Actor, studentId: string, input: SupportsInput, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  const needed = input.supportProfessional.needed;
  const assignedName = input.supportProfessional.assignedName?.trim();
  plan.supports = {
    ...plan.supports,
    supportProfessional: {
      needed,
      fields: needed ? [...new Set(input.supportProfessional.fields)] : [],
      ...(needed && assignedName ? { assignedName } : {}),
    },
    curriculum: input.curriculum.trim(),
    assessment: [...new Set(input.assessment)],
    material: input.material.trim(),
    environment: input.environment.trim(),
    assistiveTech: input.assistiveTech.trim(),
    savedAt: stamp(at),
  };
  plan.updatedAt = stamp(at);
  log(db, a, at, `Atualizou os apoios e adaptações de ${studentOf(db, studentId).name}`);
  return plan.supports;
}

/**
 * "Gerar parecer": texto simples para a coordenação assinar, autorizando o dispositivo digital
 * como tecnologia assistiva (Decreto 12.686/2025, art. 12, §4º).
 */
export function generateDeviceOpinion(db: DB, a: Actor, studentId: string, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  const student = studentOf(db, studentId);
  const klass = db.classes.find((k) => k.id === student.klassId);
  const current = currentVersion(plan);
  const basis = current ? `no estudo de caso e no ${current.kind} (versão ${current.version})` : "no estudo de caso";
  const purpose = plan.supports.assistiveTech || "apoio à comunicação e ao acesso às atividades da turma";
  const text = [
    "PARECER PEDAGÓGICO — USO DE DISPOSITIVO DIGITAL",
    `Estudante: ${student.name} · ${klass?.name ?? ""}`,
    `Com base ${basis}, a coordenação pedagógica da ${db.school.name} autoriza o uso de dispositivo digital por ${student.name.split(" ")[0]} em sala de aula, como recurso de tecnologia assistiva e de acessibilidade, nos termos do Decreto 12.686/2025, art. 12, §4º.`,
    `Finalidade: ${purpose}.`,
    "Uso: nas atividades previstas no plano, com acompanhamento da professora da turma.",
    "Este parecer é pedagógico: não depende de laudo e não gera cobrança adicional (LBI, art. 28, §1º).",
    `${db.school.city}, ${formatInclusionDay(dayOf(at))}.`,
    "______________________________\nCoordenação pedagógica",
  ].join("\n\n");
  plan.supports.deviceOpinion = { text, generatedBy: actorName(db, a), generatedAt: stamp(at) };
  log(db, a, at, `Gerou o parecer pedagógico de dispositivo digital de ${student.name}`);
  return plan.supports.deviceOpinion;
}

/** A assinatura do parecer é da coordenação. */
export function signDeviceOpinion(db: DB, a: Actor, studentId: string, at: Date) {
  studentOf(db, studentId);
  if (a.role !== "coordenacao") fail("O parecer é assinado pela coordenação.");
  const opinion = mustPlan(db, studentId).supports.deviceOpinion ?? fail("Gere o parecer antes de assinar.");
  opinion.signedBy = actorName(db, a);
  opinion.signedAt = stamp(at);
  log(db, a, at, `Assinou o parecer pedagógico de dispositivo digital de ${studentOf(db, studentId).name}`);
}

// ---------- acompanhamento ----------

/** Registro de revisão do plano. Para mudar metas ou datas, edite o PEI (gera versão nova). */
export function addInclusionReview(db: DB, a: Actor, studentId: string, note: string, at: Date) {
  mustManage(db, a, studentId);
  const plan = mustPlan(db, studentId);
  if (note.trim().length < 10) fail(INCLUSION_MSG.reviewNote);
  const review = { id: `rev-${studentId}-${at.getTime()}`, date: dayOf(at), note: note.trim(), by: actorName(db, a) };
  plan.reviews.push(review);
  plan.updatedAt = stamp(at);
  log(db, a, at, `Registrou uma revisão do plano de inclusão de ${studentOf(db, studentId).name}`);
  return review;
}

/** Metas que a professora pode marcar num registro ou num áudio da rodada. */
export function goalsForRecord(db: DB, a: Actor, studentId: string) {
  if (!canSeeInclusion(db, a, studentId)) return [];
  const plan = planOf(db, studentId);
  const current = plan ? currentVersion(plan) : null;
  return (current?.goals ?? []).map((g) => ({ id: g.id, label: `${PEI_AREA_LABEL[g.area]}: ${g.objective}` }));
}

/** Confere se um registro da trilha "Plano de inclusão" pode ser salvo. Lança quando não pode. */
export function checkInclusionRecord(db: DB, a: Actor, studentId: string, goalId?: string) {
  mustSee(db, a, studentId);
  const plan = mustPlan(db, studentId);
  if (goalId && !currentVersion(plan)?.goals.some((g) => g.id === goalId)) fail(INCLUSION_MSG.goalNotInPlan);
}

export interface InclusionTimelineItem {
  id: string;
  /** yyyy-mm-dd */
  date: string;
  kind: "registro" | "audio" | "revisao" | "reuniao" | "versao";
  title: string;
  text: string;
  goal?: string;
  meetingId?: string;
}

function goalLabel(plan: InclusionPlan, goalId?: string) {
  if (!goalId) return undefined;
  for (const v of plan.versions) {
    const g = v.goals.find((x) => x.id === goalId);
    if (g) return `${PEI_AREA_LABEL[g.area]}: ${g.objective}`;
  }
  return undefined;
}

function timelineOf(db: DB, a: Actor, plan: InclusionPlan): InclusionTimelineItem[] {
  const teacherName = (id: string) => db.teachers.find((t) => t.id === id)?.name ?? "Professora";
  const items: InclusionTimelineItem[] = [];
  db.records
    .filter((r) => r.studentId === plan.studentId && (r.track === "inclusao" || r.inclusionGoalId))
    .forEach((r) => items.push({ id: r.id, date: r.date, kind: "registro", title: `Registro de ${teacherName(r.teacherId)}`, text: r.text, goal: goalLabel(plan, r.inclusionGoalId) }));
  db.audioSubmissions
    .filter((s) => s.studentId === plan.studentId && s.inclusionGoalId)
    .forEach((s) => items.push({
      id: s.id,
      date: s.at.slice(0, 10),
      kind: "audio",
      title: `${s.kind === "audio" ? "Áudio" : "Relato"} da rodada de ${teacherName(s.teacherId)}`,
      text: s.kind === "audio" ? `Áudio de ${s.durationSec ?? 0} segundos, aguardando a transcrição.` : (s.text ?? ""),
      goal: goalLabel(plan, s.inclusionGoalId),
    }));
  plan.reviews.forEach((r) => items.push({ id: r.id, date: r.date, kind: "revisao", title: `Revisão registrada por ${r.by}`, text: r.note }));
  plan.versions.forEach((v) => items.push({ id: `versao-${v.version}`, date: v.createdAt.slice(0, 10), kind: "versao", title: `${v.kind} — versão ${v.version}`, text: `Salva por ${v.createdBy}, com ${v.goals.length} ${v.goals.length === 1 ? "meta" : "metas"}.` }));
  // reuniões: só as que este perfil já pode ver em Reuniões com a família
  visibleMeetings(db, a)
    .filter((m) => m.studentId === plan.studentId && m.status !== "cancelada")
    .forEach((m) => items.push({ id: m.id, date: m.scheduledAt.slice(0, 10), kind: "reuniao", title: "Reunião com a família", text: m.subject, meetingId: m.id }));
  return items.sort((x, y) => y.date.localeCompare(x.date));
}

/** Menor data de revisão entre as metas vigentes. */
export function nextReviewDate(plan: Pick<InclusionPlan, "versions">): string | null {
  const dates = (currentVersion(plan)?.goals ?? []).map((g) => g.reviewDate).sort();
  return dates[0] ?? null;
}

/** Lembrete automático: aparece quando a data de revisão chega. */
export function reviewReminder(plan: Pick<InclusionPlan, "versions">, today: string): string | null {
  const next = nextReviewDate(plan);
  if (!next || next > today) return null;
  return next === today
    ? "A revisão do plano está marcada para hoje. Agende a conversa com a família."
    : `A revisão do plano estava marcada para ${formatInclusionDay(next)}. Agende a revisão com a família e atualize as metas.`;
}

/** Cada registro ou áudio da professora ligado a uma meta: (meta, dia). Base de todo acompanhamento de meta. */
function goalFollowUpDays(db: Pick<DB, "records" | "audioSubmissions">, studentId: string): { goalId: string; date: string }[] {
  return [
    ...db.records.flatMap((r) => (r.studentId === studentId && r.inclusionGoalId ? [{ goalId: r.inclusionGoalId, date: r.date.slice(0, 10) }] : [])),
    ...db.audioSubmissions.flatMap((s) => (s.studentId === studentId && s.inclusionGoalId ? [{ goalId: s.inclusionGoalId, date: s.at.slice(0, 10) }] : [])),
  ];
}

/** Metas vigentes sem registro nem áudio ligado a elas nos últimos 30 dias. */
export function goalsWithoutRecentRecord(db: Pick<DB, "records" | "audioSubmissions">, plan: InclusionPlan, today: string): PeiGoal[] {
  const since = addDays(today, -GOAL_STALE_DAYS);
  const recent = new Set(goalFollowUpDays(db, plan.studentId).filter((f) => f.date > since).map((f) => f.goalId));
  return (currentVersion(plan)?.goals ?? []).filter((g) => !recent.has(g.id));
}

export interface GoalFollowUp {
  goalId: string;
  /** quantos registros e áudios da professora foram ligados à meta no intervalo */
  count: number;
  /** dia do mais recente, yyyy-mm-dd */
  last: string | null;
}

/** Acompanhamentos de cada meta num intervalo de dias (os mesmos itens da linha do tempo do plano). */
export function goalFollowUps(db: Pick<DB, "records" | "audioSubmissions">, studentId: string, goalIds: string[], from: string, to: string): GoalFollowUp[] {
  const inside = goalFollowUpDays(db, studentId).filter((f) => f.date >= from && f.date <= to);
  return goalIds.map((goalId) => {
    const days = inside.filter((f) => f.goalId === goalId).map((f) => f.date).sort();
    return { goalId, count: days.length, last: days[days.length - 1] ?? null };
  });
}

export interface FamilyGoalRow {
  area: string;
  objective: string;
  reviewDate: string;
  current: { count: number; last: string | null };
  previous: { count: number } | null;
}

/**
 * Evolução das metas do jeito que a família vê: só as metas da versão que a coordenação liberou,
 * com QUANTAS vezes a professora acompanhou cada uma no período. O texto dos registros de apoio,
 * as estratégias e o estudo de caso nunca saem daqui.
 * Banco real: parte de `familia_comparativo(...)`.
 */
export function familyGoalEvolution(
  db: Pick<DB, "inclusionPlans" | "records" | "audioSubmissions">,
  studentId: string,
  period: { from: string; to: string },
  previous: { from: string; to: string } | null,
): FamilyGoalRow[] {
  const plan = planOf(db, studentId);
  const released = plan?.versions.find((v) => v.version === plan.familyRelease?.version);
  if (!plan?.familyRelease || !released) return [];
  const ids = released.goals.map((g) => g.id);
  const cur = goalFollowUps(db, studentId, ids, period.from, period.to);
  const prev = previous ? goalFollowUps(db, studentId, ids, previous.from, previous.to) : null;
  return released.goals.map((g, i) => ({
    area: g.area === "aprendizagem" && g.component ? `${PEI_AREA_LABEL[g.area]} · ${g.component}` : PEI_AREA_LABEL[g.area],
    objective: g.objective,
    reviewDate: g.reviewDate,
    current: { count: cur[i]?.count ?? 0, last: cur[i]?.last ?? null },
    previous: prev ? { count: prev[i]?.count ?? 0 } : null,
  }));
}

export function planPhase(plan: InclusionPlan, today: string): string {
  const current = currentVersion(plan);
  if (!plan.caseStudy.concludedAt) return "Estudo de caso em andamento";
  if (!current) return "Estudo de caso concluído; falta o PEI/PAEE";
  const next = nextReviewDate(plan);
  return next && next < today ? `${current.kind} com revisão atrasada` : `${current.kind} vigente (versão ${current.version})`;
}

export interface InclusionPlanView {
  plan: InclusionPlan;
  current: PeiVersion | null;
  phase: string;
  /** estudo de caso, PEI/PAEE, apoios, acompanhamento */
  stepsDone: [boolean, boolean, boolean, boolean];
  nextReview: string | null;
  reminder: string | null;
  timeline: InclusionTimelineItem[];
  /** exatamente o que o Portal da Família mostra; null = nada liberado */
  familyVersion: FamilyPeiView | null;
  canManage: boolean;
}

export interface MedicationView extends SchoolMedication {
  prescriptionValidUntil: string | null;
  /** por que "Registrar administração" está bloqueado; null = pode registrar */
  block: string | null;
}

export interface EmergencyCard {
  studentId: string;
  studentName: string;
  klassName: string;
  isExample: boolean;
  warningSigns: string[];
  steps: string[];
  dontDo: string[];
  rescueMedication: string;
  rescueLocation: string;
  contacts: { label: string; phone: string }[];
  /** validade do documento do médico de onde o plano foi copiado */
  validUntil: string | null;
  expired: boolean;
}

export interface HealthCareView {
  studentId: string;
  conditionByFamily: string;
  familyConsentAt: string | null;
  /** null para quem não é coordenação nem direção */
  documents: MedicalDocument[] | null;
  emergencyPlan: EmergencyPlan | null;
  emergencyCard: EmergencyCard | null;
  medications: MedicationView[];
  food: FoodCare | null;
  leaves: HealthLeave[];
  emergencyNotices: { at: string; by: string }[];
  canManage: boolean;
  canAdminister: boolean;
}

export interface InclusionView {
  plan: InclusionPlanView | null;
  health: HealthCareView | null;
  canManage: boolean;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function planView(db: DB, a: Actor, plan: InclusionPlan, today: string): InclusionPlanView {
  const timeline = timelineOf(db, a, plan);
  const current = currentVersion(plan);
  return {
    plan: clone(plan),
    current: current ? clone(current) : null,
    phase: planPhase(plan, today),
    stepsDone: [!!plan.caseStudy.concludedAt, !!current, !!plan.supports.savedAt, timeline.some((i) => i.kind !== "versao")],
    nextReview: nextReviewDate(plan),
    reminder: reviewReminder(plan, today),
    timeline,
    familyVersion: familyPeiView(db, plan.studentId),
    canManage: canManageInclusion(a),
  };
}

// ---------- cuidados de saúde ----------

function prescriptionOf(care: HealthCare, med: SchoolMedication) {
  return care.documents.find((d) => d.id === med.prescriptionDocId && d.kind === "prescricao");
}

/** Por que a administração não pode ser registrada — ou null quando pode. */
export function administrationBlock(care: HealthCare, med: SchoolMedication, today: string): string | null {
  const prescription = prescriptionOf(care, med);
  if (!prescription || !med.authorization?.signedAt || !med.authorization.guardianName.trim()) return INCLUSION_MSG.noPrescription;
  if (!prescription.validUntil || prescription.validUntil < today) return prescriptionExpiredMsg(prescription.validUntil ?? today);
  return null;
}

function cardOf(db: DB, care: HealthCare, today: string): EmergencyCard | null {
  const plan = care.emergencyPlan;
  if (!plan) return null;
  const student = studentOf(db, care.studentId);
  const validUntil = care.documents.find((d) => d.id === plan.documentId)?.validUntil ?? null;
  return {
    studentId: student.id,
    studentName: student.name,
    klassName: db.classes.find((k) => k.id === student.klassId)?.name ?? "",
    isExample: !!plan.isExample,
    warningSigns: plan.warningSigns,
    steps: plan.steps,
    dontDo: plan.dontDo,
    rescueMedication: plan.rescueMedication,
    rescueLocation: plan.rescueLocation,
    contacts: plan.contacts,
    validUntil,
    expired: !!validUntil && validUntil < today,
  };
}

function healthView(db: DB, a: Actor, care: HealthCare, today: string): HealthCareView {
  const c = clone(care);
  return {
    studentId: c.studentId,
    conditionByFamily: c.conditionByFamily,
    familyConsentAt: c.familyConsentAt ?? null,
    documents: canSeeMedicalDocuments(a) ? c.documents : null,
    emergencyPlan: c.emergencyPlan ?? null,
    emergencyCard: cardOf(db, c, today),
    medications: c.medications.map((m) => ({ ...m, prescriptionValidUntil: prescriptionOf(c, m)?.validUntil ?? null, block: administrationBlock(c, m, today) })),
    food: c.food ?? null,
    leaves: c.leaves,
    emergencyNotices: c.emergencyNotices,
    canManage: canManageInclusion(a),
    canAdminister: canAdminister(db, a, c.studentId),
  };
}

/** O módulo de um estudante, já recortado para o perfil. null = este perfil não vê. */
export function inclusionOf(db: DB, a: Actor, studentId: string, at: Date): InclusionView | null {
  if (!canSeeInclusion(db, a, studentId)) return null;
  const today = dayOf(at);
  const plan = planOf(db, studentId);
  const care = careOf(db, studentId);
  return {
    plan: plan ? planView(db, a, plan, today) : null,
    health: care ? healthView(db, a, care, today) : null,
    canManage: canManageInclusion(a),
  };
}

/** Toda leitura entra no histórico de acessos. Banco real: INSERT em `historico_acesso`. */
export function logInclusionOpened(db: DB, a: Actor, studentId: string, at: Date) {
  if (!canSeeInclusion(db, a, studentId)) return;
  log(db, a, at, `Abriu Inclusão e cuidados de ${studentOf(db, studentId).name}`);
}

export function logMedicalDocumentOpened(db: DB, a: Actor, studentId: string, documentId: string, at: Date) {
  if (!canSeeMedicalDocuments(a)) fail(INCLUSION_MSG.onlyDocs);
  const doc = careOf(db, studentId)?.documents.find((d) => d.id === documentId);
  if (!doc) return;
  log(db, a, at, `Abriu o documento médico “${doc.title}” de ${studentOf(db, studentId).name}`);
}

/** Cartão de emergência de um estudante, para quem o acompanha. */
export function emergencyCardOf(db: DB, a: Actor, studentId: string, at: Date): EmergencyCard | null {
  if (!canSeeInclusion(db, a, studentId)) return null;
  const care = careOf(db, studentId);
  return care ? cardOf(db, care, dayOf(at)) : null;
}

/** Cartões de emergência da turma — o topo da Rodada de áudios. Em ordem alfabética. */
export function emergencyCardsOfClass(db: DB, a: Actor, klassId: string, at: Date): EmergencyCard[] {
  return db.students
    .filter((s) => s.klassId === klassId)
    .flatMap((s) => {
      const card = emergencyCardOf(db, a, s.id, at);
      return card ? [card] : [];
    })
    .sort((x, y) => x.studentName.localeCompare(y.studentName, "pt-BR"));
}

function ensureCare(db: DB, studentId: string, at: Date): HealthCare {
  let care = careOf(db, studentId);
  if (!care) {
    care = { id: `saude-${studentId}`, studentId, conditionByFamily: "", documents: [], medications: [], leaves: [], emergencyNotices: [], updatedAt: stamp(at) };
    db.healthCares.push(care);
  }
  return care;
}

function mustCare(db: DB, studentId: string): HealthCare {
  return careOf(db, studentId) ?? fail(INCLUSION_MSG.noCare);
}

/**
 * Condição informada pela família, com as palavras dela. Exige o consentimento da família.
 * Banco real: `salvar_condicao_informada(aluno, texto, consentimento)`.
 */
export function saveHealthCondition(db: DB, a: Actor, studentId: string, input: { conditionByFamily: string; familyConsent: boolean }, at: Date) {
  mustManage(db, a, studentId);
  if (!input.familyConsent) fail(INCLUSION_MSG.consentRequired);
  if (!input.conditionByFamily.trim()) fail(INCLUSION_MSG.conditionRequired);
  const care = ensureCare(db, studentId, at);
  care.conditionByFamily = input.conditionByFamily.trim();
  care.familyConsentAt ??= stamp(at);
  care.updatedAt = stamp(at);
  log(db, a, at, `Atualizou a condição informada pela família de ${studentOf(db, studentId).name}`);
  return care;
}

export interface MedicalDocumentInput {
  kind: MedicalDocKind;
  title: string;
  fileName: string;
  validUntil?: string;
}

/** Banco real: INSERT em `saude_documentos` (o arquivo vai para o armazenamento privado). */
export function addMedicalDocument(db: DB, a: Actor, studentId: string, input: MedicalDocumentInput, at: Date): MedicalDocument {
  mustManage(db, a, studentId);
  const care = mustCare(db, studentId);
  if (!input.title.trim() || !input.fileName.trim()) fail(INCLUSION_MSG.docIncomplete);
  if (input.kind !== "laudo" && !/^\d{4}-\d{2}-\d{2}$/.test(input.validUntil ?? "")) fail(INCLUSION_MSG.docValidity);
  const doc: MedicalDocument = {
    id: `doc-${studentId}-${at.getTime()}-${care.documents.length + 1}`,
    kind: input.kind,
    title: input.title.trim(),
    fileName: input.fileName.trim(),
    ...(input.validUntil ? { validUntil: input.validUntil } : {}),
    addedBy: actorName(db, a),
    addedAt: stamp(at),
  };
  care.documents.push(doc);
  care.updatedAt = stamp(at);
  log(db, a, at, `Anexou ${MEDICAL_DOC_LABEL[doc.kind].toLowerCase()} de ${studentOf(db, studentId).name}`);
  return doc;
}

export interface EmergencyPlanInput {
  isExample?: boolean;
  warningSigns: string[];
  steps: string[];
  dontDo: string[];
  rescueMedication: string;
  rescueLocation: string;
  contacts: { label: string; phone: string }[];
  documentId: string;
}

const lines = (list: string[]) => list.map((x) => x.trim()).filter(Boolean);

/**
 * Plano de ação de emergência: copiado do documento do médico e revisado por quem salva
 * (coordenação ou direção). Sem o relatório ou o plano do médico anexado, não salva.
 */
export function saveEmergencyPlan(db: DB, a: Actor, studentId: string, input: EmergencyPlanInput, at: Date) {
  mustManage(db, a, studentId);
  const care = mustCare(db, studentId);
  const doc = care.documents.find((d) => d.id === input.documentId && (d.kind === "plano_medico" || d.kind === "relatorio_medico"));
  if (!doc) fail(INCLUSION_MSG.emergencyNeedsDoc);
  const contacts = input.contacts.map((c) => ({ label: c.label.trim(), phone: c.phone.trim() })).filter((c) => c.label && c.phone);
  const plan: EmergencyPlan = {
    ...(input.isExample ? { isExample: true } : {}),
    warningSigns: lines(input.warningSigns),
    steps: lines(input.steps),
    dontDo: lines(input.dontDo),
    rescueMedication: input.rescueMedication.trim(),
    rescueLocation: input.rescueLocation.trim(),
    contacts,
    documentId: doc.id,
    reviewedBy: actorName(db, a),
    reviewedAt: stamp(at),
  };
  if (!plan.warningSigns.length || !plan.steps.length || !contacts.length) fail(INCLUSION_MSG.emergencyIncomplete);
  care.emergencyPlan = plan;
  care.updatedAt = stamp(at);
  log(db, a, at, `Revisou o plano de emergência de ${studentOf(db, studentId).name}`);
  return plan;
}

/**
 * "Avisar responsáveis" (simulado): só registra o aviso. Banco real: o n8n envia pelo WhatsApp
 * da escola a quem recebe os comunicados da criança.
 */
export function notifyGuardians(db: DB, a: Actor, studentId: string, at: Date) {
  mustSee(db, a, studentId);
  const care = mustCare(db, studentId);
  care.emergencyNotices.push({ at: stamp(at), by: actorName(db, a) });
  log(db, a, at, `Avisou os responsáveis de ${studentOf(db, studentId).name} pelo cartão de emergência (simulação)`);
}

export interface MedicationInput {
  id?: string;
  name: string;
  dose: string;
  time: string;
  route: string;
  location: string;
  prescriptionDocId?: string;
}

/** Banco real: INSERT/UPDATE em `saude_medicacoes`. Mudar a receita exige nova autorização. */
export function saveMedication(db: DB, a: Actor, studentId: string, input: MedicationInput, at: Date): SchoolMedication {
  mustManage(db, a, studentId);
  const care = mustCare(db, studentId);
  if ([input.name, input.dose, input.time, input.route, input.location].some((v) => !v.trim())) fail(INCLUSION_MSG.medIncomplete);
  if (input.prescriptionDocId && !care.documents.some((d) => d.id === input.prescriptionDocId && d.kind === "prescricao")) fail(INCLUSION_MSG.prescriptionRequired);
  const fields = { name: input.name.trim(), dose: input.dose.trim(), time: input.time.trim(), route: input.route.trim(), location: input.location.trim() };
  let med = care.medications.find((m) => m.id === input.id);
  if (med) {
    if (med.prescriptionDocId !== input.prescriptionDocId || med.name !== fields.name || med.dose !== fields.dose || med.time !== fields.time || med.route !== fields.route) delete med.authorization;
    Object.assign(med, fields);
    if (input.prescriptionDocId) med.prescriptionDocId = input.prescriptionDocId;
    else delete med.prescriptionDocId;
  } else {
    med = { id: `med-${studentId}-${at.getTime()}`, ...fields, ...(input.prescriptionDocId ? { prescriptionDocId: input.prescriptionDocId } : {}), administrations: [] };
    care.medications.push(med);
  }
  care.updatedAt = stamp(at);
  log(db, a, at, `Atualizou a medicação na escola de ${studentOf(db, studentId).name}`);
  return med;
}

function mustMedication(care: HealthCare, medicationId: string) {
  return care.medications.find((m) => m.id === medicationId) ?? fail(INCLUSION_MSG.medNotFound);
}

/**
 * Demonstração: faz o papel do responsável assinando a autorização.
 * Banco real: a assinatura vem da plataforma de assinatura, pelo n8n (src/integrations/assinatura.ts).
 */
export function simulateMedicationAuthorization(db: DB, a: Actor, studentId: string, medicationId: string, at: Date) {
  mustManage(db, a, studentId);
  const med = mustMedication(mustCare(db, studentId), medicationId);
  if (!med.prescriptionDocId) fail(INCLUSION_MSG.prescriptionRequired);
  const student = studentOf(db, studentId);
  med.authorization = { guardianName: student.guardianName, signedAt: stamp(at) };
  log(db, a, at, `Simulou a assinatura da autorização de medicação pelo responsável de ${student.name}`);
}

/** Quem dá a medicação na escola: professora da turma, coordenação ou direção. */
export function canAdminister(db: Pick<DB, "classes" | "students">, a: Actor, studentId: string) {
  return isManager(a) || teaches(db, a, studentId);
}

/**
 * "Registrar administração": quem deu, hora e observação. Recusa sem receita, sem autorização
 * assinada ou com a receita vencida. Banco real: `registrar_administracao(medicacao, observacao)`.
 */
export function registerAdministration(db: DB, a: Actor, studentId: string, medicationId: string, note: string, at: Date) {
  studentOf(db, studentId);
  if (!canAdminister(db, a, studentId)) fail(INCLUSION_MSG.cannotAdminister);
  const care = mustCare(db, studentId);
  const med = mustMedication(care, medicationId);
  const block = administrationBlock(care, med, dayOf(at));
  if (block) fail(block);
  const entry = { id: `adm-${at.getTime()}-${med.administrations.length + 1}`, at: stamp(at), by: actorName(db, a), note: note.trim() };
  med.administrations.push(entry);
  log(db, a, at, `Registrou a administração de medicação de ${studentOf(db, studentId).name}`);
  return entry;
}

export function saveFoodCare(db: DB, a: Actor, studentId: string, input: FoodCare, at: Date) {
  mustManage(db, a, studentId);
  const care = mustCare(db, studentId);
  care.food = { restrictions: input.restrictions.trim(), specialMenu: input.specialMenu, note: input.note.trim() };
  care.updatedAt = stamp(at);
  log(db, a, at, `Atualizou os cuidados de alimentação de ${studentOf(db, studentId).name}`);
  return care.food;
}

export interface HealthLeaveInput {
  kind: HealthLeaveKind;
  from: string;
  to: string;
  activityPlan: string;
}

/** Afastamento por saúde ou atendimento domiciliar/hospitalar, com o plano de atividades (LDB, art. 4º-A). */
export function addHealthLeave(db: DB, a: Actor, studentId: string, input: HealthLeaveInput, at: Date): HealthLeave {
  mustManage(db, a, studentId);
  const care = mustCare(db, studentId);
  const okDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!okDate(input.from) || !okDate(input.to) || input.to < input.from || input.activityPlan.trim().length < 10) fail(INCLUSION_MSG.leaveInvalid);
  const leave: HealthLeave = { id: `afa-${studentId}-${at.getTime()}`, kind: input.kind, from: input.from, to: input.to, activityPlan: input.activityPlan.trim(), registeredBy: actorName(db, a), at: stamp(at) };
  care.leaves.push(leave);
  care.updatedAt = stamp(at);
  log(db, a, at, `Registrou um afastamento por saúde de ${studentOf(db, studentId).name}`);
  return leave;
}

// ---------- painel "Inclusão na escola" ----------

export interface InclusionPanelRow {
  studentId: string;
  name: string;
  klassName: string;
  hasPlan: boolean;
  hasHealth: boolean;
  phase: string | null;
  nextReview: string | null;
  reviewOverdue: boolean;
  goalsWithoutRecord: number;
  /** receitas e planos de emergência vencidos ou vencendo em 30 dias */
  expiring: { label: string; expired: boolean }[];
  supportProfessional: "nao_previsto" | "designado" | "previsto_sem_designacao" | null;
}

export interface InclusionPanel {
  rows: InclusionPanelRow[];
  totals: { withPlan: number; withHealth: number; supportNeeded: number; supportAssigned: number };
}

function expiringOf(care: HealthCare, today: string) {
  const limit = addDays(today, EXPIRING_DAYS);
  const out: { label: string; expired: boolean }[] = [];
  const check = (doc: MedicalDocument | undefined, what: string) => {
    if (!doc?.validUntil || doc.validUntil > limit) return;
    const expired = doc.validUntil < today;
    out.push({ label: `${what} ${expired ? "vencido em" : "vence em"} ${formatInclusionDay(doc.validUntil)}`.replace("Receita vencido", "Receita vencida"), expired });
  };
  care.medications.forEach((m) => check(prescriptionOf(care, m), "Receita"));
  const emergencyDocId = care.emergencyPlan?.documentId;
  if (emergencyDocId) check(care.documents.find((d) => d.id === emergencyDocId), "Plano de emergência");
  return out;
}

/**
 * Painel da coordenação e da direção. A lista sai SEMPRE em ordem alfabética: não existe
 * ranking, nota ou comparação entre estudantes. Banco real: função `painel_inclusao()`.
 */
export function inclusionPanel(db: DB, a: Pick<Actor, "role">, at: Date): InclusionPanel | null {
  if (!canManageInclusion(a)) return null;
  const today = dayOf(at);
  const rows = db.students
    .flatMap((st): InclusionPanelRow[] => {
      const plan = planOf(db, st.id);
      const care = careOf(db, st.id);
      if (!plan && !care) return [];
      const next = plan ? nextReviewDate(plan) : null;
      const sp = plan?.supports.supportProfessional;
      return [{
        studentId: st.id,
        name: st.name,
        klassName: db.classes.find((k) => k.id === st.klassId)?.name ?? "",
        hasPlan: !!plan,
        hasHealth: !!care,
        phase: plan ? planPhase(plan, today) : null,
        nextReview: next,
        reviewOverdue: !!next && next <= today,
        goalsWithoutRecord: plan ? goalsWithoutRecentRecord(db, plan, today).length : 0,
        expiring: care ? expiringOf(care, today) : [],
        supportProfessional: !plan ? null : !sp?.needed ? "nao_previsto" : sp.assignedName ? "designado" : "previsto_sem_designacao",
      }];
    })
    .sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
  return {
    rows,
    totals: {
      withPlan: rows.filter((r) => r.hasPlan).length,
      withHealth: rows.filter((r) => r.hasHealth).length,
      supportNeeded: rows.filter((r) => r.supportProfessional === "designado" || r.supportProfessional === "previsto_sem_designacao").length,
      supportAssigned: rows.filter((r) => r.supportProfessional === "designado").length,
    },
  };
}

/** Checklist legal da escola, com o que já foi marcado. */
export function legalChecklist(db: Pick<DB, "legalChecklist">, a: Pick<Actor, "role">) {
  if (!canManageInclusion(a)) return null;
  return LEGAL_CHECKLIST.map((item) => {
    const mark = db.legalChecklist.find((m) => m.id === item.id);
    return { ...item, checked: !!mark?.checked, evidence: mark?.evidence ?? "", by: mark?.by ?? null, at: mark?.at ?? null };
  });
}

/** Banco real: UPSERT em `inclusao_checklist_escola`. */
export function setChecklistItem(db: DB, a: Actor, id: string, input: { checked: boolean; evidence?: string }, at: Date): LegalChecklistMark {
  if (!canManageInclusion(a)) fail(INCLUSION_MSG.onlyManagers);
  const item = LEGAL_CHECKLIST.find((i) => i.id === id) ?? fail(INCLUSION_MSG.checklistNotFound);
  let mark = db.legalChecklist.find((m) => m.id === id);
  if (!mark) {
    mark = { id, checked: false };
    db.legalChecklist.push(mark);
  }
  mark.checked = input.checked;
  const evidence = input.evidence?.trim();
  if (evidence) mark.evidence = evidence;
  else delete mark.evidence;
  mark.by = actorName(db, a);
  mark.at = stamp(at);
  log(db, a, at, `${input.checked ? "Marcou" : "Desmarcou"} o item do checklist legal: “${item.text}”`);
  return mark;
}

// ---------- modelos de exemplo (só primeiros socorros reconhecidos) ----------

export interface HealthModel {
  id: "diabetes" | "epilepsia" | "anafilaxia" | "asma";
  title: string;
  source: string;
  warningSigns: string[];
  steps: string[];
  dontDo: string[];
  rescueMedication: string;
}

export const HEALTH_MODELS: HealthModel[] = [
  {
    id: "diabetes",
    title: "Diabetes tipo 1 — hipoglicemia",
    source: "SBD/ISPAD – diabetes na escola",
    warningSigns: ["Tremor, suor frio ou palidez", "Fome repentina, dor de cabeça ou tontura", "Sonolência, confusão ou irritação fora do habitual"],
    steps: [
      "Não deixar a criança sozinha.",
      "Medir a glicemia, se o plano do médico pedir.",
      "Oferecer açúcar de ação rápida conforme o plano do médico.",
      "Avisar os responsáveis.",
      "Se estiver desacordada, tiver convulsão ou não melhorar: ligar 192.",
    ],
    dontDo: ["Não dar nada pela boca se estiver desacordada ou sem conseguir engolir.", "Não aplicar insulina por conta própria.", "Não mandar a criança sozinha para outro lugar."],
    rescueMedication: "Açúcar de ação rápida do kit da criança (conforme o plano do médico)",
  },
  {
    id: "epilepsia",
    title: "Epilepsia — crise convulsiva",
    source: "Liga Brasileira de Epilepsia",
    warningSigns: ["Olhar parado, sem responder ao chamado", "Movimentos repetidos de braços ou pernas", "Queda com perda de consciência"],
    steps: [
      "Manter a calma e cronometrar: anotar a hora em que a crise começou.",
      "Deitar a criança de lado e proteger a cabeça com algo macio.",
      "Afastar objetos e afrouxar a roupa no pescoço.",
      "Ficar ao lado até ela recuperar a consciência.",
      "Ligar 192 se a crise passar de 5 minutos, se repetir ou se houver machucado.",
      "Avisar os responsáveis.",
    ],
    dontDo: ["Não colocar nada na boca.", "Não segurar os movimentos.", "Não oferecer água, comida ou remédio durante a crise."],
    rescueMedication: "Só a que estiver prescrita no plano do médico",
  },
  {
    id: "anafilaxia",
    title: "Alergia alimentar com risco de anafilaxia",
    source: "ASBAI/SBP – anafilaxia",
    warningSigns: ["Manchas vermelhas ou coceira pelo corpo", "Inchaço de lábios, rosto ou língua", "Dificuldade para respirar, chiado ou tosse repetida", "Vômitos repetidos, tontura ou desmaio"],
    steps: [
      "Seguir o plano do médico da criança.",
      "Aplicar a adrenalina prescrita sem atraso, por pessoa treinada.",
      "Ligar 192.",
      "Manter a criança deitada e acompanhada; anotar a hora da aplicação.",
      "Avisar os responsáveis.",
    ],
    dontDo: ["Não esperar para ver se melhora.", "Não oferecer comida nem bebida.", "Não deixar a criança sozinha nem fazê-la andar."],
    rescueMedication: "Adrenalina autoinjetável prescrita",
  },
  {
    id: "asma",
    title: "Asma — crise",
    source: "SBP – medicamentos na escola",
    warningSigns: ["Tosse persistente ou chiado no peito", "Falta de ar ou dificuldade para falar", "Lábios arroxeados"],
    steps: [
      "Parar a atividade e sentar a criança, levemente inclinada para a frente.",
      "Manter a calma e ficar ao lado.",
      "Usar a medicação de resgate prescrita, conforme o plano do médico.",
      "Avisar os responsáveis.",
      "Ligar 192 se não melhorar em poucos minutos, se os lábios arroxearem ou se não conseguir falar.",
    ],
    dontDo: ["Não deitar a criança.", "Não deixar sozinha.", "Não oferecer remédio que não esteja na receita."],
    rescueMedication: "Broncodilatador inalatório prescrito, com espaçador",
  },
];

// ---------- dados fictícios ----------

interface SeedHealth {
  model: HealthModel["id"];
  condition: string;
  planValidUntil: string;
  rescueLocation: string;
  medication?: { name: string; dose: string; time: string; route: string; location: string; prescriptionValidUntil: string; administrations?: { at: string; note: string }[] };
  food?: FoodCare;
  leave?: { kind: HealthLeaveKind; from: string; to: string; activityPlan: string };
}

const SEED_HEALTH: SeedHealth[] = [
  {
    model: "anafilaxia",
    condition: "A família informou: alergia a amendoim e castanhas, com risco de reação grave. Tem adrenalina autoinjetável prescrita.",
    planValidUntil: "2026-11-05",
    rescueLocation: "Secretaria, armário de primeiros socorros, bolsa vermelha com o nome da criança",
    food: { restrictions: "Amendoim e castanhas, inclusive traços (informado pela família).", specialMenu: true, note: "Lanche conferido pela cozinha; a família manda o bolo em dia de festa." },
  },
  {
    model: "diabetes",
    condition: "A família informou: diabetes tipo 1. Mede a glicemia antes do lanche e usa insulina conforme o plano do médico.",
    planValidUntil: "2027-02-28",
    rescueLocation: "Sala da coordenação, kit azul da criança",
    medication: {
      name: "Insulina (conforme o plano do médico)",
      dose: "Conforme a tabela do plano do médico",
      time: "Antes do lanche, às 9h30",
      route: "Subcutânea, aplicada pela própria criança com acompanhamento",
      location: "Geladeira da secretaria, pote identificado",
      prescriptionValidUntil: "2026-12-15",
      administrations: [{ at: "2026-10-09T09:32", note: "Mediu a glicemia e aplicou com acompanhamento, sem intercorrência." }],
    },
    food: { restrictions: "Contagem de carboidratos combinada com a família.", specialMenu: true, note: "A cozinha informa a quantidade de carboidratos do lanche do dia." },
  },
  {
    model: "epilepsia",
    condition: "A família informou: epilepsia, em acompanhamento com neuropediatra. Toma medicação de uso contínuo.",
    planValidUntil: "2027-03-31",
    rescueLocation: "Não há medicação de resgate na escola",
    medication: {
      name: "Medicação de uso contínuo (conforme a receita)",
      dose: "Conforme a receita",
      time: "Depois do almoço, às 12h30",
      route: "Oral",
      location: "Armário trancado da secretaria",
      prescriptionValidUntil: "2026-09-30",
    },
  },
  {
    model: "asma",
    condition: "A família informou: asma. Usa bombinha com espaçador quando tem crise.",
    planValidUntil: "2027-01-31",
    rescueLocation: "Mochila da criança, bolso da frente; reserva na secretaria",
    medication: {
      name: "Broncodilatador inalatório (bombinha) com espaçador",
      dose: "Conforme a receita",
      time: "Só em crise, conforme o plano do médico",
      route: "Inalatória",
      location: "Mochila da criança; reserva na secretaria",
      prescriptionValidUntil: "2026-10-28",
    },
    leave: { kind: "afastamento", from: "2026-09-14", to: "2026-09-18", activityPlan: "Atividades de leitura e matemática enviadas à família na segunda-feira; devolutiva combinada para a volta." },
  },
];

function seedHealthCare(db: DB, student: Student, seed: SeedHealth, coordName: string): HealthCare {
  const model = HEALTH_MODELS.find((m) => m.id === seed.model);
  if (!model) throw new Error("Modelo de exemplo não encontrado.");
  const planDoc: MedicalDocument = { id: `doc-${student.id}-plano`, kind: "plano_medico", title: `Plano de cuidado do médico — ${model.title}`, fileName: "plano-do-medico.pdf", validUntil: seed.planValidUntil, addedBy: coordName, addedAt: "2026-08-03T10:00" };
  const documents = [planDoc];
  const medications: SchoolMedication[] = [];
  if (seed.medication) {
    const { prescriptionValidUntil, administrations, ...fields } = seed.medication;
    const rx: MedicalDocument = { id: `doc-${student.id}-receita`, kind: "prescricao", title: "Receita médica", fileName: "receita.pdf", validUntil: prescriptionValidUntil, addedBy: coordName, addedAt: "2026-08-03T10:05" };
    documents.push(rx);
    medications.push({
      id: `med-${student.id}-1`,
      ...fields,
      prescriptionDocId: rx.id,
      authorization: { guardianName: student.guardianName, signedAt: "2026-08-04T08:10" },
      administrations: (administrations ?? []).map((x, i) => ({ id: `adm-${student.id}-${i + 1}`, at: x.at, by: coordName, note: x.note })),
    });
  }
  return {
    id: `saude-${student.id}`,
    studentId: student.id,
    conditionByFamily: seed.condition,
    familyConsentAt: "2026-08-03T09:50",
    documents,
    emergencyPlan: {
      isExample: true,
      warningSigns: model.warningSigns,
      steps: model.steps,
      dontDo: model.dontDo,
      rescueMedication: model.rescueMedication,
      rescueLocation: seed.rescueLocation,
      contacts: [
        { label: `${student.guardianName} (responsável)`, phone: "(19) 90000-0300" },
        { label: "Médico da criança (consultório)", phone: "(19) 3000-0300" },
        { label: "SAMU", phone: "192" },
      ],
      documentId: planDoc.id,
      reviewedBy: coordName,
      reviewedAt: "2026-08-05T14:00",
    },
    medications,
    ...(seed.food ? { food: seed.food } : {}),
    leaves: seed.leave ? [{ id: `afa-${student.id}-1`, ...seed.leave, registeredBy: coordName, at: `${seed.leave.to}T16:00` }] : [],
    emergencyNotices: [],
    updatedAt: "2026-08-05T14:00",
  };
}

/**
 * 3 estudantes com plano de inclusão em fases diferentes e 4 com cuidados de saúde (um com a
 * receita vencida). Escolhidos por turma e posição, porque os nomes mudam a cada buildSeed().
 * Reaproveita o plano de apoio (SupportPlan) que já existe: as metas dele viram o PEI.
 */
export function seedInclusion(db: DB) {
  db.inclusionPlans = [];
  db.healthCares = [];
  db.legalChecklist = [
    { id: "matricula", checked: true, evidence: "regimento-escolar-2026.pdf", by: "Direção", at: "2026-02-10T10:00" },
    { id: "cobranca", checked: true, evidence: "contrato-de-matricula-2026.pdf", by: "Direção", at: "2026-02-10T10:05" },
    { id: "primeiros_socorros", checked: true, evidence: "certificados-primeiros-socorros-2026.pdf", by: "Direção", at: "2026-03-20T15:00" },
    { id: "lgpd", checked: true, by: "Direção", at: "2026-08-03T09:50" },
  ];
  const coordName = db.teachers.find((t) => t.role === "coordenacao")?.name ?? "Coordenação";
  const familyKids = new Set(db.people.flatMap((p) => p.children.map((c) => c.studentId)));
  const demoKlassId = db.classes.find((k) => k.teacherId === "prof-2")?.id ?? db.classes[1]?.id;
  const free = (s: Student) => !familyKids.has(s.id);
  const taken = new Set<string>();
  const take = (s: Student | undefined) => {
    if (s) taken.add(s.id);
    return s;
  };

  const withSupport = db.students.filter((s) => s.support && free(s));
  // PEI com revisão atrasada: de preferência na turma da professora de demonstração
  const late = take(withSupport.find((s) => s.klassId === demoKlassId) ?? withSupport[0]);
  // estudo de caso em andamento
  const starting = take(withSupport.find((s) => !taken.has(s.id) && s.klassId !== late?.klassId));
  // PEI ativo, com metas, registros e versão liberada: filho de uma conta de responsável (1º ano)
  const account = db.people.find((p) => p.email === "familia2@demo.kuida");
  const active = take(db.students.find((s) => s.id === account?.children[0]?.studentId) ?? withSupport.find((s) => !taken.has(s.id)));

  if (starting) {
    db.inclusionPlans.push({
      id: `inc-${starting.id}`,
      studentId: starting.id,
      caseStudy: {
        steps: {
          demandas: "Na roda de conversa, levanta e circula pela sala depois de cerca de 3 minutos. Nas trocas de atividade, chora e se deita no chão quando o aviso vem em cima da hora.",
          analise: "A roda acontece logo depois do parque, com a sala ainda barulhenta. As trocas não têm um sinal combinado nem apoio visual.",
          potencialidades: "",
          estrategias: "",
        },
        participants: ["professora", "coordenacao"],
      },
      versions: [],
      supports: emptySupports(),
      reviews: [],
      createdAt: "2026-09-28T10:00",
      updatedAt: "2026-10-05T15:20",
    });
  }

  if (active) {
    const g = (n: number) => `meta-${active.id}-${n}`;
    const goalsV1: [PeiGoal, PeiGoal] = [
      { id: g(1), area: "comunicacao", objective: "Pedir ajuda com palavras ou com o cartão quando não conseguir fazer a tarefa", strategies: "Cartão “preciso de ajuda” na mesa; a professora espera o pedido antes de ajudar.", resources: "Cartões com figuras", who: "Professora da turma", howToTrack: "Anotar quantas vezes pediu ajuda na semana, e como.", reviewDate: "2026-09-18" },
      { id: g(2), area: "autonomia", objective: "Guardar o material e seguir para a atividade seguinte com um aviso", strategies: "Rotina visual na parede; aviso de 2 minutos antes da troca.", resources: "Quadro de rotina com figuras", who: "Professora e auxiliar", howToTrack: "Registro semanal das trocas de atividade.", reviewDate: "2026-09-18" },
    ];
    const goalsV2: PeiGoal[] = [
      { ...goalsV1[0], reviewDate: "2026-11-20" },
      { ...goalsV1[1], strategies: "Rotina visual na mesa da criança; aviso de 2 minutos com a ampulheta antes da troca.", resources: "Rotina visual individual e ampulheta", reviewDate: "2026-11-20" },
      { id: g(3), area: "aprendizagem", component: "Língua Portuguesa", objective: "Ler em voz alta para a professora uma frase curta por dia, no cantinho da leitura", strategies: "Leitura individual, longe da turma; texto com fonte ampliada; mais tempo para ler.", resources: "Fichas de leitura com fonte ampliada", who: "Professora da turma", howToTrack: "Registro semanal da leitura do dia.", reviewDate: "2026-11-20" },
    ];
    db.inclusionPlans.push({
      id: `inc-${active.id}`,
      studentId: active.id,
      caseStudy: {
        steps: {
          demandas: "Quando não consegue terminar a tarefa, empurra o caderno e sai da mesa. Lê palavras soltas e para quando a frase é longa. Nas trocas de atividade, continua no que estava fazendo.",
          analise: "As instruções são dadas para a turma toda de uma vez, só por fala. A leitura em voz alta acontece na frente dos colegas.",
          potencialidades: "Gosta de histórias de animais e explica bem, falando, o que entendeu. Pede ajuda quando tem o cartão por perto. Precisa de apoio para começar a tarefa e nas trocas.",
          estrategias: "Rotina visual, instruções uma de cada vez, cartão de pedido de ajuda, leitura individual com fonte ampliada e mais tempo nas avaliações.",
        },
        participants: ["familia", "estudante", "professora", "coordenacao"],
        concludedAt: "2026-08-10T16:00",
        concludedBy: coordName,
      },
      versions: [
        { version: 1, kind: "PEI", goals: goalsV1, agreements: "A família confere a mochila com a criança à noite, usando a mesma lista da escola.", createdAt: "2026-08-17T11:00", createdBy: coordName, status: "substituida" },
        { version: 2, kind: "PEI", goals: goalsV2, agreements: "A família lê junto 10 minutos por dia, sem cobrar desempenho, e confere a mochila com a mesma lista da escola. A escola avisa a família, pelo recado, quando a rotina mudar.", createdAt: "2026-09-21T11:30", createdBy: coordName, status: "vigente" },
      ],
      supports: {
        supportProfessional: { needed: true, fields: ["interacao_comunicacao"], assignedName: "Rosana Pires" },
        curriculum: "Mesmos objetivos da turma, com textos mais curtos e apoio de imagens.",
        assessment: ["tempo_extra", "enunciado_curto", "ledor"],
        material: "Fichas com fonte ampliada e mais espaço entre as linhas.",
        environment: "Lugar perto da professora, longe da porta.",
        assistiveTech: "Leitura de textos com apoio de áudio no tablet da sala",
        savedAt: "2026-08-24T10:00",
      },
      reviews: [{ id: `rev-${active.id}-1`, date: "2026-09-21", note: "Revisão com a família: o cartão de ajuda funcionou; a rotina visual passou para a mesa da criança e entrou a meta de leitura.", by: coordName }],
      familyRelease: { version: 2, by: coordName, byId: db.teachers.find((t) => t.role === "coordenacao")?.id ?? "", at: "2026-09-22T09:00" },
      createdAt: "2026-08-03T10:00",
      updatedAt: "2026-09-22T09:00",
    });
    // registros da professora ligados às metas — nos meses em que a criança já tem registro,
    // para não mudar a cobertura das turmas
    const klass = db.classes.find((k) => k.id === active.klassId);
    const months = [...new Set(db.records.filter((r) => r.studentId === active.id).map((r) => r.date.slice(0, 7)))].sort();
    const dayIn = (day: string) => (months.length && !months.includes(day.slice(0, 7)) ? `${months[months.length - 1]}-${day.slice(8, 10)}` : day);
    const notes: [string, number, string][] = [
      ["2026-09-24", 1, "Pediu ajuda com o cartão duas vezes na atividade de recorte, sem sair da mesa."],
      ["2026-09-29", 2, "Guardou o estojo quando a ampulheta terminou e foi para a roda sem novo aviso."],
      ["2026-10-02", 1, "Pediu ajuda falando “me ajuda aqui?”, sem usar o cartão."],
      ["2026-10-07", 2, "Olhou a rotina visual sozinho e avisou a professora que depois vinha o lanche."],
    ];
    notes.forEach(([date, goal, text], i) => {
      const record: Record_ = { id: `reg-inc-${i + 1}`, studentId: active.id, klassId: active.klassId, teacherId: klass?.teacherId ?? "", date: dayIn(date), text, track: "inclusao", inclusionGoalId: g(goal), isSupportData: true, status: "confirmado" };
      db.records.push(record);
    });
  }

  if (late) {
    const old = db.supportPlans.find((p) => p.studentId === late.id);
    const areas: PeiArea[] = ["interacao", "comunicacao"];
    const goals: PeiGoal[] = (old?.goals.length ? old.goals : [{ id: "g1", title: "Participar da roda de conversa por 10 minutos seguidos", strategies: ["Lugar fixo ao lado da professora"], progress: [] }]).map((goal, i) => ({
      id: `meta-${late.id}-${i + 1}`,
      area: areas[i % areas.length] ?? "comunicacao",
      objective: goal.title,
      strategies: goal.strategies.join("; "),
      resources: "Objeto de apoio e cartões com figuras",
      who: "Professora da turma",
      howToTrack: "Registro semanal do que a criança fez, com tempo ou número de vezes.",
      reviewDate: "2026-09-30",
    }));
    db.inclusionPlans.push({
      id: `inc-${late.id}`,
      studentId: late.id,
      caseStudy: {
        steps: {
          demandas: "Fica cerca de 3 minutos na roda de conversa e depois se afasta. Quando não consegue fazer a tarefa, para e espera, sem pedir ajuda.",
          analise: "A roda dura 20 minutos e não tem apoio visual. A criança senta longe da professora.",
          potencialidades: "Participa mais quando tem um objeto nas mãos e quando sabe o que vem depois. Gosta de ajudar a distribuir os materiais.",
          estrategias: "Lugar fixo ao lado da professora, aviso antes das trocas, objeto de apoio e cartão de pedido de ajuda.",
        },
        participants: ["familia", "professora", "coordenacao", "aee"],
        concludedAt: "2026-07-20T15:00",
        concludedBy: coordName,
      },
      versions: [{ version: 1, kind: "PEI", goals, agreements: "A família avisa a escola quando a rotina de casa mudar.", createdAt: "2026-07-27T10:00", createdBy: coordName, status: "vigente" }],
      supports: {
        supportProfessional: { needed: true, fields: ["interacao_comunicacao", "higiene_alimentacao"] },
        curriculum: "",
        assessment: ["menos_estimulo"],
        material: "",
        environment: "Lugar fixo ao lado da professora na roda.",
        assistiveTech: "",
        savedAt: "2026-07-27T10:30",
      },
      reviews: [],
      createdAt: "2026-07-06T10:00",
      updatedAt: "2026-07-27T10:30",
    });
  }

  // cuidados de saúde: 4 estudantes; o primeiro fica na turma da professora de demonstração
  const pool = db.students.filter((s) => free(s) && !s.support && !taken.has(s.id));
  const inKlass = (klassId: string | undefined, pos: number) => pool.filter((s) => s.klassId === klassId)[pos];
  const places: [string | undefined, number][] = [[demoKlassId, 5], [db.classes[0]?.id, 6], [db.classes[4]?.id, 7], [db.classes[5]?.id, 4]];
  SEED_HEALTH.forEach((seed, i) => {
    const place = places[i];
    if (!place) return;
    const student = take(inKlass(place[0], place[1]) ?? pool.find((s) => !taken.has(s.id)));
    if (student) db.healthCares.push(seedHealthCare(db, student, seed, coordName));
  });
}

/** Dados salvos antes deste módulo ganham os exemplos, sem trocar a chave de armazenamento. */
export function withInclusionDefaults(db: DB): DB {
  if (!db.inclusionPlans || !db.healthCares) {
    const existingPlans = db.inclusionPlans;
    const existingCares = db.healthCares;
    const existingChecklist = db.legalChecklist;
    seedInclusion(db);
    if (existingPlans) db.inclusionPlans = existingPlans;
    if (existingCares) db.healthCares = existingCares;
    if (existingChecklist) db.legalChecklist = existingChecklist;
  }
  if (!db.legalChecklist) db.legalChecklist = [];
  return db;
}

/** "Hoje" da demonstração como data, para as telas que precisam só do dia. */
export const INCLUSION_DEMO_DAY = DEMO_TODAY;
