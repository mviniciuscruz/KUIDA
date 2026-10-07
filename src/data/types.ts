// Camada de dados — tipos. Trocar por Postgres depois sem mexer na UI.

export type Role = "direcao" | "coordenacao" | "professora";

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
};
