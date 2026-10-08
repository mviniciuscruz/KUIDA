// Ficha da família — tipos, modelo padrão, dados fictícios e regras puras.
import { MONTHS, type Klass, type Role, type Student } from "./types";

export type QuestionType = "frequencia" | "unica" | "multipla" | "simnao" | "texto";

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  frequencia: "Frequência",
  unica: "Escolha única",
  multipla: "Múltipla escolha",
  simnao: "Sim ou não",
  texto: "Texto curto",
};

export const FREQ_OPTIONS = ["Nunca", "Às vezes", "Muitas vezes", "Sempre"];

/** "ordenada": a primeira opção é a mais tranquila; "neutra": só indica que mudou. */
export type Scale = "ordenada" | "neutra";

export interface FamilyQuestion {
  id: string;
  blockId: string;
  text: string;
  type: QuestionType;
  options: string[];
  enabled: boolean;
  required: boolean;
  scale: Scale;
  /** rótulo de campo de texto opcional complementar */
  extraText?: string;
  /** pergunta sobre acontecimentos em casa: sempre opcional e com visibilidade */
  special?: "evento";
}

export interface FamilyBlock {
  id: string;
  title: string;
}

export interface FamilyTemplate {
  blocks: FamilyBlock[];
  questions: FamilyQuestion[];
}

export type EventVisibility = "coordenacao" | "coordenacao_professora";

export const EVENT_TYPES = [
  "Perda ou luto na família",
  "Mudança de casa ou de rotina",
  "Mudança no trabalho dos responsáveis",
  "Questão de saúde na família",
  "Separação ou mudança na família",
  "Chegada de um irmão",
  "Frustração ou decepção",
  "Outro",
];

export interface FamilyAnswer {
  value?: string;
  values?: string[];
  text?: string;
  /** só na pergunta de acontecimentos */
  eventTypes?: string[];
  visibility?: EventVisibility;
}

export interface FamilyResponse {
  id: string;
  studentId: string;
  month: string;
  submittedAt: string;
  /** perguntas da época — mudanças posteriores no modelo não alteram esta ficha */
  questions: FamilyQuestion[];
  blocks: FamilyBlock[];
  answers: Record<string, FamilyAnswer>;
  callRequest: boolean;
}

export interface FamilyFormSettings {
  sendDay: number;
  channel: "whatsapp";
  reminders: 0 | 1 | 2;
}

export interface FamilyFormData {
  template: FamilyTemplate;
  settings: FamilyFormSettings;
  responses: FamilyResponse[];
}

export const EVENT_NOTICE =
  "A família avisou a coordenação sobre uma mudança em casa neste mês. Acolha a criança e procure a coordenação se precisar.";

export const NEXT_TEMPLATE_MONTH_LABEL = "novembro de 2026";

// ---------- modelo padrão ----------

const q = (
  id: string,
  blockId: string,
  text: string,
  type: QuestionType,
  options: string[],
  extra: Partial<FamilyQuestion> = {},
): FamilyQuestion => ({ id, blockId, text, type, options, enabled: true, required: false, scale: "ordenada", ...extra });

export function defaultTemplate(): FamilyTemplate {
  return {
    blocks: [
      { id: "b-tarefa", title: "Hora da tarefa" },
      { id: "b-escola", title: "Escola e colegas" },
      { id: "b-casa", title: "Em casa" },
      { id: "b-extras", title: "Perguntas extras" },
    ],
    questions: [
      q("tarefa", "b-tarefa", "Neste mês, como foi a hora da tarefa de casa?", "unica", ["Tranquila", "Com alguma resistência", "Difícil na maioria dos dias"]),
      q("ajuda", "b-tarefa", "Quanta ajuda a criança precisou para fazer a tarefa?", "unica", ["Fez sozinha", "Pediu ajuda em alguns pontos", "Precisou de ajuda o tempo todo"]),
      q("nervosa", "b-tarefa", "A criança ficou nervosa ou chorou durante a tarefa?", "frequencia", [...FREQ_OPTIONS]),
      q("evitou", "b-tarefa", "A criança demorou para começar ou evitou a tarefa?", "frequencia", [...FREQ_OPTIONS]),
      q("duvida", "b-tarefa", "Quando tem dúvida, onde ela busca a resposta?", "multipla", ["Pergunta a um adulto", "Procura em livro ou caderno", "Pesquisa na internet", "Usa uma ferramenta de inteligência artificial", "Não costuma buscar"], { scale: "neutra" }),
      q("dificuldade", "b-tarefa", "Em que ela teve mais dificuldade neste mês?", "multipla", ["Leitura", "Escrita", "Matemática", "Concentração", "Organização do material", "Nenhuma", "Outra"], { scale: "neutra", extraText: "Se quiser, conte mais" }),
      q("conta-dia", "b-escola", "Como ela costuma contar o dia na escola?", "unica", ["Conta com animação", "Conta pouco", "Não quer falar", "Costuma reclamar"]),
      q("colegas", "b-escola", "Como ela fala dos colegas?", "unica", ["Fala dos amigos com alegria", "Fala pouco", "Relata conflitos ou se queixa"], { extraText: "Se quiser, conte o que ela disse. Não é preciso citar o nome de outras crianças." }),
      q("humor", "b-casa", "Como esteve o humor dela neste mês?", "unica", ["Mais alegre que o habitual", "Como sempre", "Mais quieta ou triste", "Mais irritada"], { scale: "neutra" }),
      q("evento", "b-casa", "Aconteceu algo recente que pode ter mudado o humor da criança?", "unica", ["Não", "Sim", "Prefiro não responder"], { scale: "neutra", special: "evento" }),
      q("escola-saber", "b-casa", "Tem algo que você gostaria que a escola soubesse ou fizesse?", "texto", [], { scale: "neutra" }),
      q("sono", "b-extras", "Como esteve o sono dela?", "unica", ["Dormiu bem", "Dormiu mal algumas noites", "Dormiu mal muitas noites"], { enabled: false }),
      q("leitura", "b-extras", "Ela leu por vontade própria neste mês?", "simnao", ["Sim", "Não"], { enabled: false, scale: "neutra" }),
      q("tela", "b-extras", "Quanto tempo de tela por dia, em média?", "unica", ["Menos de 1 hora", "De 1 a 2 horas", "Mais de 2 horas"], { enabled: false, scale: "neutra" }),
      q("atividade", "b-extras", "Ela falou de alguma atividade da escola de que gostou muito?", "texto", [], { enabled: false, scale: "neutra" }),
    ],
  };
}

export function activeQuestions(t: Pick<FamilyTemplate, "questions">) {
  return t.questions.filter((x) => x.enabled);
}

export function estimateMinutes(activeCount: number) {
  return Math.max(1, Math.round(activeCount * 0.45));
}

export const LONG_FORM_LIMIT = 12;

/** A pergunta sobre acontecimentos em casa nunca pode ser obrigatória. */
export function canBeRequired(question: FamilyQuestion) {
  return question.special !== "evento";
}

// ---------- regras de visibilidade ----------

interface Viewer {
  role: Role;
  currentTeacherId: string;
  db: { classes: Klass[]; students: Student[] };
}

export function canEditTemplate(v: Pick<Viewer, "role">) {
  return v.role === "direcao" || v.role === "coordenacao";
}

export function canSeeTalkBoard(v: Pick<Viewer, "role">) {
  return v.role === "direcao" || v.role === "coordenacao" || v.role === "psicologa";
}

function teacherClassIds(v: Viewer) {
  return new Set(
    v.db.classes
      .filter((k) => k.teacherId === v.currentTeacherId || k.assistantTeacherId === v.currentTeacherId)
      .map((k) => k.id),
  );
}

/** Professora vê só fichas das próprias turmas. */
export function canSeeStudentForm(v: Viewer, studentId: string) {
  if (v.role !== "professora") return true;
  const st = v.db.students.find((s) => s.id === studentId);
  return !!st && teacherClassIds(v).has(st.klassId);
}

export function visibleResponses(v: Viewer, responses: FamilyResponse[]) {
  return responses.filter((r) => canSeeStudentForm(v, r.studentId));
}

export type EventView =
  | { kind: "nenhum" }
  | { kind: "completo"; types: string[]; text: string; visibility: EventVisibility }
  | { kind: "aviso"; notice: string };

/** Sigilo do relato sobre acontecimentos em casa. */
export function eventView(v: Viewer, r: FamilyResponse): EventView {
  const a = r.answers["evento"];
  if (!a || a.value !== "Sim" || !canSeeStudentForm(v, r.studentId)) return { kind: "nenhum" };
  const visibility = a.visibility ?? "coordenacao";
  if (v.role === "professora" && visibility !== "coordenacao_professora") {
    return { kind: "aviso", notice: EVENT_NOTICE };
  }
  return { kind: "completo", types: a.eventTypes ?? [], text: a.text ?? "", visibility };
}

// ---------- evolução do aluno com ele mesmo ----------

export type Change = "melhorou" | "igual" | "ficou mais difícil" | "mudou";

export function changeBetween(question: FamilyQuestion, prev?: string, curr?: string): Change | null {
  if (!prev || !curr) return null;
  if (prev === curr) return "igual";
  if (question.scale === "neutra") return "mudou";
  const a = question.options.indexOf(prev);
  const b = question.options.indexOf(curr);
  if (a < 0 || b < 0) return "mudou";
  return b < a ? "melhorou" : "ficou mais difícil";
}

export interface TalkSignal {
  studentId: string;
  reason: string;
}

/** Sinais para iniciar uma conversa — nunca conclusões. Cada um tem o motivo escrito. */
export function talkSignals(responses: FamilyResponse[], month: string, studentIds: string[]): TalkSignal[] {
  const idx = MONTHS.indexOf(month);
  const out: TalkSignal[] = [];
  const tarefa = defaultTemplate().questions.find((x) => x.id === "tarefa")!;
  for (const id of studentIds) {
    const byMonth = (m?: string) => responses.find((r) => r.studentId === id && r.month === m);
    const cur = byMonth(month);
    if (idx >= 2) {
      const vals = [MONTHS[idx - 2], MONTHS[idx - 1], month].map((m) => byMonth(m)?.answers["tarefa"]?.value);
      const [a, b, c] = vals.map((v) => (v ? tarefa.options.indexOf(v) : -1));
      if (a! >= 0 && b! > a! && c! >= b!) {
        out.push({ studentId: id, reason: "A hora da tarefa ficou mais difícil por dois meses seguidos." });
      }
    }
    if (cur?.answers["evento"]?.value === "Sim") {
      out.push({ studentId: id, reason: "A família contou que houve uma mudança em casa." });
    }
    if (cur?.callRequest) {
      out.push({ studentId: id, reason: "A família pediu uma ligação da coordenação." });
    }
  }
  return out;
}

// ---------- dados fictícios ----------

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const FREE_TEXTS = [
  "Ela tem gostado muito das histórias lidas na roda. Pede para contar de novo em casa.",
  "Estamos tentando fazer a tarefa logo depois do lanche, tem funcionado melhor.",
  "Gostaria de saber como posso ajudar com a leitura em casa.",
  "Ele anda cansado à noite, acho que é a mudança de horário do futebol.",
  "Obrigada pelo carinho da professora, ele fala dela todos os dias.",
  "Se possível, gostaria de uma ideia de atividade para fazer no fim de semana.",
  "Ela contou que brincou de pega-pega no recreio e chegou feliz.",
];

const COLLEAGUE_TEXTS = [
  "Disse que fez um amigo novo na fila do lanche.",
  "Contou que ficou chateado porque não deixaram ele jogar uma vez.",
  "Fala que gosta de brincar de casinha com as amigas.",
];

const EVENTS: { types: string[]; text: string; visibility: EventVisibility }[] = [
  { types: ["Mudança de casa ou de rotina"], text: "Mudamos de bairro no começo do mês e ela ainda está se acostumando.", visibility: "coordenacao_professora" },
  { types: ["Perda ou luto na família"], text: "O avô faleceu há duas semanas. Ela tem perguntado bastante sobre ele.", visibility: "coordenacao" },
  { types: ["Chegada de um irmão"], text: "O irmãozinho nasceu e ele tem pedido mais colo.", visibility: "coordenacao_professora" },
  { types: ["Mudança no trabalho dos responsáveis"], text: "A mãe começou a trabalhar à noite, então a rotina mudou.", visibility: "coordenacao" },
  { types: ["Separação ou mudança na família"], text: "Estamos passando por uma separação. Preferimos conversar pessoalmente.", visibility: "coordenacao" },
  { types: ["Questão de saúde na família"], text: "Uma pessoa da família está em tratamento e a rotina ficou corrida.", visibility: "coordenacao_professora" },
];

export function buildFamilyForm(students: Student[], classes: Klass[]): FamilyFormData {
  const template = defaultTemplate();
  const questions = activeQuestions(template).map((x) => ({ ...x }));
  const responses: FamilyResponse[] = [];
  const r = rng(2026);
  // taxa de resposta por turma e mês (60%–75%), com leve variação
  const rate = (ki: number, mi: number) => 0.6 + (((ki * 7 + mi * 3) % 6) / 6) * 0.15;
  const pick = (arr: string[], i: number) => arr[Math.max(0, Math.min(arr.length - 1, i))]!;
  let eventCount = 0;
  let callCount = 0;

  students.forEach((st, si) => {
    const ki = classes.findIndex((k) => k.id === st.klassId);
    // perfil: 0 estável, 1 melhorou, 2 tarefa mais difícil por dois meses
    const profile = si % 9 === 4 ? 2 : si % 4 === 1 ? 1 : 0;
    MONTHS.forEach((m, mi) => {
      const forced = (profile === 2 && mi >= 1) || (mi === 3 && (si % 15 === 7 || si % 23 === 11)); // garante a sequência dos dois meses
      if (!forced && r() > rate(ki, mi)) return;
      const base = profile === 0 ? (si % 3 === 0 ? 1 : 0) : profile === 1 ? Math.max(0, 2 - mi) : mi >= 2 ? mi - 1 : 0;
      const tarefaIdx = profile === 2 ? Math.min(2, Math.max(0, mi - 1)) : base;
      const answers: Record<string, FamilyAnswer> = {
        tarefa: { value: pick(questions[0]!.options, tarefaIdx) },
        ajuda: { value: pick(questions[1]!.options, Math.min(2, tarefaIdx)) },
        nervosa: { value: pick(FREQ_OPTIONS, tarefaIdx >= 2 ? 2 : tarefaIdx) },
        evitou: { value: pick(FREQ_OPTIONS, Math.min(3, tarefaIdx + (si % 2))) },
        duvida: { values: si % 5 === 0 ? ["Pergunta a um adulto", "Pesquisa na internet"] : ["Pergunta a um adulto"] },
        dificuldade: { values: tarefaIdx === 0 ? ["Nenhuma"] : [pick(["Leitura", "Escrita", "Matemática", "Concentração"], si % 4)] },
        "conta-dia": { value: pick(["Conta com animação", "Conta pouco", "Não quer falar", "Costuma reclamar"], profile === 1 ? Math.max(0, 1 - mi) : si % 2) },
        colegas: { value: pick(["Fala dos amigos com alegria", "Fala pouco", "Relata conflitos ou se queixa"], si % 7 === 3 ? 2 : si % 3 === 2 ? 1 : 0) },
        humor: { value: profile === 2 && mi >= 2 ? "Mais irritada" : si % 6 === 0 ? "Mais alegre que o habitual" : "Como sempre" },
        evento: { value: "Não" },
      };
      if (si % 7 === 3 && mi === 3) answers.colegas!.text = COLLEAGUE_TEXTS[si % COLLEAGUE_TEXTS.length];
      if (si % 5 === 2) answers["escola-saber"] = { text: FREE_TEXTS[(si + mi) % FREE_TEXTS.length] };
      if (mi === 3 && si % 15 === 7 && eventCount < EVENTS.length) {
        const ev = EVENTS[eventCount++]!;
        answers.evento = { value: "Sim", eventTypes: ev.types, text: ev.text, visibility: ev.visibility };
        answers.humor = { value: "Mais quieta ou triste" };
      }
      const callRequest = mi === 3 && si % 23 === 11 && callCount++ < 3;
      responses.push({
        id: `ff-${st.id}-${m}`,
        studentId: st.id,
        month: m,
        submittedAt: `${m}-${String(5 + (si % 18)).padStart(2, "0")}`,
        questions: questions.map((x) => ({ ...x })),
        blocks: template.blocks.map((b) => ({ ...b })),
        answers,
        callRequest,
      });
    });
  });

  return { template, settings: { sendDay: 25, channel: "whatsapp", reminders: 1 }, responses };
}
