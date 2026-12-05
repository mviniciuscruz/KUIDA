import type { FamilyFormData } from "./family-form";
// Camada de dados — tipos. Trocar por Postgres depois sem mexer na UI.

export type Role = "direcao" | "coordenacao" | "professora" | "psicologa";

export type TrackId = "aprendizagem" | "emocional" | "comportamental" | "social" | "casa";

export type Situation = "avancou" | "estavel" | "atencao";

export type Discipline = "Linguagem" | "Matemática" | "Natureza e Sociedade" | "Arte" | "Movimento";

export interface School {
  id: string;
  name: string;
  city: string;
  phone: string;
  planName: "PEI" | "PDI" | "Plano de AEE";
  messageWindowStart: string;
  messageWindowEnd: string;
}

export interface Teacher {
  id: string;
  name: string;
  role: Role;
}

export interface Klass {
  id: string;
  name: string;
  stage: "Educação Infantil" | "Ensino Fundamental";
  ageRange: string;
  teacherId: string;
  assistantTeacherId?: string;
}

export interface Student {
  id: string;
  name: string;
  klassId: string;
  guardianName: string;
  support: boolean;
  birthDate: string;
  /** apelido usado na escola, quando houver */
  nickname?: string;
}

export interface Record_ {
  id: string;
  studentId: string;
  klassId: string;
  teacherId: string;
  date: string; // ISO yyyy-mm-dd
  text: string;
  track: TrackId;
  discipline?: Discipline;
  /** registro que envolve outro aluno — nome do colega nunca vai para a família */
  involvesOtherStudentId?: string;
  isSupportData: boolean;
  status: "confirmado" | "pendente";
}

export interface MonthTrack {
  id: string;
  studentId: string;
  month: string; // yyyy-mm
  track: TrackId;
  discipline?: Discipline;
  summary: string;
  situation: Situation;
}

export interface FamilySummary {
  id: string;
  studentId: string;
  month: string;
  text: string;
  status: "aguardando" | "aprovado" | "rejeitado";
  createdAt: string;
  decidedBy?: string;
  sentAt?: string;
  readAt?: string;
  familyReply?: string;
}

export interface SupportGoal {
  id: string;
  title: string;
  strategies: string[];
  progress: { month: string; situation: Situation; note: string }[];
}

export interface SupportPlan {
  studentId: string;
  goals: SupportGoal[];
  updatedAt: string;
}

export interface Occurrence {
  id: string;
  studentId: string;
  date: string;
  title: string;
  description: string;
  registeredBy: string;
}

export interface Parecer {
  studentId: string;
  period: string;
  text: string;
  signedBy?: string;
  signedAt?: string;
}

export type AlertRule =
  | "choro_chegada"
  | "sem_registro"
  | "familia_sem_leitura"
  | "conflito_repetido";

export interface Alert_ {
  id: string;
  studentId: string;
  rule: AlertRule;
  reason: string;
  suggestedAction: string;
  createdAt: string;
  status: "aberto" | "encerrado";
  resolution?: { note: string; by: string; at: string };
}

export interface RetentionSignal {
  label: string;
}

export interface RetentionItem {
  id: string;
  studentId: string;
  signals: string[];
  suggestedAction: string;
  status: "atencao" | "acompanhando" | "resolvido";
}

export interface ChatMessage {
  id: string;
  from: "assistente" | "familia";
  text: string;
  at: string;
}

export interface Conversation {
  id: string;
  studentId: string;
  messages: ChatMessage[];
  escalated: boolean;
}

export interface DB {
  school: School;
  teachers: Teacher[];
  classes: Klass[];
  students: Student[];
  records: Record_[];
  monthTracks: MonthTrack[];
  summaries: FamilySummary[];
  supportPlans: SupportPlan[];
  occurrences: Occurrence[];
  pareceres: Parecer[];
  alerts: Alert_[];
  retention: RetentionItem[];
  conversations: Conversation[];
  psychologist: Psychologist;
  instruments: Instrument[];
  assessments: Assessment[];
  accessLog: AccessLogEntry[];
  familyForm: FamilyFormData;
  questionSettings: QuestionSettings;
  schoolQuestions: SchoolQuestion[];
  audioSubmissions: AudioSubmission[];
}

// ---------- Caderno de avaliação (psicóloga escolar) ----------

export interface Psychologist {
  id: string;
  name: string;
  crp: string;
}

export type AssessmentStatus =
  | "solicitada"
  | "aguardando_autorizacao"
  | "em_andamento"
  | "devolutiva_pendente"
  | "concluida";

export const ASSESSMENT_STATUS_LABEL: Record<AssessmentStatus, string> = {
  solicitada: "Solicitada",
  aguardando_autorizacao: "Aguardando autorização da família",
  em_andamento: "Em andamento",
  devolutiva_pendente: "Devolutiva pendente",
  concluida: "Concluída",
};

export const DOMAINS = [
  "Funcionamento cognitivo",
  "Atenção e funções executivas",
  "Memória",
  "Linguagem",
  "Aprendizagem e desempenho acadêmico",
  "Aspectos emocionais e comportamentais",
  "Desenvolvimento",
  "Projetivos",
] as const;
export type Domain = (typeof DOMAINS)[number];

export interface Instrument {
  id: string;
  name: string;
  publisher: string;
  domain: Domain;
  ageRange: string;
  satepsiCheckedAt?: string;
}

export interface AssessmentSession {
  id: string;
  date: string;
  durationMin?: number;
  instrumentIds: string[];
  observations: string;
  attachments: string[];
  done: boolean;
}

export interface AssessmentResult {
  id: string;
  instrumentId: string;
  indexName: string;
  value: string;
  classification: string;
  note: string;
}

export const REPORT_SECTIONS = [
  { key: "identificacao", label: "Identificação" },
  { key: "demanda", label: "Descrição da demanda" },
  { key: "procedimento", label: "Procedimento" },
  { key: "analise", label: "Análise" },
  { key: "conclusao", label: "Conclusão" },
  { key: "referencias", label: "Referências" },
] as const;
export type ReportKey = (typeof REPORT_SECTIONS)[number]["key"];

export interface Assessment {
  id: string;
  studentId: string;
  status: AssessmentStatus;
  complaintSummary: string;
  complaint: string;
  referredBy: string;
  requestedBy: string;
  requestedAt: string;
  updatedAt: string;
  hypotheses: string;
  authorization?: { date: string; guardian: string; termFile: string };
  battery: { instrumentId: string; justification: string }[];
  sessions: AssessmentSession[];
  results: AssessmentResult[];
  report: Record<ReportKey, string>;
  feedback?: { date: string; participants: string };
  recommendations: { text: string; shared: boolean };
}

export interface AccessLogEntry {
  id: string;
  at: string;
  by: string;
  role: Role;
  what: string;
}

export const MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10"];

export const MONTH_LABEL: Record<string, string> = {
  "2026-07": "Julho",
  "2026-08": "Agosto",
  "2026-09": "Setembro",
  "2026-10": "Outubro",
};

export const TRACKS: { id: TrackId; label: string; description: string }[] = [
  {
    id: "aprendizagem",
    label: "Aprendizagem",
    description: "O que a criança aprendeu, por disciplina",
  },
  { id: "emocional", label: "Emocional", description: "Como a criança tem se sentido" },
  { id: "comportamental", label: "Comportamental", description: "Rotina, combinados e limites" },
  { id: "social", label: "Social", description: "Interação com os colegas" },
  { id: "casa", label: "Casa", description: "O que a família observa em casa" },
];

export const SITUATION_LABEL: Record<Situation, string> = {
  avancou: "Avançou",
  estavel: "Estável",
  atencao: "Atenção",
};

export const ROLE_LABEL: Record<Role, string> = {
  direcao: "Direção",
  coordenacao: "Coordenação",
  professora: "Professora",
  psicologa: "Psicóloga escolar",
};

// ---------- Perguntas de recorrência e Rodada de áudios ----------

/** De quanto em quanto tempo cada criança precisa ser comentada pela professora. */
export type RecurrenceCycle = "diario" | "semanal" | "quinzenal" | "mensal";

export const CYCLE_LABEL: Record<RecurrenceCycle, string> = {
  diario: "Diário",
  semanal: "Semanal",
  quinzenal: "Quinzenal",
  mensal: "Mensal",
};

/** Banco real: colunas `ciclo` e `perguntas_por_aluno` da tabela `escolas`. */
export interface QuestionSettings {
  cycle: RecurrenceCycle;
  /** quantas perguntas aparecem por aluno a cada áudio (1 a 5) */
  perStudent: number;
}

/** Trilhas que a professora responde. "Casa" fica de fora: quem responde é a família. */
export type QuestionTrack = Exclude<TrackId, "casa">;

/** Banco real: tabela `perguntas_escola` (escola_id, texto, trilha, ativa, ordem, sugestao_id). */
export interface SchoolQuestion {
  id: string;
  text: string;
  track: QuestionTrack;
  active: boolean;
  order: number;
  suggestionId?: string;
}

/** Banco real: tabela `perguntas_sugeridas` (catálogo do Kuida, igual para todas as escolas). */
export interface SuggestedQuestion {
  id: string;
  track: QuestionTrack;
  text: string;
  /** já vem adicionada quando a escola começa */
  isDefault?: boolean;
}

export const SUGGESTED_QUESTIONS: SuggestedQuestion[] = [
  { id: "sug-apr-1", track: "aprendizagem", isDefault: true, text: "Como a criança resolveu um desafio ou uma atividade hoje?" },
  { id: "sug-apr-2", track: "aprendizagem", text: "O que a criança contou, perguntou ou explicou durante a atividade?" },
  { id: "sug-apr-3", track: "aprendizagem", text: "Que palavra nova ou jeito novo de se expressar você percebeu?" },
  { id: "sug-apr-4", track: "aprendizagem", text: "Que situação envolveu contar, comparar, separar ou organizar coisas?" },
  { id: "sug-apr-5", track: "aprendizagem", text: "Como foi o uso de lápis, tesoura, massinha ou peças de encaixe?" },
  { id: "sug-apr-6", track: "aprendizagem", text: "Que pergunta ou ideia ela trouxe sobre algo novo?" },
  { id: "sug-emo-1", track: "emocional", isDefault: true, text: "Como a criança mostrou o que estava sentindo hoje? O que ela fez ou disse?" },
  { id: "sug-emo-2", track: "emocional", text: "Como ela reagiu quando algo não saiu como queria?" },
  { id: "sug-emo-3", track: "emocional", text: "Como foram a chegada e a despedida hoje?" },
  { id: "sug-com-1", track: "comportamental", text: "Como foi a autonomia na rotina: lanche, materiais, organização, banheiro?" },
  { id: "sug-com-2", track: "comportamental", text: "Como a criança lidou com a troca de uma atividade para outra?" },
  { id: "sug-com-3", track: "comportamental", text: "Como ela acompanhou os combinados da turma hoje?" },
  { id: "sug-com-4", track: "comportamental", text: "O que ela já faz sozinha e antes pedia ajuda?" },
  { id: "sug-soc-1", track: "social", isDefault: true, text: "Como foi a interação com os colegas hoje? Descreva um momento." },
  { id: "sug-soc-2", track: "social", text: "Em que momento ela ajudou, dividiu ou cooperou com alguém?" },
  { id: "sug-soc-3", track: "social", text: "Como foi a brincadeira no pátio ou no parque hoje?" },
];

/**
 * Envio da rodada. Banco real: tabela `mensagens` com canal "app"
 * (aluno_id, turma_id, professora_id, enviada_em, tipo, duracao_seg, texto, status).
 * O arquivo de áudio não é guardado na demonstração.
 */
export interface AudioSubmission {
  id: string;
  studentId: string;
  klassId: string;
  teacherId: string;
  /** data e hora do envio, ISO */
  at: string;
  kind: "audio" | "texto";
  durationSec?: number;
  text?: string;
  status: "recebida";
}
