import type { FamilyFormData } from "./family-form";
// Camada de dados — tipos. Trocar por Postgres depois sem mexer na UI.

/**
 * Banco real: tabela `usuario_perfis` (migração 0007) — uma pessoa pode ter vários perfis.
 * "responsavel" não fica nela: vem das tabelas `responsaveis` e `responsavel_aluno`,
 * ligadas ao mesmo login.
 */
export type Role = "direcao" | "coordenacao" | "professora" | "psicologa" | "responsavel" | "aluno";

export type TrackId = "aprendizagem" | "emocional" | "comportamental" | "social" | "casa";

/** Trilhas de um registro: as cinco trilhas e o acompanhamento do plano de inclusão. */
export type RecordTrack = TrackId | "inclusao";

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
  /**
   * "Mostrar à família o humor da chegada" — só a direção liga; desligado por padrão.
   * Banco real: coluna `escolas.familia_ve_humor`, lida por `familia_painel`.
   */
  showArrivalMoodToFamily?: boolean;
}

export interface Teacher {
  id: string;
  name: string;
  role: Role;
}

export interface Klass {
  id: string;
  name: string;
  stage: "Educação Infantil" | "Ensino Fundamental" | "Ensino Médio";
  ageRange: string;
  teacherId: string;
  assistantTeacherId?: string;
  /** ano letivo; turma antiga sem o campo vale o ano da demonstração */
  schoolYear?: number;
  /** turma inativa some das escolhas do dia a dia, mas guarda o histórico; sem o campo = ativa */
  active?: boolean;
}

/** Endereço completo. Banco real: colunas `end_*`; só direção e coordenação leem. */
export interface Address {
  cep: string;
  street: string;
  number: string;
  complement?: string;
  district: string;
  city: string;
  state: string;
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
  /**
   * Banco real: coluna `alunos.faixa_distancia`. O n8n calcula a distância uma vez e grava só a
   * faixa; o painel de Deslocamento nunca lê o endereço. null = CEP não informado.
   */
  distanceBand: DistanceBand | null;
  // ---- cadastro (só direção e coordenação leem; regras em cadastro.ts) ----
  /** matrícula na escola: a chave da importação, junto com o CPF */
  enrollment?: string;
  /** só números */
  cpf?: string;
  email?: string;
  /** só números, com DDD */
  phone?: string;
  address?: Address;
  /** campos alterados na escola: a importação não troca estes */
  schoolEdited?: string[];
  /** o que o sistema da escola mandou por último, para "Voltar a usar os dados do sistema" */
  systemData?: Record<string, string>;
}

export interface Record_ {
  id: string;
  studentId: string;
  klassId: string;
  teacherId: string;
  date: string; // ISO yyyy-mm-dd
  text: string;
  track: RecordTrack;
  /** meta do plano de inclusão que este registro acompanha. Banco real: `registros.meta_inclusao_id` */
  inclusionGoalId?: string;
  discipline?: Discipline;
  /** registro que envolve outro aluno — nome do colega nunca vai para a família */
  involvesOtherStudentId?: string;
  isSupportData: boolean;
  status: "confirmado" | "pendente";
  /** registro criado a partir de um depoimento da família ("Levar para a trilha Casa") */
  testimonialId?: string;
  /** Banco real: coluna `registros.restrito_direcao`. Nunca vai para a família. */
  restrictedToDirection?: boolean;
  /**
   * "Versão para a família": o único texto deste registro que o portal mostra.
   * Banco real: tabela `registro_liberacoes` (texto, quem liberou, quando); `familia_painel`
   * devolve só esta versão, nunca `registros.texto`.
   */
  familyRelease?: FamilyRelease;
  /** Quem escreveu e com qual perfil estava. Banco real: `registros.autor_id` e `registros.autor_perfil`. */
  authorId?: string;
  authorName?: string;
  authorRole?: Role;
  /** Relato gravado em áudio: só os metadados; o arquivo não é guardado. */
  audio?: RecordAudio;
  /** "Áudio da turma" de onde este registro saiu. Banco real: `registros.audio_turma_id`. */
  classAudioId?: string;
  /**
   * Alerta do Guardião neste registro (ou marcado pela equipe). Enquanto está aberto, o registro
   * não é aprovado sem decisão escrita e nada dele chega à família.
   * Banco real: tabela `registro_alertas` (tipo, trecho, situação, decisão, quem, quando).
   */
  guardianAlert?: RecordAlert;
  /** "Caminho do registro": cada passo com quem fez e quando. Banco real: `registro_caminho`. */
  trail?: RecordStep[];
  /** Texto como foi falado, quando a coordenação ajustou ao aprovar. */
  originalText?: string;
  /**
   * Campos de experiência (BNCC, educação infantil) confirmados por uma pessoa. Sem este campo,
   * a tela mostra só a sugestão do Kuida. Lista vazia = "sem campo" confirmado.
   * Banco real: `registro_campos` (registro, campo, quem confirmou, quando).
   */
  fields?: { ids: ExperienceField[]; by: string; at: string };
  /** Liberação que saiu do portal sozinha por causa de um alerta novo. Banco real: `registro_liberacoes.recolhido_em`. */
  familyWithdrawal?: { at: string; reason: string; release: FamilyRelease };
}

/** Os cinco campos de experiência da BNCC para a educação infantil. */
export type ExperienceField = "eu_outro_nos" | "corpo_gestos" | "tracos_sons" | "escuta_fala" | "espacos_tempos";

export const EXPERIENCE_FIELDS: { id: ExperienceField; label: string }[] = [
  { id: "eu_outro_nos", label: "O eu, o outro e o nós" },
  { id: "corpo_gestos", label: "Corpo, gestos e movimentos" },
  { id: "tracos_sons", label: "Traços, sons, cores e formas" },
  { id: "escuta_fala", label: "Escuta, fala, pensamento e imaginação" },
  { id: "espacos_tempos", label: "Espaços, tempos, quantidades, relações e transformações" },
];

/** Caminho do parecer e da mini-história: rascunho → coordenação → família. */
export type PedagogyStatus = "rascunho" | "em_aprovacao" | "devolvido" | "aprovado" | "liberado";

export const PEDAGOGY_STATUS_LABEL: Record<PedagogyStatus, string> = {
  rascunho: "Rascunho",
  em_aprovacao: "Com a coordenação",
  devolvido: "Devolvido para ajuste",
  aprovado: "Aprovado",
  liberado: "Liberado para a família",
};

/** O que parecer e mini-história têm em comum. */
export interface PedagogyFlow {
  status: PedagogyStatus;
  authorId: string;
  authorName: string;
  createdAt: string;
  returnComment?: string;
  approvedBy?: string;
  approvedAt?: string;
  releasedBy?: string;
  releasedAt?: string;
}

/** Uma frase do parecer. Com `recordId`, veio de um registro aprovado (a "origem"). */
export interface ReportSentence {
  id: string;
  text: string;
  recordId?: string;
  /** texto do registro quando a frase entrou: se o registro for corrigido depois, o parecer pede revisão */
  snapshot?: string;
  addedAt: string;
  /** escrita à mão pela professora (selo "Escrito pela professora") */
  handwritten?: true;
}

export interface ReportSection {
  /** campo de experiência (infantil) ou trilha (fundamental) */
  key: string;
  label: string;
  sentences: ReportSentence[];
}

/**
 * Parecer descritivo com origem. Banco real: `pareceres_descritivos` + `parecer_frases`
 * (cada frase aponta para `registros.id`); a família lê só `familia_parecer(id)`.
 */
export interface DescriptiveReport extends PedagogyFlow {
  id: string;
  studentId: string;
  klassId: string;
  periodId: string;
  periodLabel: string;
  from: string;
  to: string;
  sections: ReportSection[];
}

/** Mini-história: texto curto com título, a partir de 1 a 5 registros aprovados. Banco real: `mini_historias`. */
export interface MiniStory extends PedagogyFlow {
  id: string;
  studentId: string;
  klassId: string;
  title: string;
  text: string;
  sources: { recordId: string; snapshot: string }[];
  illustrationId?: string;
}

/** Produção da criança no portfólio. Na demonstração, a imagem é sempre uma ilustração do projeto. */
export interface Production {
  id: string;
  studentId: string;
  date: string;
  title: string;
  description: string;
  illustrationId: string;
}

/** Autorização de uso de imagem de UMA criança. Banco real: `autorizacoes_imagem`. */
export interface ImageConsent {
  studentId: string;
  authorized: boolean;
  registeredBy: string;
  registeredAt: string;
}

/** "De olho hoje": as crianças da vez no rodízio de uma turma, num dia letivo. */
export interface WatchList {
  klassId: string;
  /** dia letivo da lista (segunda a sexta) */
  date: string;
  studentIds: string[];
  /** quantos registros e envios cada criança tinha quando a lista foi montada: o que vier depois conta como "Registrado" */
  baseline: Record<string, number>;
  createdAt: string;
}

/** "Simular sem internet": o que ficou guardado esperando a conexão voltar. */
export interface OfflineItem {
  id: string;
  kind: "rodada" | "audio_turma";
  label: string;
  queuedAt: string;
  /** dados do envio (JSON) */
  payload: unknown;
}

export interface OfflineState {
  on: boolean;
  queue: OfflineItem[];
  /** envios já feitos: o mesmo item nunca é enviado duas vezes */
  sentIds: string[];
}

/** Regras fixas do Guardião para o texto de um registro. */
export type GuardianRuleType = "diagnostico" | "saude" | "comparacao" | "juizo_familia" | "violencia" | "outro";

export const GUARDIAN_RULE_LABEL: Record<GuardianRuleType, string> = {
  diagnostico: "Diagnóstico ou rótulo",
  saude: "Saúde",
  comparacao: "Comparação entre crianças",
  juizo_familia: "Juízo sobre a família",
  violencia: "Suspeita de violência",
  outro: "Outro ponto para conferir",
};

export interface GuardianHit {
  type: GuardianRuleType;
  /** trecho do texto (ou a anotação de quem marcou) */
  excerpt: string;
}

export interface RecordAlert {
  hits: GuardianHit[];
  status: "aberto" | "resolvido";
  raisedBy: string;
  raisedAt: string;
  resolution?: { note: string; by: string; at: string };
}

export type RecordStepKind =
  | "falado" | "escrito" | "separado" | "em_duvida" | "duvida_respondida" | "conferido" | "alerta"
  | "alerta_resolvido" | "aprovado" | "liberado" | "recolhido" | "restrito" | "providencia" | "encerrado";

export interface RecordStep {
  step: RecordStepKind;
  /** quem fez: uma pessoa, "Kuida" ou "Guardião" */
  by: string;
  /** data (e hora, quando houver), sem fuso */
  at: string;
  note?: string;
}

/**
 * Um "Áudio da turma": um áudio (ou texto) só, que fala de várias crianças.
 * O arquivo de áudio nunca é guardado; ficam só os trechos separados.
 * Banco real: `audios_turma` + `audio_turma_trechos` (RLS: só quem enviou).
 */
export interface ClassAudioSegment {
  id: string;
  /** vazio quando o trecho é restrito: aí o texto mora só no caso restrito */
  text: string;
  outcome: "registro" | "duvida" | "restrito" | "descartado";
  recordId?: string;
  doubtId?: string;
  caseId?: string;
}

export interface ClassAudio {
  id: string;
  klassId: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  at: string;
  source: "exemplo" | "texto";
  durationSec?: number;
  segments: ClassAudioSegment[];
}

export type ClassAudioDoubtKind = "nome_repetido" | "varias_criancas" | "fora_da_turma" | "sem_nome";

/**
 * Trecho que o Kuida não soube de quem é. Nada é gravado em ficha até a pessoa responder.
 * Banco real: `audio_turma_duvidas` (RLS: só quem enviou o áudio).
 */
export interface ClassAudioDoubt {
  id: string;
  audioId: string;
  segmentId: string;
  klassId: string;
  authorId: string;
  /** vazio quando há suspeita de violência: o trecho mora só no caso restrito */
  excerpt: string;
  kind: ClassAudioDoubtKind;
  /** nome ou apelido citado */
  mention?: string;
  candidateIds: string[];
  createdAt: string;
  status: "aberta" | "respondida" | "descartada";
  answeredAt?: string;
  studentId?: string;
  caseId?: string;
}

/**
 * Registro com suspeita de violência: fica fora de `records`, só a direção e quem relatou enxergam.
 * Banco real: `registros` com `restrito_direcao = true` + `casos_restritos`; a RLS só devolve a
 * linha para a direção e para o autor, então painéis, sugestões, busca e portal nunca a leem.
 */
export interface RestrictedCase {
  id: string;
  origin: "audio_turma" | "alerta_marcado";
  /** relato original, como foi falado ou escrito */
  text: string;
  at: string;
  reporterId: string;
  reporterName: string;
  reporterRole: Role;
  klassId: string;
  /** ausente enquanto quem relatou não confirma de qual criança falava */
  studentId?: string;
  candidateIds: string[];
  doubtId?: string;
  audioId?: string;
  /** além da direção, quem pode ver que o caso existe (quem relatou e quem marcou) */
  viewerIds: string[];
  status: "aberto" | "encerrado";
  notes: { text: string; by: string; at: string }[];
  trail: RecordStep[];
  /** o registro que saiu da ficha, quando o caso nasceu de "Marcar alerta neste registro" */
  record?: Record_;
}

/**
 * Metadados do áudio de um relato — os mesmos de AudioSubmission (tipo, duração, quando).
 * Banco real: `registros.audio_duracao_seg` e `registros.audio_em`.
 */
export type RecordAudio = { kind: "audio"; durationSec: number; at: string };

export interface FamilyRelease {
  text: string;
  /** nome de quem liberou (coordenação ou direção, nunca quem escreveu o registro) */
  by: string;
  byId: string;
  at: string;
  /** "É algo para atenção da família": a novidade sai com o bloco "Como ajudar em casa". */
  attention?: boolean;
  /** até 3 dicas da biblioteca "Como ajudar em casa" escolhidas pela coordenação. Banco real: `registro_liberacoes.dicas` */
  tipIds?: string[];
}

/**
 * Acesso de um responsável ao portal de UM filho.
 * Banco real: colunas `responsavel_aluno.acesso_suspenso` e `responsavel_aluno.ultimo_acesso`.
 */
export interface FamilyAccess {
  personId: string;
  studentId: string;
  suspended?: { by: string; at: string };
  lastAccessAt?: string;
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
  | "conflito_repetido"
  | "preocupacao_familia_sem_resposta"
  | "recado_encaminhado_direcao"
  | "crise_saude"
  | "passou_mal";

export interface Alert_ {
  id: string;
  studentId: string;
  rule: AlertRule;
  reason: string;
  suggestedAction: string;
  createdAt: string;
  status: "aberto" | "encerrado";
  resolution?: { note: string; by: string; at: string };
  /** depoimento que abriu o alerta (regra "preocupacao_familia_sem_resposta") */
  testimonialId?: string;
  /** recado do dia que abriu o alerta (regra "recado_encaminhado_direcao") */
  dailyNoteId?: string;
  /** quando preenchido, só este perfil vê o alerta. Banco real: coluna `alertas.destinatario` */
  onlyFor?: Role;
  /** item do Diário do dia que abriu o alerta (regra "passou_mal") */
  diaryEntryId?: string;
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
  /** Só as diferenças em relação ao padrão da matriz. Banco real: `perfil_permissoes`. */
  permissionOverrides: PermissionOverride[];
  /** Quem mudou o quê e quando na matriz. Banco real: `perfil_permissoes_historico`. */
  permissionLog: PermissionChange[];
  /** Kuida Voo: tudo do Pouso fica aqui e só voo.ts lê */
  voo: VooData;
  people: Person[];
  invites: Invite[];
  familyAccess: FamilyAccess[];
  familyForm: FamilyFormData;
  questionSettings: QuestionSettings;
  schoolQuestions: SchoolQuestion[];
  audioSubmissions: AudioSubmission[];
  meetings: Meeting[];
  meetingParticipants: MeetingParticipant[];
  meetingRecordings: MeetingRecording[];
  meetingMinutes: MeetingMinutes[];
  meetingDeliveries: MeetingDelivery[];
  attendance: AttendanceMark[];
  testimonials: FamilyTestimonial[];
  dailyNotes: DailyNote[];
  familyCircles: FamilyCircle[];
  academicSources: AcademicSource[];
  academicLinks: AcademicLink[];
  academicResults: AcademicResult[];
  academicImports: AcademicImport[];
  inclusionPlans: InclusionPlan[];
  healthCares: HealthCare[];
  legalChecklist: LegalChecklistMark[];
  /** Sugestão semanal (copiloto pedagógico). Banco real: `sugestoes_semanais` + `combinados`. */
  weeklySuggestions: WeeklySuggestion[];
  /** Diário do dia: quem tem o diário ligado e quais itens. Banco real: `diario_config`. */
  diarySettings: DiarySetting[];
  /** Diário do dia: cada item lançado. Banco real: `diario_itens`. */
  diaryEntries: DiaryEntry[];
  /** Avaliações resumidas da psicóloga. Banco real: `psico_avaliacoes` (RLS: psicóloga, coordenação e direção). */
  psyEvaluations: PsyEvaluation[];
  /** Sugestões de acompanhamento com a psicóloga. Banco real: `psico_acompanhamentos`. */
  psyFollowUps: PsyFollowUp[];
  /** Áudio da turma: um áudio só para várias crianças. Banco real: `audios_turma`. */
  classAudios: ClassAudio[];
  /** Trechos em dúvida, esperando a resposta de quem enviou. Banco real: `audio_turma_duvidas`. */
  classAudioDoubts: ClassAudioDoubt[];
  /** Registros restritos (suspeita de violência). Banco real: `casos_restritos`. */
  restrictedCases: RestrictedCase[];
  /** Versão dos dados de exemplo do diário já aplicada aos dados salvos (migração sem perder lançamentos). */
  diaryVersion?: number;
  /** "De olho hoje": a lista de cada turma em cada dia, salva para não mudar ao longo do dia. Banco real: `de_olho_hoje`. */
  watchLists: WatchList[];
  /** Pareceres descritivos com origem. Banco real: `pareceres_descritivos`. */
  descriptiveReports: DescriptiveReport[];
  miniStories: MiniStory[];
  productions: Production[];
  imageConsents: ImageConsent[];
  /** Demonstração de "sem internet"; no aplicativo real isso mora no aparelho, não no banco. */
  offline: OfflineState;
  /** Pessoas ligadas aos alunos: uma ficha por pessoa. Banco real: `pessoas_do_aluno`. */
  contacts: Contact[];
  /** Ligação pessoa × aluno, com os papéis. Banco real: `aluno_pessoas`. */
  studentLinks: StudentLink[];
  /** Histórico das importações de cadastro. Banco real: `importacoes_cadastro`. */
  importRuns: ImportRun[];
  /** Códigos de trajetória gerados pela família. Banco real: `trajetoria_codigos` (fora do banco da escola). */
  trajectoryCodes: TrajectoryCode[];
  /** Trajetórias trazidas pela família de outra escola: só leitura, fora dos painéis. Banco real: `trajetorias_recebidas`. */
  receivedTrajectories: ReceivedTrajectory[];
  /** Alunos que saíram: a família continua vendo a trajetória. Banco real: `trajetorias_guardadas`. */
  formerStudents: FormerStudent[];
  /** Chamados de suporte do Kuida. Banco real: `suporte_chamados` (fora do banco da escola). */
  supportTickets: SupportTicket[];
}

// ---------- Ajuda e suporte ----------

export type TicketStatus = "novo" | "em_atendimento" | "aguardando_voce" | "resolvido";
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  novo: "Novo",
  em_atendimento: "Em atendimento",
  aguardando_voce: "Aguardando você",
  resolvido: "Resolvido",
};

/** Uma fala da conversa com o assistente; a do assistente sempre aponta o artigo de onde veio. */
export interface SupportChatLine {
  from: "pessoa" | "assistente";
  text: string;
  articleId?: string;
  articleTitle?: string;
}

export interface SupportMessage {
  id: string;
  from: "pessoa" | "suporte";
  author: string;
  text: string;
  at: string;
}

export interface SupportTicket {
  id: string;
  number: number;
  ownerId: string;
  ownerName: string;
  /** perfil em uso quando abriu */
  ownerRole: Role;
  /** de que lado o chamado nasceu: equipe da escola ou família. Nunca se misturam. */
  audience: "escola" | "familia";
  subject: string;
  description: string;
  /** tela de origem, preenchida sozinha */
  origin: string;
  /** assunto que vai direto para uma pessoa (cobrança, LGPD…) */
  urgentTopic?: string;
  chat: SupportChatLine[];
  status: TicketStatus;
  messages: SupportMessage[];
  createdAt: string;
  resolvedAt?: string;
  rating?: number;
  ratingNote?: string;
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

export type PermissionAction = "ver" | "criar" | "editar" | "aprovar" | "excluir" | "compartilhar";

export type PermissionModule =
  | "visao_geral" | "turmas" | "alunos" | "registros" | "rodada" | "reunioes" | "aprovacoes" | "alertas"
  | "ficha_familia" | "avaliacoes" | "caderno" | "radar" | "deslocamento" | "conversas" | "inclusao" | "notas"
  | "pessoas" | "configuracoes" | "permissoes" | "portal_familia" | "sugestoes" | "paineis" | "diario" | "acompanhamento"
  | "audio_turma" | "casos_restritos" | "pedagogico" | "voo";

/**
 * Uma célula da matriz que a direção mudou em relação ao padrão.
 * Banco real: `perfil_permissoes` (escola, perfil, modulo, acao, permitido); as travas
 * ficam nas políticas de acesso (RLS) e não dependem desta tabela.
 */
export interface PermissionOverride {
  role: Role;
  module: PermissionModule;
  action: PermissionAction;
  allowed: boolean;
}

/** Banco real: `perfil_permissoes_historico` (quem, quando, o quê). */
export interface PermissionChange {
  id: string;
  /** data e hora em ISO */
  at: string;
  by: string;
  what: string;
  /** perfil com que a pessoa agiu (entradas antigas não têm) */
  role?: Role;
  /** "matriz" = marcação na matriz de permissões; "pei" = liberar/recolher o PEI para a família. Sem valor = matriz. */
  kind?: PermissionAuditKind;
}

/** Banco real: coluna `tipo` de `permissoes_auditoria`. */
export type PermissionAuditKind = "matriz" | "pei";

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

export const INCLUSION_TRACK_LABEL = "Plano de inclusão";

/** Nome da trilha de um registro (as cinco trilhas ou "Plano de inclusão"). */
export const trackLabel = (id: string) =>
  id === "inclusao" ? INCLUSION_TRACK_LABEL : (TRACKS.find((t) => t.id === id)?.label ?? "");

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
  responsavel: "Responsável (família)",
  aluno: "Aluno (ensino médio)",
};

// ---------- Login de demonstração, perfis por pessoa e Pessoas da escola ----------

/** Filho ligado a um responsável. Banco real: tabela `responsavel_aluno`. */
export interface PersonChild {
  studentId: string;
  /** texto livre curto, com as palavras da família: "mãe", "avó", "pai"... */
  relation: string;
}

/**
 * Banco real: `usuarios` (um login por pessoa) + `usuario_perfis` (os perfis da escola; o
 * "principal" é o mais forte: direção > coordenação > professora) + `responsaveis` e
 * `responsavel_aluno` (quando também é família). Na demonstração a senha é a mesma para
 * todas as contas e não fica guardada aqui.
 */
export interface Person {
  id: string;
  name: string;
  email: string;
  /** só números, com DDD */
  whatsapp?: string;
  roles: Role[];
  /** turmas em que dá aula, quando tem "professora" */
  klassIds: string[];
  /** filhos, quando tem "responsavel" */
  children: PersonChild[];
  /** registro profissional, quando tem "psicologa" */
  crp?: string;
  /** o próprio aluno, quando tem "aluno" (só ensino médio, só o Kuida Voo) */
  studentId?: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

/** Banco real: tabelas `convites` (equipe) e `convites_familia` (responsáveis). */
export interface Invite {
  id: string;
  name: string;
  email: string;
  whatsapp?: string;
  roles: Role[];
  klassIds: string[];
  children: PersonChild[];
  crp?: string;
  createdBy: string;
  createdAt: string;
  /** 7 dias depois de criado */
  expiresAt: string;
  status: "pendente" | "aceito" | "cancelado";
}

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
  /** meta do plano de inclusão que a professora marcou. Banco real: `mensagens.meta_inclusao_id` */
  inclusionGoalId?: string;
}

// ---------- Reuniões com a família ----------
// Datas e horas deste módulo são ISO locais sem fuso ("2026-12-10T17:30").

export type MeetingMode = "presencial" | "teams" | "meet";

export type MeetingStatus =
  | "agendada"
  | "aguardando_consentimento"
  | "pronta"
  | "processando"
  | "ata_em_revisao"
  | "ata_aprovada"
  | "em_assinatura"
  | "assinada"
  | "cancelada";

export const MEETING_STATUS_LABEL: Record<MeetingStatus, string> = {
  agendada: "Agendada",
  aguardando_consentimento: "Aguardando o sim dos responsáveis",
  pronta: "Pronta para acontecer",
  processando: "Preparando a ata",
  ata_em_revisao: "Ata em revisão",
  ata_aprovada: "Ata aprovada",
  em_assinatura: "Em assinatura",
  assinada: "Assinada",
  cancelada: "Cancelada",
};

export const MEETING_MODE_LABEL: Record<MeetingMode, string> = {
  presencial: "Presencial",
  teams: "Microsoft Teams",
  meet: "Google Meet",
};

/** Banco real: tabela `reunioes`. */
export interface Meeting {
  id: string;
  studentId: string;
  /** id da pessoa da escola que conduz a reunião */
  conductedBy: string;
  mode: MeetingMode;
  subject: string;
  /** data e hora marcadas, ISO */
  scheduledAt: string;
  /** link do Teams ou do Meet, quando a reunião é online */
  link?: string;
  status: MeetingStatus;
  /** null enquanto os responsáveis não decidiram; só é true com o sim de todos */
  willRecord: boolean | null;
}

export type SignStatus = "pendente" | "enviada" | "visualizou" | "assinou" | "recusou";

export const SIGN_STATUS_LABEL: Record<SignStatus, string> = {
  pendente: "Ainda não enviada",
  enviada: "Enviada, aguardando",
  visualizou: "Visualizou",
  assinou: "Assinou",
  recusou: "Recusou",
};

/** Banco real: tabela `reuniao_participantes`. */
export interface MeetingParticipant {
  id: string;
  meetingId: string;
  role: "responsavel" | "escola";
  /** login do responsável, quando ele tem conta. Banco real: `reuniao_participantes.responsavel_id` */
  personId?: string;
  name: string;
  email?: string;
  whatsapp?: string;
  /** resposta ao pedido de gravação; null = ainda não respondeu */
  consent: boolean | null;
  consentAt?: string;
  signStatus: SignStatus;
  signedAt?: string;
}

/**
 * Banco real: tabela `reuniao_gravacoes`.
 * O arquivo de áudio NÃO é guardado na demonstração: só os dados da gravação.
 */
export interface MeetingRecording {
  id: string;
  meetingId: string;
  kind: "reuniao" | "resumo_falado";
  origin: "app" | "teams" | "meet";
  durationSec: number;
  /** 90 dias depois da gravação — prazo provisório, decisão do advogado */
  deleteAt: string;
}

export interface MinutesAlert {
  type: string;
  excerpt: string;
}

export type MinutesStatus =
  | "em_revisao"
  | "aprovada"
  | "substituida"
  | "em_assinatura"
  | "assinada"
  | "recusada";

/** Banco real: tabela `reuniao_atas`. */
export interface MeetingMinutes {
  id: string;
  meetingId: string;
  version: number;
  agenda: string[];
  points: string[];
  agreements: string[];
  nextSteps: string[];
  text: string;
  /** alertas do Guardião: trechos que uma pessoa precisa conferir antes de aprovar */
  alerts: MinutesAlert[];
  alertsResolved: boolean;
  alertsNote?: string;
  status: MinutesStatus;
  /** id de quem aprovou */
  approvedBy?: string;
  approvedAt?: string;
}

export type DeliveryKind =
  | "pedido_consentimento"
  | "link_reuniao"
  | "copia_gravacao"
  | "pedido_assinatura"
  | "ata_assinada";

export const DELIVERY_LABEL: Record<DeliveryKind, string> = {
  pedido_consentimento: "Pedido de consentimento para gravar",
  link_reuniao: "Link da reunião",
  copia_gravacao: "Cópia da gravação",
  pedido_assinatura: "Pedido de assinatura da ata",
  ata_assinada: "Ata assinada",
};

/** Banco real: tabela `reuniao_envios`. */
export interface MeetingDelivery {
  id: string;
  meetingId: string;
  participantId: string;
  kind: DeliveryKind;
  channel: "whatsapp" | "email";
  /** link fictício na demonstração */
  link?: string;
  expiresAt?: string;
  at: string;
}

// ---------- Deslocamento até a escola ----------

export type DistanceBand = "ate_1km" | "1_3km" | "3_5km" | "mais_5km";

export const DISTANCE_BANDS: DistanceBand[] = ["ate_1km", "1_3km", "3_5km", "mais_5km"];

export const DISTANCE_BAND_LABEL: Record<DistanceBand, string> = {
  ate_1km: "Até 1 km",
  "1_3km": "De 1 a 3 km",
  "3_5km": "De 3 a 5 km",
  mais_5km: "Mais de 5 km",
};

export type ArrivalMood = "feliz" | "triste" | "neutro" | "pensativo" | "falante";

/** Banco real: tabela `chamada_marcacoes` (chamada pelo WhatsApp). */
export interface AttendanceMark {
  id: string;
  studentId: string;
  klassId: string;
  /** yyyy-mm-dd */
  date: string;
  present: boolean;
  late: boolean;
  /** humor na chegada; null quando faltou */
  mood: ArrivalMood | null;
}

// ---------- Depoimentos da família ----------

export type TestimonialChannel = "whatsapp" | "app_familia" | "presencial";

export const TESTIMONIAL_CHANNEL_LABEL: Record<TestimonialChannel, string> = {
  whatsapp: "WhatsApp da escola",
  app_familia: "App da família",
  presencial: "Pessoalmente",
};

export type TestimonialKind = "sobre_a_crianca" | "elogio" | "sugestao" | "preocupacao";

export const TESTIMONIAL_KINDS: TestimonialKind[] = ["sobre_a_crianca", "elogio", "sugestao", "preocupacao"];

export const TESTIMONIAL_KIND_LABEL: Record<TestimonialKind, string> = {
  sobre_a_crianca: "Sobre a criança",
  elogio: "Elogio",
  sugestao: "Sugestão",
  preocupacao: "Preocupação",
};

export type TestimonialStatus = "novo" | "lido" | "respondido" | "arquivado";

export const TESTIMONIAL_STATUS_LABEL: Record<TestimonialStatus, string> = {
  novo: "Novo",
  lido: "Lido",
  respondido: "Respondido",
  arquivado: "Arquivado",
};

export type GuardianFlagType = "outra_crianca" | "saude" | "violencia" | "juizo_outra_familia";

export const GUARDIAN_FLAG_LABEL: Record<GuardianFlagType, string> = {
  outra_crianca: "Menção a outra criança",
  saude: "Dado de saúde",
  violencia: "Suspeita de violência ou negligência",
  juizo_outra_familia: "Juízo sobre outra família",
};

/** O que o Guardião marcaria no texto. */
export interface GuardianFlag {
  type: GuardianFlagType;
  excerpt: string;
}

/**
 * O que a família conta espontaneamente, sem formulário e sem pergunta da escola.
 * Banco real: tabela `depoimentos_familia`.
 */
export interface FamilyTestimonial {
  id: string;
  studentId: string;
  /** nome do responsável */
  authorName: string;
  /** quem enviou pelo portal da família. Banco real: `depoimentos_familia.responsavel_id` */
  authorPersonId?: string;
  /** "mãe", "pai", "avó", "responsável"... */
  relation: string;
  /** ISO local sem fuso: "2026-10-07T08:10" */
  receivedAt: string;
  /** presencial = a escola anotou o que o responsável disse na porta (ver registeredBy) */
  channel: TestimonialChannel;
  /** áudio: só a transcrição e a duração; o arquivo não é guardado na demonstração */
  format: "texto" | "audio";
  durationSec?: number;
  /** texto ou transcrição */
  text: string;
  /** sugerido automaticamente e sempre corrigível pela coordenação */
  kind: TestimonialKind;
  guardianFlags: GuardianFlag[];
  status: TestimonialStatus;
  /** resposta da escola à família */
  reply?: { text: string; by: string; at: string };
  /** Banco real: tabela `depoimento_leituras` */
  readBy: { by: string; at: string }[];
  /** notas internas para a coordenação — nunca vão para a família. Banco real: `depoimento_notas` */
  internalNotes: { text: string; by: string; at: string }[];
  /** nunca usado em divulgação: só vira true quando a família responde sim ao pedido da direção */
  marketingConsent: boolean;
  marketingRequest?: { by: string; at: string; answeredAt?: string };
  /** quem anotou, quando o canal é presencial */
  registeredBy?: string;
  /** registro da trilha Casa criado a partir deste depoimento */
  recordId?: string;
}

// ---------- Recado do dia ----------

export type DailyNoteReason =
  | "dormiu_mal"
  | "comeu_pouco"
  | "triste_chateado"
  | "aconteceu_algo"
  | "sem_animo"
  | "dor_mal_estar"
  | "remedio"
  | "outro";

export const DAILY_NOTE_REASONS: DailyNoteReason[] = [
  "dormiu_mal",
  "comeu_pouco",
  "triste_chateado",
  "aconteceu_algo",
  "sem_animo",
  "dor_mal_estar",
  "remedio",
  "outro",
];

export const DAILY_NOTE_REASON_LABEL: Record<DailyNoteReason, string> = {
  dormiu_mal: "Dormiu mal",
  comeu_pouco: "Comeu pouco",
  triste_chateado: "Está triste ou chateado",
  aconteceu_algo: "Aconteceu algo em casa",
  sem_animo: "Acordou sem ânimo",
  dor_mal_estar: "Está com dor ou mal-estar",
  remedio: "Está tomando remédio",
  outro: "Outro",
};

/** Emoji suave que acompanha o texto do motivo (nunca sozinho). */
export const DAILY_NOTE_REASON_EMOJI: Record<DailyNoteReason, string> = {
  dormiu_mal: "😴",
  comeu_pouco: "🍽️",
  triste_chateado: "😢",
  aconteceu_algo: "🏠",
  sem_animo: "🌥️",
  dor_mal_estar: "🤒",
  remedio: "💊",
  outro: "💬",
};

/**
 * A família avisa a professora sobre como a criança está HOJE.
 * Banco real: tabela `recados_do_dia`.
 */
export interface DailyNote {
  id: string;
  studentId: string;
  klassId: string;
  authorName: string;
  /** quem enviou pelo portal da família. Banco real: `recados_do_dia.responsavel_id` */
  authorPersonId?: string;
  /** "mãe", "pai", "avó", "responsável"... */
  relation: string;
  /** ISO local sem fuso: "2026-10-10T06:35" */
  sentAt: string;
  /** yyyy-mm-dd — o dia a que o recado se refere */
  forDate: string;
  reasons: DailyNoteReason[];
  /** até 500 caracteres; no áudio, é a transcrição */
  text?: string;
  /** áudio: só a transcrição e a duração; o arquivo não é guardado na demonstração */
  format: "texto" | "audio";
  durationSec?: number;
  channel: "whatsapp" | "app_familia";
  guardianFlags: GuardianFlag[];
  /** quando a professora (ou a coordenação) toca em "Ciente" */
  seenBy?: { by: string; at: string; role?: Role };
  /** resposta curta e opcional da professora */
  teacherReply?: { text: string; at: string };
  /**
   * professora = só a professora da turma age (a coordenação acompanha);
   * coordenacao = professora + destaque para a coordenação (remédio ou mal-estar);
   * direcao = suspeita de violência ou negligência: só a direção lê.
   */
  routedTo: "professora" | "coordenacao" | "direcao";
}

// ---------- Família da criança ----------
// A escola não classifica a família. A família conta, com as palavras dela, quem cuida da criança.

export type CustodyKind = "compartilhada" | "unilateral" | "outra";

export const CUSTODY_LABEL: Record<CustodyKind, string> = {
  compartilhada: "Compartilhada",
  unilateral: "Unilateral",
  outra: "Outra (ver documento)",
};

export type CommemorativeDatesPref = "comemora_normalmente" | "prefere_dia_da_familia" | "conversar_antes";

export const COMMEMORATIVE_PREFS: CommemorativeDatesPref[] = [
  "comemora_normalmente",
  "prefere_dia_da_familia",
  "conversar_antes",
];

export const COMMEMORATIVE_LABEL: Record<CommemorativeDatesPref, string> = {
  comemora_normalmente: "Comemora normalmente",
  prefere_dia_da_familia: "Prefere “Dia da Família”",
  conversar_antes: "Conversar com a família antes",
};

/** Banco real: tabela `familia_pessoas` (várias por aluno). */
export interface FamilyPerson {
  id: string;
  /** mesma pessoa do cadastro; a família continua vendo só nome/contatos */
  contactId?: string;
  name: string;
  /** como a criança chama a pessoa: "mamãe", "mãe Renata", "vovó", "tio Beto" */
  howChildCalls: string;
  /** texto livre, com as palavras da família — nunca uma lista fechada */
  relation: string;
  isLegalGuardian: boolean;
  canPickUp: boolean;
  /**
   * Por padrão, todo responsável legal recebe os comunicados, mesmo morando em outra casa:
   * pela lei, pais separados continuam com direito à informação escolar; só uma decisão
   * judicial muda isso.
   */
  receivesCommunications: boolean;
  whatsapp?: string;
  email?: string;
}

/** Banco real: colunas `restricao_*` em `familia_da_crianca`, com RLS só para a direção. */
export interface CourtRestriction {
  person: string;
  description: string;
  /** referência do documento (número do processo ou da decisão) — obrigatória */
  documentRef: string;
  registeredBy: string;
  at: string;
}

/** Banco real: tabela `familia_alteracoes` — quem mudou o quê e quando. */
export interface FamilyCircleChange {
  by: string;
  role: Role | "familia";
  at: string;
  what: string;
}

/** Banco real: tabela `familia_sugestoes` — a professora não edita, só sugere uma correção. */
export interface FamilyCorrectionSuggestion {
  id: string;
  text: string;
  by: string;
  at: string;
  status: "aberta" | "resolvida";
  resolvedBy?: string;
  resolvedAt?: string;
}

/** Banco real: tabela `familia_da_crianca` (1 por aluno) + `familia_pessoas`. */
export interface FamilyCircle {
  id: string;
  studentId: string;
  /** texto livre curto, escrito pela família */
  livesWith: string;
  people: FamilyPerson[];
  /** preenchido só pela secretaria/direção, com documento */
  custody?: CustodyKind | null;
  /** só a direção vê os detalhes; a professora vê só o aviso de saída */
  courtRestriction?: CourtRestriction;
  /** como a família prefere que a escola trate Dia das Mães e Dia dos Pais */
  commemorativeDates: CommemorativeDatesPref;
  /** texto livre da família, até 300 caracteres */
  notesForTeacher?: string;
  filledBy: "familia" | "secretaria";
  updatedAt: string;
  updatedBy: string;
  history: FamilyCircleChange[];
  suggestions: FamilyCorrectionSuggestion[];
  /**
   * Quando a família viu e autorizou o uso do texto dela em um documento.
   * Sem isso, o texto nunca entra em resumo, ata ou qualquer documento.
   */
  documentUseSeenAt?: string;
}

// ---------- Notas e faltas (cópia só para leitura do sistema acadêmico) ----------
// O sistema acadêmico da escola é o dono das notas e faltas. O Kuida nunca altera um resultado.

export type AcademicSystem = "totvs_rm" | "sponte" | "lyceum" | "planilha";

export const ACADEMIC_SYSTEMS: AcademicSystem[] = ["totvs_rm", "sponte", "lyceum", "planilha"];

export const ACADEMIC_SYSTEM_LABEL: Record<AcademicSystem, string> = {
  totvs_rm: "TOTVS Educacional",
  sponte: "Sponte",
  lyceum: "Lyceum",
  planilha: "Planilha da escola",
};

/** Banco real: tabela `academico_fontes`. Uma linha por sistema; só uma fica ativa. */
export interface AcademicSource {
  system: AcademicSystem;
  active: boolean;
  /** nota máxima da escala da escola */
  gradeScaleMax: number;
  /** ISO local sem fuso ("2026-10-10T02:00"); null = ainda não sincronizou */
  lastSyncAt: string | null;
}

/** Banco real: tabela `academico_vinculos`. O mesmo RA nunca fica em dois alunos. */
export interface AcademicLink {
  studentId: string;
  /** RA ou matrícula no sistema da escola */
  externalCode: string;
  linkedBy: string;
  linkedAt: string;
}

/**
 * Banco real: tabela `academico_resultados`. Só a importação escreve aqui;
 * não existe função de alterar um resultado pelo Kuida.
 */
export interface AcademicResult {
  id: string;
  studentId: string;
  year: number;
  /** "1º bimestre", "2º bimestre"… */
  stage: string;
  subject: string;
  grade?: number;
  concept?: string;
  absences?: number;
  classesGiven?: number;
  source: AcademicSystem;
  importedAt: string;
}

export interface AcademicRejection {
  line: number;
  externalCode: string;
  reason: string;
}

/** Banco real: tabela `academico_importacoes`. */
export interface AcademicImport {
  id: string;
  at: string;
  source: AcademicSystem;
  okCount: number;
  rejectedCount: number;
  rejections: AcademicRejection[];
}

// ---------- Inclusão e cuidados ----------
// O atendimento é pedagógico, não clínico: o ponto de partida é o estudo de caso, não o laudo.
// O Kuida nunca sugere diagnóstico nem orienta tratamento.

export type CaseStudyStepId = "demandas" | "analise" | "potencialidades" | "estrategias";

export type CaseParticipant = "familia" | "estudante" | "professora" | "coordenacao" | "aee" | "rede";

export const CASE_PARTICIPANT_LABEL: Record<CaseParticipant, string> = {
  familia: "Família",
  estudante: "Estudante (quando possível)",
  professora: "Professora",
  coordenacao: "Coordenação",
  aee: "AEE",
  rede: "Rede de saúde/assistência",
};

/** Banco real: tabela `inclusao_estudos_de_caso` (1 por plano). */
export interface CaseStudy {
  steps: Record<CaseStudyStepId, string>;
  participants: CaseParticipant[];
  concludedAt?: string;
  concludedBy?: string;
}

export type PeiArea = "comunicacao" | "interacao" | "autonomia" | "aprendizagem" | "motricidade" | "comportamento";

export const PEI_AREAS: PeiArea[] = ["comunicacao", "interacao", "autonomia", "aprendizagem", "motricidade", "comportamento"];

export const PEI_AREA_LABEL: Record<PeiArea, string> = {
  comunicacao: "Comunicação",
  interacao: "Interação social",
  autonomia: "Autonomia e rotina",
  aprendizagem: "Aprendizagem por componente",
  motricidade: "Motricidade",
  comportamento: "Comportamento e autorregulação",
};

/** Banco real: tabela `inclusao_metas` (ligada à versão do documento). */
export interface PeiGoal {
  id: string;
  area: PeiArea;
  /** componente curricular, quando a área é "aprendizagem" */
  component?: string;
  /** objetivo observável: o que a criança faz, em que situação */
  objective: string;
  strategies: string;
  resources: string;
  who: string;
  howToTrack: string;
  /** yyyy-mm-dd */
  reviewDate: string;
}

/** Banco real: tabela `inclusao_documentos` — toda edição cria uma linha nova; a anterior fica guardada. */
export interface PeiVersion {
  version: number;
  kind: "PEI" | "PAEE";
  goals: PeiGoal[];
  /** combinados com a família, em linguagem simples */
  agreements: string;
  createdAt: string;
  createdBy: string;
  status: "vigente" | "substituida";
}

export type SupportField = "locomocao" | "higiene_alimentacao" | "interacao_comunicacao" | "tecnologia";

export const SUPPORT_FIELDS: SupportField[] = ["locomocao", "higiene_alimentacao", "interacao_comunicacao", "tecnologia"];

export const SUPPORT_FIELD_LABEL: Record<SupportField, string> = {
  locomocao: "Locomoção",
  higiene_alimentacao: "Higiene e alimentação",
  interacao_comunicacao: "Interação e comunicação",
  tecnologia: "Uso de tecnologia",
};

export type AssessmentAdaptation = "tempo_extra" | "prova_oral" | "ledor" | "enunciado_curto" | "menos_estimulo";

export const ASSESSMENT_ADAPTATIONS: AssessmentAdaptation[] = ["tempo_extra", "prova_oral", "ledor", "enunciado_curto", "menos_estimulo"];

export const ASSESSMENT_ADAPTATION_LABEL: Record<AssessmentAdaptation, string> = {
  tempo_extra: "Tempo extra",
  prova_oral: "Prova oral",
  ledor: "Ledor",
  enunciado_curto: "Enunciado curto",
  menos_estimulo: "Ambiente com menos estímulo",
};

/** Banco real: tabela `inclusao_apoios` (1 por plano). */
export interface InclusionSupports {
  supportProfessional: {
    /** o estudo de caso indicou profissional de apoio escolar (Decreto 12.686/2025, art. 14) */
    needed: boolean;
    fields: SupportField[];
    /** quem a escola designou; vazio = previsto e ainda não designado */
    assignedName?: string;
  };
  curriculum: string;
  assessment: AssessmentAdaptation[];
  material: string;
  environment: string;
  assistiveTech: string;
  /** parecer pedagógico autorizando dispositivo digital (Decreto 12.686/2025, art. 12, §4º) */
  deviceOpinion?: { text: string; generatedBy: string; generatedAt: string; signedBy?: string; signedAt?: string };
  savedAt?: string;
}

export interface InclusionReview {
  id: string;
  /** yyyy-mm-dd */
  date: string;
  note: string;
  by: string;
}

/** Banco real: tabela `inclusao_planos` (1 por estudante). */
export interface InclusionPlan {
  id: string;
  studentId: string;
  caseStudy: CaseStudy;
  versions: PeiVersion[];
  supports: InclusionSupports;
  reviews: InclusionReview[];
  /**
   * "Versão para a família": só metas e combinados da versão indicada, liberada pela coordenação.
   * Banco real: tabela `inclusao_liberacoes`; `familia_painel` nunca lê o estudo de caso.
   */
  familyRelease?: { version: number; by: string; byId: string; at: string };
  createdAt: string;
  updatedAt: string;
}

export type MedicalDocKind = "relatorio_medico" | "plano_medico" | "prescricao" | "laudo";

export const MEDICAL_DOC_LABEL: Record<MedicalDocKind, string> = {
  relatorio_medico: "Relatório do médico",
  plano_medico: "Plano do médico",
  prescricao: "Receita (prescrição)",
  laudo: "Laudo entregue pela família",
};

/** Banco real: tabela `saude_documentos`, com RLS só para coordenação e direção. O arquivo não é guardado na demonstração. */
export interface MedicalDocument {
  id: string;
  kind: MedicalDocKind;
  title: string;
  fileName: string;
  /** yyyy-mm-dd; obrigatória para relatório, plano e receita */
  validUntil?: string;
  addedBy: string;
  addedAt: string;
}

/** Banco real: tabela `saude_planos_emergencia` — copiado do documento do médico e revisado pela coordenação. */
export interface EmergencyPlan {
  /** modelo de exemplo do Kuida: precisa ser trocado pelo plano do médico da criança */
  isExample?: boolean;
  warningSigns: string[];
  steps: string[];
  dontDo: string[];
  rescueMedication: string;
  rescueLocation: string;
  contacts: { label: string; phone: string }[];
  /** documento do médico de onde o plano foi copiado */
  documentId: string;
  reviewedBy: string;
  reviewedAt: string;
}

/** Banco real: tabelas `saude_medicacoes` e `saude_administracoes`. */
export interface SchoolMedication {
  id: string;
  name: string;
  dose: string;
  time: string;
  route: string;
  location: string;
  /** receita anexada (documento do tipo "prescricao") */
  prescriptionDocId?: string;
  /** autorização assinada pelo responsável (assinatura simulada na demonstração) */
  authorization?: { guardianName: string; signedAt: string };
  administrations: { id: string; at: string; by: string; note: string }[];
}

export interface FoodCare {
  restrictions: string;
  specialMenu: boolean;
  note: string;
}

export type HealthLeaveKind = "afastamento" | "domiciliar" | "hospitalar";

export const HEALTH_LEAVE_LABEL: Record<HealthLeaveKind, string> = {
  afastamento: "Afastamento por saúde",
  domiciliar: "Atendimento domiciliar",
  hospitalar: "Atendimento hospitalar",
};

/** Banco real: tabela `saude_afastamentos` (LDB, art. 4º-A). */
export interface HealthLeave {
  id: string;
  kind: HealthLeaveKind;
  from: string;
  to: string;
  activityPlan: string;
  registeredBy: string;
  at: string;
}

/** Banco real: tabela `saude_cuidados` (1 por estudante). Só o que a família e o médico informaram. */
export interface HealthCare {
  id: string;
  studentId: string;
  /** texto livre, com as palavras da família — a escola nunca escolhe numa lista de diagnósticos */
  conditionByFamily: string;
  /** consentimento da família para a escola guardar dados de saúde (LGPD, arts. 11 e 14) */
  familyConsentAt?: string;
  documents: MedicalDocument[];
  emergencyPlan?: EmergencyPlan;
  medications: SchoolMedication[];
  food?: FoodCare;
  leaves: HealthLeave[];
  /** "Avisar responsáveis" (simulado). Banco real: tabela `saude_avisos` */
  emergencyNotices: { at: string; by: string }[];
  updatedAt: string;
}

/** Banco real: tabela `inclusao_checklist_escola`. O texto de cada item fica em inclusao.ts. */
export interface LegalChecklistMark {
  id: string;
  checked: boolean;
  /** nome do arquivo de evidência; o arquivo não é guardado na demonstração */
  evidence?: string;
  by?: string;
  at?: string;
}

// ---------- Sugestão semanal (copiloto pedagógico) ----------
// Regras em src/data/sugestoes.ts. A família nunca lê nada daqui.

export type SuggestionSignal = "trilha_repetida" | "para_acolher" | "frequencia_abaixo_75" | "frequencia_caindo" | "acompanhar_acao";
export type SuggestionAudience = "professora" | "coordenacao" | "familia";
export type SuggestionStatus = "nova" | "aceita" | "ajustada" | "descartada" | "expirada";
export type SuggestionDiscardReason = "ja_cuidando" | "nao_faz_sentido" | "outro";

/** Uma frase do "O que o Kuida viu", ligada aos registros que a sustentam (quando existem). */
export interface SuggestionSeen {
  text: string;
  recordIds: string[];
}

/** Banco real: coluna JSON `sugestoes_semanais.acoes` ({texto, para_quem, porque, fonte}). */
export interface SuggestionAction {
  text: string;
  forWhom: SuggestionAudience;
  why: string;
  source: string;
}

/** Combinado: ação que uma pessoa aceitou ou ajustou. Banco real: tabela `combinados`. */
export interface WeeklyAgreement {
  id: string;
  text: string;
  forWhom: SuggestionAudience;
  /** prazo, yyyy-mm-dd */
  dueDate: string;
  why?: string;
  source?: string;
  doneAt?: string;
  doneBy?: string;
  /** "Como foi?" — opcional */
  howItWent?: string;
}

export interface SuggestionDecision {
  by: string;
  role: Role;
  /** data e hora local, ISO sem fuso */
  at: string;
  reason?: SuggestionDiscardReason;
  reasonText?: string;
}

/** Banco real: tabela `sugestoes_semanais` (uma por aluno e semana). */
export interface WeeklySuggestion {
  id: string;
  studentId: string;
  klassId: string;
  /** segunda-feira da semana, yyyy-mm-dd */
  week: string;
  signals: SuggestionSignal[];
  /** 1 a 3 frases */
  seen: SuggestionSeen[];
  /** até 3 ações */
  actions: SuggestionAction[];
  /** pergunta para a próxima rodada */
  question: string;
  /** usou registros que ainda aguardam aprovação */
  usesPendingRecords: boolean;
  status: SuggestionStatus;
  decision?: SuggestionDecision;
  agreements: WeeklyAgreement[];
}

// ---------- Diário do dia ----------

export type DiaryItem = "sono" | "refeicao" | "agua" | "xixi" | "coco" | "fralda" | "banho" | "escovacao" | "passou_mal";
export type DiaryMeal = "cafe" | "almoco" | "lanche" | "jantar" | "fruta";
export type DiaryAmount = "tudo" | "bem" | "pouco" | "recusou";

/** Banco real: tabela `diario_config` (1 por aluno). Desligado por padrão. */
export type DiaryPeriod = "integral" | "normal";

export interface DiarySetting {
  studentId: string;
  enabled: boolean;
  items: DiaryItem[];
  /** período da criança na escola; configuração antiga sem o campo vale "integral". Banco real: `diario_config.periodo` */
  period?: DiaryPeriod;
  updatedBy?: string;
  updatedAt?: string;
}

/** Banco real: tabela `diario_itens`. */
export interface DiaryEntry {
  id: string;
  studentId: string;
  klassId: string;
  /** yyyy-mm-dd */
  date: string;
  /** HH:MM */
  time: string;
  item: DiaryItem;
  authorId: string;
  authorName: string;
  sleep?: { from: string; to: string; minutes: number };
  meal?: { which: DiaryMeal; amount: DiaryAmount };
  /** obrigatória em "passou mal" */
  note?: string;
}

// ---------- Psicóloga: avaliações resumidas e sugestão de acompanhamento ----------
// Diferente do Caderno da psicóloga (sigiloso, só dela): aqui fica só o resumo que a
// coordenação e a direção também leem. Família e professora nunca.

export type PsyArea = "emocional" | "comportamental" | "social" | "aprendizagem" | "atencao" | "outra";
export type PsyIndication = "esperado" | "observar" | "acompanhar";

export interface PsyEvaluation {
  id: string;
  studentId: string;
  /** yyyy-mm-dd */
  date: string;
  instrument: string;
  area: PsyArea;
  summary: string;
  indication: PsyIndication;
  byId: string;
  byName: string;
  createdAt: string;
}

export interface PsyFollowUp {
  id: string;
  studentId: string;
  evaluationId: string;
  createdAt: string;
  /** resumo dos motivos, uma frase cada */
  reasons: string[];
  status: "nova" | "aceita" | "descartada";
  decision?: {
    by: string;
    role: Role;
    at: string;
    /** plano de acompanhamento (obrigatório ao aceitar) */
    plan?: string;
    /** data da conversa com a família, opcional */
    familyTalkDate?: string;
    /** motivo (obrigatório ao descartar) */
    reason?: string;
  };
}

// ---------- Cadastro: pessoas ligadas ao aluno ----------

export interface Contact {
  id: string;
  name: string;
  /** só números */
  cpf?: string;
  birthDate?: string;
  email?: string;
  /** só números, com DDD */
  whatsapp?: string;
  phone?: string;
  address?: Address;
  schoolEdited?: string[];
  systemData?: Record<string, string>;
}

export const LINK_FLAGS = ["financial", "academic", "legal", "canPickUp", "receivesCommunications", "emergency"] as const;
export type LinkFlag = (typeof LINK_FLAGS)[number];
export const LINK_FLAG_LABEL: Record<LinkFlag, string> = {
  financial: "Responsável financeiro",
  academic: "Responsável acadêmico",
  legal: "Responsável legal",
  canPickUp: "Pode buscar",
  receivesCommunications: "Recebe comunicados",
  emergency: "Contato de emergência",
};

export interface StudentLink extends Record<LinkFlag, boolean> {
  id: string;
  studentId: string;
  contactId: string;
  /** mãe, pai, avó, tia, vizinha, babá, amigo da família ou texto livre */
  relation: string;
  /** até 300 caracteres; nunca dados de saúde */
  note?: string;
  /** desligada: fica no histórico, some das telas */
  endedAt?: string;
  schoolEdited?: string[];
  systemData?: Record<string, string>;
}

export interface ImportSummary {
  lines: number;
  studentsNew: number;
  studentsUpdated: number;
  contactsNew: number;
  contactsUpdated: number;
  linksNew: number;
  linksUpdated: number;
  /** campos que a importação não trocou porque foram alterados na escola */
  keptSchoolEdits: number;
  problems: number;
}

export interface ImportRun {
  id: string;
  at: string;
  by: string;
  source: "planilha" | "sistema";
  /** nome do arquivo ou do sistema */
  label: string;
  summary: ImportSummary;
}

// ---------- Trajetória do aluno ----------

export interface TrajectoryItem {
  id: string;
  kind: "momento" | "resumo" | "evolucao";
  /** yyyy-mm-dd (momento) ou yyyy-mm (resumo e evolução) */
  date: string;
  area: string;
  text: string;
}

export interface TrajectoryGrades {
  year: number;
  stages: string[];
  subjects: { subject: string; values: string[] }[];
}

/** O arquivo que a família leva: nada aqui diz de qual escola, turma ou professora veio. */
export interface TrajectoryFile {
  format: "kuida-trajetoria-v1";
  generatedAt: string;
  student: { name: string; birthDate: string };
  items: TrajectoryItem[];
  grades: TrajectoryGrades | null;
}

export interface TrajectoryCode {
  code: string;
  /** aluno atual ou antigo (FormerStudent.id) de quem a família gerou */
  studentId: string;
  personId: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  cancelledAt?: string;
  file: TrajectoryFile;
}

export interface ReceivedTrajectory {
  studentId: string;
  receivedAt: string;
  receivedBy: string;
  file: TrajectoryFile;
}

export interface FormerStudent {
  id: string;
  name: string;
  leftAt: string;
  /** responsáveis que continuam vendo a trajetória */
  personIds: string[];
  /** a trajetória como estava no dia da saída */
  file: TrajectoryFile;
}

// ---------- Kuida Voo (ensino médio; regras em voo.ts) ----------
// Banco real: esquema à parte (`voo_*`), sem chave estrangeira para registros, notas ou ficha;
// só as funções `voo_*` leem, e cada leitura da equipe grava no histórico de acessos.

export type VooLevel = "verde" | "amarelo" | "laranja" | "vermelho";
export type VooTheme = "emocoes" | "convivencia" | "estudos" | "casa" | "seguranca";
export type VooChannel = "checkin" | "desabafo" | "pergunta" | "enquete" | "conversa" | "relato" | "leitura" | "socorro";
export type VooMood = "tranquila" | "de_boa" | "cansativa" | "pesada" | "nem_sei";
export type VooTone = "proximo" | "formal";
/** Só quem trabalha com escuta recebe o Pouso; professora e família nunca entram aqui. */
export type VooStaffRole = "psicologa" | "coordenacao" | "direcao";

export interface VooReply {
  id: string;
  at: string;
  byId: string;
  byRole: Role;
  text: string;
}

/** Desabafo ou pergunta. O autor fica guardado, mas só aparece conforme o anonimato protegido. */
export interface VooMessage {
  id: string;
  channel: "desabafo" | "pergunta";
  authorId: string;
  identified: boolean;
  text: string;
  at: string;
  level: VooLevel;
  theme: VooTheme;
  /** rótulos dos sinais encontrados (nunca o trecho do texto) */
  signals: string[];
  autoReply: string;
  replies: VooReply[];
  status: "aberta" | "respondida";
  /** prazo da resposta humana; ausente no verde */
  dueAt?: string;
  /** revelação feita pela psicóloga: fica aqui para o aluno ver */
  reveal?: { at: string; byId: string; reason: string };
  /** resposta aprovada pela psicóloga, publicada na caixa coletiva (só perguntas) */
  publicAnswer?: { text: string; at: string; byId: string };
}

export interface VooCheckin {
  studentId: string;
  /** segunda-feira da semana, aaaa-mm-dd */
  week: string;
  mood: VooMood;
  at: string;
}

export interface VooPoll {
  id: string;
  klassId: string;
  question: string;
  options: string[];
  votes: { studentId: string; option: number }[];
  open: boolean;
  createdAt: string;
  /** devolutiva "Vocês pediram, a gente fez" */
  feedback?: { asked: string; done: string; at: string };
}

export interface VooTalkRequest {
  id: string;
  studentId: string;
  toPersonId: string;
  when: string;
  note?: string;
  at: string;
  status: "pedido" | "combinado";
  answer?: { text: string; at: string };
}

/** "Vi algo acontecendo": não guarda quem relatou. */
export interface VooReport {
  id: string;
  kind: "bullying" | "briga" | "perigo";
  text: string;
  where?: string;
  at: string;
  level: VooLevel;
  signals: string[];
  caseId: string;
}

export type VooCaseStep = "relato" | "triagem" | "escuta" | "protecao" | "acompanhamento";

export interface VooCaseNote {
  at: string;
  byId: string;
  byRole: Role;
  step: VooCaseStep;
  text: string;
}

export interface VooCase {
  id: string;
  kind: "bullying" | "risco";
  origin: { type: "relato" | "mensagem"; id: string };
  level: VooLevel;
  theme: VooTheme;
  step: VooCaseStep;
  ownerId: string;
  /** a suspeita envolve alguém da família: orientar Conselho Tutelar, não avisar a família */
  involvesFamily: boolean;
  notes: VooCaseNote[];
  openedAt: string;
  followUpUntil?: string;
  closedAt?: string;
}

export interface VooSettings {
  /** turmas (séries) com o Voo ligado */
  klassIds: string[];
  channels: Record<VooChannel, boolean>;
  themes: Record<VooTheme, { role: VooStaffRole; hours: number }>;
  tone: VooTone;
  /** quem recebe o laranja; o vermelho é fixo (psicóloga, coordenação e direção) */
  orangeRoles: VooStaffRole[];
  onCall: { name: string; phone: string };
  retentionMonths: 6 | 12 | 24;
}

export interface VooData {
  settings: VooSettings;
  consents: { studentId: string; at: string }[];
  checkins: VooCheckin[];
  messages: VooMessage[];
  polls: VooPoll[];
  talkRequests: VooTalkRequest[];
  reports: VooReport[];
  cases: VooCase[];
}
