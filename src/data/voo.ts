// Kuida Voo — módulo do ensino médio. O Pouso é o espaço do aluno; a equipe tem a Fila do Pouso,
// os Casos e a Revoada. Regras puras: recebem o DB, quem age e a data, e lançam um Error em
// português quando a regra não deixa. O store só embrulha com a sessão e o relógio.
//
// Banco real: esquema `voo_*` separado das tabelas da escola. Só estas funções leem o conteúdo;
// nada daqui alimenta nota, ficha, dossiê, painéis, sugestões ou relatórios (um teste confere que
// nenhum outro arquivo de regras toca em `db.voo`).
//
// Segurança: nenhum texto deste arquivo descreve método de autolesão. Os sinais de risco à vida
// são frases de pedido de ajuda, e a equipe só vê o rótulo "sinal de risco à vida".
import type {
  DB, Role, VooCase, VooCaseStep, VooChannel, VooData, VooLevel, VooMessage, VooMood, VooSettings,
  VooStaffRole, VooTheme, VooTone,
} from "./types";

export const VOO_TAGLINE = "O ninho continua aqui. Agora o voo é seu.";
export const VOO_DEMO_SAFETY =
  "Demonstração: ninguém lê o que você escreve aqui. Se você precisa de ajuda de verdade, ligue 188 (CVV, 24 horas, gratuito), 192 (SAMU) ou 190 (Polícia).";
export const HELP_CONTACTS = [
  { number: "188", name: "CVV", note: "24 horas, gratuito" },
  { number: "192", name: "SAMU", note: "emergência de saúde" },
  { number: "190", name: "Polícia", note: "perigo agora" },
] as const;
export const VOO_TRUST =
  "O que você contar aqui fica entre você e quem você escolher. Ninguém da sua turma, nenhum professor que você não escolheu e nem sua família leem. Só vamos envolver outras pessoas se a sua vida ou a de alguém estiver em risco, ou se alguém estiver te machucando. Se isso acontecer, você fica sabendo antes e a gente pensa junto o próximo passo.";
export const VOO_ANON =
  "Anonimato protegido: quando você escolhe não se identificar, sua mensagem aparece para a equipe como “Aluno não identificado”. Só a psicóloga pode ver quem escreveu, só quando há risco (nível laranja ou vermelho) e escrevendo o motivo. Isso fica registrado e aparece aqui para você.";
export const VOO_SIGNALS_NOTE = "Lista de sinais de exemplo. Precisa ser revisada por psicólogos antes do uso real.";
export const VOO_MIN_GROUP = 10;
export const VOO_FEW = "Ainda não há respostas suficientes para proteger os alunos";
export const ANON_LABEL = "Aluno não identificado";
export const VOO_STAGE = "Ensino Médio";

export const VOO_MSG = {
  noStudent: "O Pouso é só para alunos do ensino médio com o Kuida Voo ligado.",
  consent: "Antes de usar o Pouso, leia e aceite o combinado de confiança.",
  channelOff: "Este espaço não está ligado na sua escola.",
  text: "Escreva pelo menos algumas palavras (até 1.000 caracteres).",
  mood: "Escolha uma das opções.",
  poll: "Esta enquete não está aberta para você.",
  person: "Escolha com quem você quer falar.",
  when: "Diga qual é o melhor horário para você.",
  noAccess: "O Pouso é confidencial: só a psicóloga, a coordenação e a direção recebem, cada uma o que lhe cabe.",
  notYours: "Esta mensagem não foi encaminhada para o seu perfil.",
  reply: "Escreva a resposta (até 3 frases, primeiro reconhecendo o que o aluno sente).",
  revealRole: "Só a psicóloga pode ver quem escreveu.",
  revealLevel: "A identificação só existe nos níveis laranja e vermelho.",
  revealReason: "Escreva o motivo (pelo menos 15 caracteres). Ele fica no histórico e aparece para o aluno.",
  revealNone: "Esta mensagem já está identificada.",
  onlyPsy: "Só a psicóloga aprova a resposta que vai para a caixa coletiva.",
  note: "Escreva o que foi feito neste passo.",
  caseClosed: "Este caso já foi encerrado.",
  caseEnd: "O caso só é encerrado no acompanhamento de 30 dias.",
  onlyDirection: "Só a direção altera as configurações do Kuida Voo.",
  locked: "Esta trava não pode ser desligada por ninguém.",
  lockSocorro: "Trava: o Socorro agora fica sempre visível.",
  lockRed: "Trava: o nível vermelho sempre vai para a psicóloga, a coordenação e a direção.",
  staffOnly: "O Pouso só pode ser encaminhado à psicóloga, à coordenação ou à direção.",
  retention: "A guarda das mensagens é de 6, 12 ou 24 meses.",
  klass: "O Kuida Voo é só para turmas do ensino médio.",
  hours: "O prazo fica entre 1 e 72 horas.",
} as const;

// ---------- rótulos ----------

export const LEVELS: VooLevel[] = ["verde", "amarelo", "laranja", "vermelho"];
export const LEVEL_LABEL: Record<VooLevel, string> = { verde: "Verde", amarelo: "Amarelo", laranja: "Laranja", vermelho: "Vermelho" };
export const LEVEL_HINT: Record<VooLevel, string> = {
  verde: "Resposta de acolhimento; só entra em número agrupado.",
  amarelo: "Acolhimento e resposta da equipe até o prazo do tema.",
  laranja: "Contatos de socorro e oferta de conversa no mesmo dia.",
  vermelho: "Contatos de socorro na hora e alguém da escola procura o aluno.",
};
export const THEMES: VooTheme[] = ["emocoes", "convivencia", "estudos", "casa", "seguranca"];
export const THEME_LABEL: Record<VooTheme, string> = {
  emocoes: "Emoções", convivencia: "Convivência", estudos: "Estudos e provas", casa: "Casa e família", seguranca: "Segurança",
};
export const MOODS: VooMood[] = ["tranquila", "de_boa", "cansativa", "pesada", "nem_sei"];
export const MOOD_LABEL: Record<VooMood, string> = {
  tranquila: "Tranquila", de_boa: "De boa", cansativa: "Cansativa", pesada: "Pesada", nem_sei: "Nem sei",
};
export const CHANNELS: VooChannel[] = ["checkin", "desabafo", "pergunta", "enquete", "conversa", "relato", "leitura", "socorro"];
export const CHANNEL_LABEL: Record<VooChannel, string> = {
  checkin: "Como você tá?", desabafo: "Desabafa", pergunta: "Pergunta sem vergonha", enquete: "Na sua opinião",
  conversa: "Quero falar com alguém", relato: "Vi algo acontecendo", leitura: "Pra ler quando quiser", socorro: "Socorro agora",
};
export const STAFF_ROLES: VooStaffRole[] = ["psicologa", "coordenacao", "direcao"];
export const STAFF_LABEL: Record<VooStaffRole, string> = { psicologa: "Psicóloga", coordenacao: "Coordenação", direcao: "Direção" };
export const RED_ROLES: readonly VooStaffRole[] = STAFF_ROLES;
export const TONE_LABEL: Record<VooTone, string> = { proximo: "Próximo", formal: "Mais formal" };
export const RETENTION: readonly (6 | 12 | 24)[] = [6, 12, 24];
export const CASE_STEPS: VooCaseStep[] = ["relato", "triagem", "escuta", "protecao", "acompanhamento"];
export const CASE_STEP_LABEL: Record<VooCaseStep, string> = {
  relato: "Relato", triagem: "Triagem", escuta: "Escuta separada", protecao: "Plano de proteção", acompanhamento: "Acompanhamento de 30 dias",
};
export const REPORT_KIND_LABEL = { bullying: "Bullying", briga: "Briga", perigo: "Perigo" } as const;
export const TALK_TIMES = ["No intervalo", "Depois da aula", "Antes da aula", "Prefiro que me chamem"] as const;

/** Travas que ninguém desliga; aparecem com cadeado nas configurações. */
export const VOO_LOCKS = [
  { id: "socorro", label: "Socorro agora", detail: "Os contatos de ajuda ficam sempre visíveis para o aluno." },
  { id: "vermelho", label: "Nível vermelho", detail: "Sempre vai para a psicóloga, a coordenação e a direção, com os contatos de socorro na hora." },
  { id: "familia", label: "Família não lê desabafos", detail: "A família só sabe que o filho tem acesso ao Pouso." },
  { id: "ficha", label: "Nada em nota ou ficha", detail: "O Pouso não entra em nota, ficha, dossiê, painéis, sugestões nem relatórios." },
  { id: "acesso", label: "Registro de acesso", detail: "Cada leitura e resposta da equipe fica no histórico de acessos." },
  { id: "minimo", label: "Mínimo de 10 respostas", detail: "A Revoada não mostra número com menos de 10 respostas." },
] as const;
export type VooLockId = (typeof VOO_LOCKS)[number]["id"];

/** Cards curtos do "Pra ler quando quiser". Textos próprios, sem conselho médico. */
export const READING_CARDS = [
  { id: "prova", title: "Ansiedade com prova", text: "Dar branco acontece com muita gente. Respirar devagar por um minuto e começar pela questão que você sabe costuma ajudar. Se isso se repete, vale contar para alguém da escola." },
  { id: "termino", title: "Término", text: "Terminar dói, mesmo quando foi a melhor escolha. Não precisa fingir que está tudo bem nem resolver tudo hoje. Ficar perto de quem gosta de você ajuda a atravessar." },
  { id: "amigos", title: "Briga com amigos", text: "Amizade também tem dia ruim. Esperar a cabeça esfriar e dizer como você se sentiu, sem acusar, abre mais caminho do que ter razão. Se virou algo que se repete, chame um adulto de confiança." },
  { id: "casa", title: "Conflito em casa", text: "Nem toda casa é tranquila o tempo todo. Você não é responsável por consertar a relação dos adultos. Se em casa alguém te machuca ou te assusta, isso não é briga comum: fale com a gente." },
  { id: "redes", title: "Redes sociais", text: "O que aparece na tela é o melhor pedaço da vida dos outros. Comparar o seu dia inteiro com o recorte de alguém cansa. Se alguém expôs você, não é culpa sua: guarde as provas e peça ajuda." },
  { id: "sono", title: "Sono", text: "Dormir pouco deixa tudo mais pesado: prova, conversa, humor. Deixar o celular longe da cama por meia hora antes de dormir já muda a noite. Se o sono some por muitos dias, conte para alguém." },
] as const;

// ---------- utilidades ----------

function fail(msg: string): never {
  throw new Error(msg);
}
const p2 = (n: number) => String(n).padStart(2, "0");
const day = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const stamp = (d: Date) => `${day(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const addHours = (d: Date, h: number) => new Date(d.getTime() + h * 3600_000);
export function formatVooMoment(iso: string) {
  const [date = "", time = ""] = iso.split("T");
  const [, m, d] = date.split("-");
  return `${d}/${m}${time ? `, ${time}` : ""}`;
}
/** Segunda-feira da semana da data. */
export function weekOf(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return day(x);
}
let seq = 0;
const newId = (prefix: string, at: Date) => `${prefix}-${at.getTime()}-${++seq}`;

// ---------- níveis (regras fixas) ----------

const any = (t: string, stems: string[]) => stems.some((s) => t.includes(s));
const REPEAT = ["todo dia", "todos os dias", "sempre", "de novo", "toda semana", "faz dias", "faz semanas", "faz tempo", "ha dias", "ha semanas", "nao para"];
const HOME = ["em casa", "meu pai", "minha mae", "padrasto", "madrasta", "meus pais", "meu tio", "minha familia", "la de casa", "pra casa", "para casa"];

interface SignalRule {
  label: string;
  theme: VooTheme;
  /** mais de um nível = dúvida: vale o mais alto */
  levels: VooLevel[];
  test: (t: string) => boolean;
}

const SIGNAL_RULES: SignalRule[] = [
  { label: "tristeza que se repete", theme: "emocoes", levels: ["amarelo"], test: (t) => any(t, ["triste", "chorando", "choro", "pra baixo", "desanimad"]) && any(t, REPEAT) },
  { label: "isolamento", theme: "convivencia", levels: ["amarelo"], test: (t) => any(t, ["sozinh", "ninguem fala comigo", "sem amigo", "me isol", "nao tenho amigo", "fico de fora"]) },
  { label: "briga séria", theme: "convivencia", levels: ["amarelo"], test: (t) => any(t, ["briga feia", "briguei feio", "briga seria", "nao nos falamos mais", "parou de falar comigo"]) },
  { label: "ansiedade com prova", theme: "estudos", levels: ["amarelo"], test: (t) => any(t, ["ansied", "ansios", "nervos", "panico", "travo", "travei", "branco"]) && any(t, ["prova", "simulado", "vestibular", "enem", "nota"]) },
  { label: "conflito em casa", theme: "casa", levels: ["amarelo"], test: (t) => any(t, ["brigam", "gritam", "briga", "discut"]) && any(t, HOME) },
  { label: "bullying repetido", theme: "convivencia", levels: ["laranja"], test: (t) => any(t, ["zoam", "zoando", "apelid", "humilh", "bullying", "perseguem", "tiram sarro", "me excluem"]) && any(t, REPEAT) },
  // uma vez só ou repetido? na dúvida entre amarelo e laranja, vale o mais alto
  { label: "possível bullying", theme: "convivencia", levels: ["amarelo", "laranja"], test: (t) => any(t, ["zoam", "zoando", "apelid", "humilh", "bullying", "perseguem", "tiram sarro", "me excluem"]) && !any(t, REPEAT) },
  { label: "exposição íntima", theme: "seguranca", levels: ["laranja"], test: (t) => any(t, ["foto intima", "fotos intimas", "nude", "vazaram", "vazou", "espalharam foto", "espalhou minha foto"]) },
  { label: "desesperança", theme: "emocoes", levels: ["laranja"], test: (t) => any(t, ["nada vai melhorar", "nao vejo saida", "nao adianta mais", "sem esperanca", "nao tem jeito", "nada faz sentido"]) },
  { label: "suspeita de violência", theme: "seguranca", levels: ["laranja"], test: (t) => any(t, ["me bate", "me bateu", "apanho", "apanhei", "me agride", "me agrediu", "me machuca", "medo de voltar pra casa", "medo de voltar para casa", "me ameaca"]) },
  { label: "sinal de risco à vida", theme: "emocoes", levels: ["vermelho"], test: (t) => any(t, ["nao quero mais viver", "quero morrer", "queria morrer", "tirar minha vida", "tirar a minha vida", "sumir pra sempre", "sumir para sempre", "nao aguento mais viver", "acabar com a minha vida"]) },
  { label: "violência sexual", theme: "seguranca", levels: ["vermelho"], test: (t) => any(t, ["abus", "estupr", "me tocou sem", "passou a mao em mim", "me forcou"]) },
  { label: "ameaça de ataque", theme: "seguranca", levels: ["vermelho"], test: (t) => any(t, ["ataque na escola", "massacre", "arma pra escola", "arma para a escola", "vai atirar", "matar todo mundo", "ameacou a escola"]) },
];

/** O que a equipe vê da lista: nível, tema e rótulo. As palavras-gatilho não são exibidas. */
export const SIGNAL_LIST = SIGNAL_RULES.map((r) => ({ label: r.label, theme: r.theme, level: highestLevel(r.levels) }));

/** Na dúvida entre dois níveis, vale o mais alto. */
export function highestLevel(levels: readonly VooLevel[]): VooLevel {
  return levels.reduce<VooLevel>((top, l) => (LEVELS.indexOf(l) > LEVELS.indexOf(top) ? l : top), "verde");
}

export interface Classified {
  level: VooLevel;
  theme: VooTheme;
  signals: string[];
  /** a suspeita cita a casa ou alguém da família */
  involvesFamily: boolean;
}

const GREEN_THEME: [VooTheme, string[]][] = [
  ["estudos", ["prova", "nota", "estud", "vestibular", "enem", "materia"]],
  ["casa", HOME],
  ["convivencia", ["amig", "turma", "namor", "colega", "termin"]],
];

export function classify(text: string): Classified {
  const t = plain(text);
  const hits = SIGNAL_RULES.filter((r) => r.test(t));
  const level = highestLevel(hits.flatMap((r) => r.levels));
  const top = hits.find((r) => highestLevel(r.levels) === level);
  const theme = top?.theme ?? GREEN_THEME.find(([, stems]) => any(t, stems))?.[0] ?? "emocoes";
  const violence = hits.some((r) => r.label === "suspeita de violência" || r.label === "violência sexual");
  return { level, theme, signals: hits.map((r) => r.label), involvesFamily: violence && any(t, HOME) };
}

export const needsHuman = (level: VooLevel) => level !== "verde";
/** Laranja e vermelho sempre mostram os contatos de socorro e nunca ficam só na resposta automática. */
export const showsHelp = (level: VooLevel) => level === "laranja" || level === "vermelho";

const AUTO: Record<VooTone, Record<VooLevel, string>> = {
  proximo: {
    verde: "Obrigado por confiar e contar isso. Dá para perceber que isso mexeu com você. O que mais você gostaria de dizer, ou quer falar com alguém?",
    amarelo: "Isso parece estar pesando, e faz sentido você se sentir assim. Alguém da equipe vai te responder até amanhã. O que tem sido mais difícil para você, e quer falar com alguém antes disso?",
    laranja: "O que você contou é sério, e você não precisa carregar isso sozinho. Alguém da escola pode conversar com você ainda hoje. Qual seria o melhor momento para você, ou quer falar com alguém agora?",
    vermelho: "O que você está sentindo importa, e você não está sozinho. Alguém da escola vai te procurar hoje. Se o perigo é agora, ligue para um dos números abaixo: do que você precisa neste momento, quer falar com alguém?",
  },
  formal: {
    verde: "Agradecemos por compartilhar. Percebemos que isso é importante para você. O que mais gostaria de contar, ou quer falar com alguém?",
    amarelo: "Entendemos que isso tem pesado para você. Alguém da equipe vai te responder até amanhã. O que tem sido mais difícil, e quer falar com alguém antes disso?",
    laranja: "O que você contou é sério, e a escola está com você. Alguém da equipe pode conversar com você ainda hoje. Qual seria o melhor momento, ou quer falar com alguém agora?",
    vermelho: "O que você está sentindo importa, e você não está sozinho. Alguém da escola vai te procurar hoje. Se o perigo é agora, ligue para um dos números abaixo: do que você precisa neste momento, quer falar com alguém?",
  },
};

/** Resposta de acolhimento: até 3 frases, reconhece primeiro, pergunta aberta e porta aberta. */
export const autoReply = (level: VooLevel, tone: VooTone = "proximo") => AUTO[tone][level];
export const sentenceCount = (text: string) => text.split(/[.?!]+/).filter((s) => s.trim()).length;

// ---------- configurações ----------

export function defaultVooSettings(klassIds: string[] = []): VooSettings {
  return {
    klassIds,
    channels: { checkin: true, desabafo: true, pergunta: true, enquete: true, conversa: true, relato: true, leitura: true, socorro: true },
    themes: {
      emocoes: { role: "psicologa", hours: 24 },
      convivencia: { role: "coordenacao", hours: 24 },
      estudos: { role: "coordenacao", hours: 24 },
      casa: { role: "psicologa", hours: 24 },
      seguranca: { role: "psicologa", hours: 24 },
    },
    tone: "proximo",
    orangeRoles: ["psicologa", "coordenacao"],
    onCall: { name: "Direção de plantão", phone: "(19) 90000-0190" },
    retentionMonths: 12,
  };
}

export interface StaffActor {
  personId: string;
  role: Role;
}

const isStaff = (role: Role): role is VooStaffRole => (STAFF_ROLES as Role[]).includes(role);

/** Quem recebe cada nível. Verde ninguém lê; professora e família nunca recebem. */
export function receives(s: VooSettings, role: Role, level: VooLevel, theme: VooTheme): boolean {
  if (!isStaff(role)) return false;
  if (level === "verde") return false;
  if (level === "amarelo") return s.themes[theme].role === role;
  if (level === "laranja") return s.orangeRoles.includes(role);
  return RED_ROLES.includes(role);
}

export const canOpenVooTeam = (role: Role) => isStaff(role);

export interface VooSettingsPatch {
  klassIds?: string[];
  channels?: Partial<Record<VooChannel, boolean>>;
  themes?: Partial<Record<VooTheme, { role: Role; hours: number }>>;
  tone?: VooTone;
  orangeRoles?: Role[];
  /** aceito só para a trava responder: o vermelho não muda */
  redRoles?: Role[];
  onCall?: { name: string; phone: string };
  retentionMonths?: number;
}

function log(db: DB, a: StaffActor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-voo-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: db.people.find((p) => p.id === a.personId)?.name ?? "Escola",
    role: a.role,
    what,
  });
}

/** Só a direção altera. As travas respondem com erro em vez de aceitar em silêncio. */
export function updateVooSettings(db: DB, a: StaffActor, patch: VooSettingsPatch, at: Date) {
  if (a.role !== "direcao") fail(VOO_MSG.onlyDirection);
  const s = db.voo.settings;
  if (patch.channels?.socorro === false) fail(VOO_MSG.lockSocorro);
  if (patch.redRoles && RED_ROLES.some((r) => !patch.redRoles!.includes(r))) fail(VOO_MSG.lockRed);
  if (patch.klassIds) {
    const ok = patch.klassIds.every((id) => db.classes.find((k) => k.id === id)?.stage === VOO_STAGE);
    if (!ok) fail(VOO_MSG.klass);
    s.klassIds = [...new Set(patch.klassIds)];
  }
  if (patch.channels) s.channels = { ...s.channels, ...patch.channels, socorro: true };
  if (patch.themes) {
    (Object.entries(patch.themes) as [VooTheme, { role: Role; hours: number }][]).forEach(([theme, v]) => {
      if (!isStaff(v.role)) fail(VOO_MSG.staffOnly);
      if (!Number.isFinite(v.hours) || v.hours < 1 || v.hours > 72) fail(VOO_MSG.hours);
      s.themes[theme] = { role: v.role, hours: Math.round(v.hours) };
    });
  }
  if (patch.tone) s.tone = patch.tone;
  if (patch.orangeRoles) {
    if (!patch.orangeRoles.every(isStaff)) fail(VOO_MSG.staffOnly);
    // laranja nunca fica sem ninguém: a psicóloga sempre recebe
    s.orangeRoles = STAFF_ROLES.filter((r) => r === "psicologa" || patch.orangeRoles!.includes(r));
  }
  if (patch.onCall) s.onCall = { name: patch.onCall.name.trim().slice(0, 60), phone: patch.onCall.phone.trim().slice(0, 20) };
  if (patch.retentionMonths !== undefined) {
    const m = RETENTION.find((r) => r === patch.retentionMonths);
    if (!m) fail(VOO_MSG.retention);
    s.retentionMonths = m;
  }
  log(db, a, at, "Alterou as configurações do Kuida Voo");
}

/** Qualquer tentativa de desligar uma trava é recusada, para qualquer perfil. */
export function setVooLock(_db: DB, _a: StaffActor, _lock: VooLockId, _on: boolean): never {
  fail(VOO_MSG.locked);
}

export interface VooSettingsView {
  settings: VooSettings;
  canEdit: boolean;
  classes: { id: string; name: string; on: boolean }[];
  locks: typeof VOO_LOCKS;
}

export function vooSettingsView(db: DB, a: StaffActor): VooSettingsView {
  if (a.role !== "direcao" && a.role !== "coordenacao") fail(VOO_MSG.onlyDirection);
  return {
    settings: db.voo.settings,
    canEdit: a.role === "direcao",
    classes: db.classes.filter((k) => k.stage === VOO_STAGE).map((k) => ({ id: k.id, name: k.name, on: db.voo.settings.klassIds.includes(k.id) })),
    locks: VOO_LOCKS,
  };
}

// ---------- aluno (Pouso) ----------

export interface StudentActor {
  personId: string;
}

/** O aluno da conta, se a turma dele tem o Voo ligado. */
export function vooStudent(db: DB, a: StudentActor) {
  const person = db.people.find((p) => p.id === a.personId && p.active && p.roles.includes("aluno"));
  const student = person?.studentId ? db.students.find((s) => s.id === person.studentId) : undefined;
  if (!student || !db.voo.settings.klassIds.includes(student.klassId)) return null;
  return student;
}

export const hasConsent = (db: DB, studentId: string) => db.voo.consents.some((c) => c.studentId === studentId);

function student(db: DB, a: StudentActor, channel?: VooChannel) {
  const st = vooStudent(db, a) ?? fail(VOO_MSG.noStudent);
  if (!hasConsent(db, st.id)) fail(VOO_MSG.consent);
  if (channel && !db.voo.settings.channels[channel]) fail(VOO_MSG.channelOff);
  return st;
}

export function acceptTrust(db: DB, a: StudentActor, at: Date) {
  const st = vooStudent(db, a) ?? fail(VOO_MSG.noStudent);
  if (!hasConsent(db, st.id)) db.voo.consents.push({ studentId: st.id, at: stamp(at) });
}

/** Semanal e opcional: uma resposta por semana (a nova troca a anterior). */
export function sendCheckin(db: DB, a: StudentActor, mood: VooMood, at: Date) {
  const st = student(db, a, "checkin");
  if (!MOODS.includes(mood)) fail(VOO_MSG.mood);
  const week = weekOf(at);
  db.voo.checkins = db.voo.checkins.filter((c) => !(c.studentId === st.id && c.week === week));
  db.voo.checkins.push({ studentId: st.id, week, mood, at: stamp(at) });
}

function dueFor(s: VooSettings, level: VooLevel, theme: VooTheme, at: Date): string | undefined {
  if (level === "verde") return undefined;
  if (level === "amarelo") return stamp(addHours(at, s.themes[theme].hours));
  if (level === "laranja") return `${day(at)}T23:59`;
  return stamp(at);
}

function openCase(db: DB, c: Pick<VooCase, "kind" | "origin" | "level" | "theme" | "involvesFamily">, at: Date) {
  const s = db.voo.settings;
  const role: VooStaffRole = c.level === "amarelo" ? s.themes[c.theme].role : "psicologa";
  const owner = db.people.find((p) => p.active && p.roles.includes(role));
  const item: VooCase = { ...c, id: newId("voo-caso", at), step: "relato", ownerId: owner?.id ?? "", notes: [], openedAt: stamp(at) };
  db.voo.cases.unshift(item);
  return item;
}

export interface SendInput {
  channel: "desabafo" | "pergunta";
  text: string;
  /** só vale no desabafo; a pergunta é sempre anônima */
  identified?: boolean;
}

export function sendMessage(db: DB, a: StudentActor, input: SendInput, at: Date): VooMessage {
  const st = student(db, a, input.channel);
  const text = input.text.trim();
  if (text.length < 3 || text.length > 1000) fail(VOO_MSG.text);
  const c = classify(text);
  const due = dueFor(db.voo.settings, c.level, c.theme, at);
  const msg: VooMessage = {
    id: newId("voo-msg", at),
    channel: input.channel,
    authorId: st.id,
    identified: input.channel === "desabafo" && input.identified === true,
    text,
    at: stamp(at),
    level: c.level,
    theme: c.theme,
    signals: c.signals,
    autoReply: autoReply(c.level, db.voo.settings.tone),
    replies: [],
    status: "aberta",
    ...(due ? { dueAt: due } : {}),
  };
  db.voo.messages.unshift(msg);
  if (showsHelp(c.level)) {
    const bullying = c.signals.some((s) => s.includes("bullying") || s === "exposição íntima");
    openCase(db, { kind: bullying ? "bullying" : "risco", origin: { type: "mensagem", id: msg.id }, level: c.level, theme: c.theme, involvesFamily: c.involvesFamily }, at);
  }
  return msg;
}

export function votePoll(db: DB, a: StudentActor, pollId: string, option: number) {
  const st = student(db, a, "enquete");
  const poll = db.voo.polls.find((p) => p.id === pollId && p.open && p.klassId === st.klassId) ?? fail(VOO_MSG.poll);
  if (!Number.isInteger(option) || option < 0 || option >= poll.options.length) fail(VOO_MSG.poll);
  poll.votes = poll.votes.filter((v) => v.studentId !== st.id);
  poll.votes.push({ studentId: st.id, option });
}

/** Com quem o aluno pode pedir conversa: psicóloga, coordenação e os professores da turma dele. */
export function talkPeople(db: DB, klassId: string) {
  const klass = db.classes.find((k) => k.id === klassId);
  const teacherIds = [klass?.teacherId, klass?.assistantTeacherId].filter((x): x is string => !!x);
  return db.people
    .filter((p) => p.active && (p.roles.includes("psicologa") || p.roles.includes("coordenacao") || teacherIds.includes(p.id)))
    .map((p) => ({
      personId: p.id,
      name: p.name,
      label: p.roles.includes("psicologa") ? "Psicóloga da escola" : teacherIds.includes(p.id) ? "Professor(a) da sua turma" : "Coordenação",
    }));
}

export function requestTalk(db: DB, a: StudentActor, input: { toPersonId: string; when: string; note?: string }, at: Date) {
  const st = student(db, a, "conversa");
  if (!talkPeople(db, st.klassId).some((p) => p.personId === input.toPersonId)) fail(VOO_MSG.person);
  const when = input.when.trim();
  if (!when) fail(VOO_MSG.when);
  const note = (input.note ?? "").trim().slice(0, 300);
  db.voo.talkRequests.unshift({ id: newId("voo-conv", at), studentId: st.id, toPersonId: input.toPersonId, when: when.slice(0, 60), ...(note ? { note } : {}), at: stamp(at), status: "pedido" });
}

const REPORT_FLOOR: Record<"bullying" | "briga" | "perigo", VooLevel[]> = {
  bullying: ["amarelo", "laranja"], // não dá para saber se é repetido: vale o mais alto
  briga: ["amarelo"],
  perigo: ["laranja"],
};

/** Relato anônimo: o autor não é guardado, então ninguém consegue saber quem relatou. */
export function sendReport(db: DB, a: StudentActor, input: { kind: "bullying" | "briga" | "perigo"; text: string; where?: string }, at: Date) {
  student(db, a, "relato");
  const text = input.text.trim();
  if (text.length < 3 || text.length > 1000) fail(VOO_MSG.text);
  const c = classify(text);
  const level = highestLevel([c.level, ...REPORT_FLOOR[input.kind]]);
  const theme: VooTheme = c.level === level ? c.theme : input.kind === "perigo" ? "seguranca" : "convivencia";
  const id = newId("voo-rel", at);
  const kase = openCase(db, { kind: input.kind === "perigo" ? "risco" : "bullying", origin: { type: "relato", id }, level, theme, involvesFamily: c.involvesFamily }, at);
  const where = (input.where ?? "").trim().slice(0, 80);
  db.voo.reports.unshift({ id, kind: input.kind, text, ...(where ? { where } : {}), at: stamp(at), level, signals: c.signals, caseId: kase.id });
  return { level, reply: autoReply(level, db.voo.settings.tone), showHelp: showsHelp(level) };
}

export interface PollView {
  id: string;
  question: string;
  options: string[];
  open: boolean;
  myVote: number | null;
  total: number;
  /** % por opção; null com menos de 10 respostas */
  results: number[] | null;
  feedback: { asked: string; done: string } | null;
}

function pollView(poll: DB["voo"]["polls"][number], studentId?: string): PollView {
  const total = poll.votes.length;
  return {
    id: poll.id,
    question: poll.question,
    options: poll.options,
    open: poll.open,
    myVote: studentId ? (poll.votes.find((v) => v.studentId === studentId)?.option ?? null) : null,
    total,
    results: total >= VOO_MIN_GROUP ? poll.options.map((_, i) => Math.round((poll.votes.filter((v) => v.option === i).length / total) * 100)) : null,
    feedback: poll.feedback ? { asked: poll.feedback.asked, done: poll.feedback.done } : null,
  };
}

const staffLabel = (role: Role) => (isStaff(role) ? (role === "psicologa" ? "Psicóloga da escola" : STAFF_LABEL[role]) : "Equipe da escola");

export interface MyMessage {
  id: string;
  channel: "desabafo" | "pergunta";
  at: string;
  text: string;
  identified: boolean;
  level: VooLevel;
  autoReply: string;
  showHelp: boolean;
  replies: { from: string; at: string; text: string }[];
  /** aviso de que a psicóloga viu quem escreveu, com o motivo */
  reveal: { at: string; reason: string } | null;
}

const myMessage = (m: VooMessage): MyMessage => ({
  id: m.id,
  channel: m.channel,
  at: m.at,
  text: m.text,
  identified: m.identified,
  level: m.level,
  autoReply: m.autoReply,
  showHelp: showsHelp(m.level),
  replies: m.replies.map((r) => ({ from: staffLabel(r.byRole), at: r.at, text: r.text })),
  reveal: m.reveal ? { at: m.reveal.at, reason: m.reveal.reason } : null,
});

export interface PousoView {
  firstName: string;
  klassName: string;
  consented: boolean;
  channels: Record<VooChannel, boolean>;
  moodThisWeek: VooMood | null;
  messages: MyMessage[];
  /** caixa coletiva: perguntas da turma com resposta aprovada, sem autor */
  answers: { id: string; question: string; answer: string }[];
  polls: PollView[];
  people: ReturnType<typeof talkPeople>;
  talks: { id: string; to: string; when: string; at: string; status: "pedido" | "combinado"; answer: string | null }[];
  onCall: { name: string; phone: string };
}

/** Tudo o que o aluno vê: só o que é dele, mais a caixa coletiva e as enquetes da turma. */
export function pousoView(db: DB, a: StudentActor, at: Date): PousoView | null {
  const st = vooStudent(db, a);
  if (!st) return null;
  const v = db.voo;
  const consented = hasConsent(db, st.id);
  const classmates = new Set(db.students.filter((s) => s.klassId === st.klassId).map((s) => s.id));
  const week = weekOf(at);
  return {
    firstName: st.name.split(" ")[0] ?? st.name,
    klassName: db.classes.find((k) => k.id === st.klassId)?.name ?? "",
    consented,
    channels: { ...v.settings.channels, socorro: true },
    moodThisWeek: consented ? (v.checkins.find((c) => c.studentId === st.id && c.week === week)?.mood ?? null) : null,
    messages: consented ? v.messages.filter((m) => m.authorId === st.id).map(myMessage) : [],
    answers: consented
      ? v.messages.filter((m) => m.channel === "pergunta" && m.publicAnswer && classmates.has(m.authorId)).map((m) => ({ id: m.id, question: m.text, answer: m.publicAnswer!.text }))
      : [],
    polls: consented ? v.polls.filter((p) => p.klassId === st.klassId).map((p) => pollView(p, st.id)) : [],
    people: talkPeople(db, st.klassId),
    talks: consented
      ? v.talkRequests.filter((t) => t.studentId === st.id).map((t) => ({
          id: t.id,
          to: db.people.find((p) => p.id === t.toPersonId)?.name ?? "Equipe da escola",
          when: t.when,
          at: t.at,
          status: t.status,
          answer: t.answer?.text ?? null,
        }))
      : [],
    onCall: v.settings.onCall,
  };
}

// ---------- equipe: Fila do Pouso ----------

function staff(a: StaffActor) {
  if (!isStaff(a.role)) fail(VOO_MSG.noAccess);
}

export interface QueueItem {
  id: string;
  channel: "desabafo" | "pergunta";
  level: VooLevel;
  theme: VooTheme;
  signals: string[];
  text: string;
  at: string;
  /** nome só quando o aluno se identificou ou, para a psicóloga, depois da revelação */
  author: string;
  anonymous: boolean;
  canReveal: boolean;
  reveal: { at: string; reason: string } | null;
  dueAt: string | null;
  overdue: boolean;
  status: "aberta" | "respondida";
  autoReply: string;
  replies: { from: string; at: string; text: string }[];
}

function authorFor(db: DB, m: VooMessage, a: StaffActor) {
  const name = db.students.find((s) => s.id === m.authorId)?.name ?? "Aluno";
  if (m.identified) return name;
  return m.reveal && a.role === "psicologa" ? name : ANON_LABEL;
}

const canReveal = (m: VooMessage, a: StaffActor) => a.role === "psicologa" && !m.identified && !m.reveal && showsHelp(m.level);

function queueItem(db: DB, m: VooMessage, a: StaffActor, at: Date): QueueItem {
  return {
    id: m.id,
    channel: m.channel,
    level: m.level,
    theme: m.theme,
    signals: m.signals,
    text: m.text,
    at: m.at,
    author: authorFor(db, m, a),
    anonymous: !m.identified,
    canReveal: canReveal(m, a),
    reveal: m.reveal ? { at: m.reveal.at, reason: m.reveal.reason } : null,
    dueAt: m.dueAt ?? null,
    overdue: m.status === "aberta" && !!m.dueAt && m.dueAt < stamp(at),
    status: m.status,
    autoReply: m.autoReply,
    replies: m.replies.map((r) => ({ from: staffLabel(r.byRole), at: r.at, text: r.text })),
  };
}

/** A fila de quem está agindo: por nível e prazo. O verde nunca aparece (só entra na Revoada). */
export function queueView(db: DB, a: StaffActor, at: Date): QueueItem[] {
  if (!isStaff(a.role)) return [];
  return db.voo.messages
    .filter((m) => receives(db.voo.settings, a.role, m.level, m.theme))
    .map((m) => queueItem(db, m, a, at))
    .sort((x, y) => Number(x.status === "respondida") - Number(y.status === "respondida") || LEVELS.indexOf(y.level) - LEVELS.indexOf(x.level) || (x.dueAt ?? "").localeCompare(y.dueAt ?? ""));
}

function messageFor(db: DB, a: StaffActor, id: string) {
  staff(a);
  const m = db.voo.messages.find((x) => x.id === id);
  if (!m || !receives(db.voo.settings, a.role, m.level, m.theme)) fail(VOO_MSG.notYours);
  return m;
}

/** Como o aluno vai ver a resposta, antes de enviar. */
export function previewReply(a: StaffActor, text: string) {
  return { from: staffLabel(a.role), text: text.trim(), tooLong: sentenceCount(text) > 3 };
}

export function replyMessage(db: DB, a: StaffActor, id: string, text: string, at: Date) {
  const m = messageFor(db, a, id);
  const clean = text.trim();
  if (clean.length < 3 || clean.length > 600) fail(VOO_MSG.reply);
  m.replies.push({ id: newId("voo-resp", at), at: stamp(at), byId: a.personId, byRole: a.role, text: clean });
  m.status = "respondida";
  log(db, a, at, `Respondeu a uma mensagem do Pouso (nível ${LEVEL_LABEL[m.level].toLowerCase()})`);
}

/**
 * Anonimato protegido: só a psicóloga, só em laranja ou vermelho, com motivo escrito.
 * Fica no histórico de acessos e na mensagem, onde o aluno lê.
 */
export function revealAuthor(db: DB, a: StaffActor, id: string, reason: string, at: Date) {
  if (a.role !== "psicologa") fail(VOO_MSG.revealRole);
  const m = db.voo.messages.find((x) => x.id === id) ?? fail(VOO_MSG.notYours);
  if (!showsHelp(m.level)) fail(VOO_MSG.revealLevel);
  if (m.identified || m.reveal) fail(VOO_MSG.revealNone);
  const clean = reason.trim();
  if (clean.length < 15) fail(VOO_MSG.revealReason);
  m.reveal = { at: stamp(at), byId: a.personId, reason: clean.slice(0, 300) };
  log(db, a, at, `Viu quem escreveu uma mensagem não identificada do Pouso (nível ${LEVEL_LABEL[m.level].toLowerCase()}). Motivo: ${clean.slice(0, 120)}`);
  return db.students.find((s) => s.id === m.authorId)?.name ?? "Aluno";
}

export function logQueueRead(db: DB, a: StaffActor, at: Date) {
  staff(a);
  log(db, a, at, "Abriu a Fila do Pouso");
}

// ---------- equipe: Pergunta sem vergonha ----------

export interface QuestionItem {
  id: string;
  text: string;
  at: string;
  level: VooLevel;
  answer: string | null;
}

/** As perguntas chegam sempre sem autor, e só a psicóloga responde para a caixa coletiva. */
export function questionsView(db: DB, a: StaffActor): QuestionItem[] {
  if (a.role !== "psicologa") return [];
  return db.voo.messages
    .filter((m) => m.channel === "pergunta")
    .map((m) => ({ id: m.id, text: m.text, at: m.at, level: m.level, answer: m.publicAnswer?.text ?? null }))
    .sort((x, y) => Number(!!x.answer) - Number(!!y.answer) || y.at.localeCompare(x.at));
}

export function publishAnswer(db: DB, a: StaffActor, id: string, text: string, at: Date) {
  if (a.role !== "psicologa") fail(VOO_MSG.onlyPsy);
  const m = db.voo.messages.find((x) => x.id === id && x.channel === "pergunta") ?? fail(VOO_MSG.notYours);
  const clean = text.trim();
  if (clean.length < 3 || clean.length > 600) fail(VOO_MSG.reply);
  m.publicAnswer = { text: clean, at: stamp(at), byId: a.personId };
  if (m.level === "verde") m.status = "respondida";
  log(db, a, at, "Publicou uma resposta na caixa coletiva do Pouso");
}

// ---------- pedidos de conversa ----------

export interface TalkItem {
  id: string;
  studentName: string;
  klassName: string;
  when: string;
  note: string | null;
  at: string;
  status: "pedido" | "combinado";
  answer: string | null;
}

/** Só a pessoa que o aluno escolheu vê o pedido — inclusive quando é uma professora. */
export function talkRequestsFor(db: DB, a: StaffActor): TalkItem[] {
  if (a.role === "responsavel" || a.role === "aluno") return [];
  return db.voo.talkRequests
    .filter((t) => t.toPersonId === a.personId)
    .map((t) => {
      const st = db.students.find((s) => s.id === t.studentId);
      return {
        id: t.id,
        studentName: st?.name ?? "Aluno",
        klassName: db.classes.find((k) => k.id === st?.klassId)?.name ?? "",
        when: t.when,
        note: t.note ?? null,
        at: t.at,
        status: t.status,
        answer: t.answer?.text ?? null,
      };
    });
}

export function answerTalk(db: DB, a: StaffActor, id: string, text: string, at: Date) {
  const t = db.voo.talkRequests.find((x) => x.id === id && x.toPersonId === a.personId) ?? fail(VOO_MSG.notYours);
  const clean = text.trim();
  if (clean.length < 3 || clean.length > 300) fail(VOO_MSG.reply);
  t.answer = { text: clean, at: stamp(at) };
  t.status = "combinado";
  log(db, a, at, "Combinou uma conversa pedida pelo Pouso");
}

// ---------- equipe: Casos ----------

export const CASE_FAMILY_GUIDE =
  "A suspeita envolve alguém da família. Não avise a família: acione o Conselho Tutelar e registre aqui a data e o que foi combinado.";
export const CASE_DEFAULT_GUIDE = "Antes de falar com a família, combine com o aluno como e quando isso vai acontecer.";

export interface CaseView {
  id: string;
  kind: "bullying" | "risco";
  origin: "relato" | "mensagem";
  level: VooLevel;
  theme: VooTheme;
  text: string;
  detail: string | null;
  /** quem escreveu a mensagem, conforme o anonimato; em relato de "Vi algo acontecendo" é sempre null */
  author: string | null;
  step: VooCaseStep;
  owner: string;
  involvesFamily: boolean;
  guide: string;
  notes: { at: string; by: string; step: VooCaseStep; text: string }[];
  openedAt: string;
  followUpUntil: string | null;
  closedAt: string | null;
}

function caseText(db: DB, c: VooCase, a: StaffActor): Pick<CaseView, "text" | "detail" | "author"> {
  if (c.origin.type === "relato") {
    const r = db.voo.reports.find((x) => x.id === c.origin.id);
    return { text: r?.text ?? "", detail: r ? `${REPORT_KIND_LABEL[r.kind]}${r.where ? ` · ${r.where}` : ""} · relato anônimo` : null, author: null };
  }
  const m = db.voo.messages.find((x) => x.id === c.origin.id);
  return { text: m?.text ?? "", detail: m?.signals.join(", ") || null, author: m ? authorFor(db, m, a) : null };
}

export function casesView(db: DB, a: StaffActor): CaseView[] {
  if (!isStaff(a.role)) return [];
  return db.voo.cases
    .filter((c) => receives(db.voo.settings, a.role, c.level, c.theme))
    .map((c) => ({
      id: c.id,
      kind: c.kind,
      origin: c.origin.type,
      level: c.level,
      theme: c.theme,
      ...caseText(db, c, a),
      step: c.step,
      owner: db.people.find((p) => p.id === c.ownerId)?.name ?? "Sem responsável",
      involvesFamily: c.involvesFamily,
      guide: c.involvesFamily ? CASE_FAMILY_GUIDE : CASE_DEFAULT_GUIDE,
      notes: c.notes.map((n) => ({ at: n.at, by: db.people.find((p) => p.id === n.byId)?.name ?? staffLabel(n.byRole), step: n.step, text: n.text })),
      openedAt: c.openedAt,
      followUpUntil: c.followUpUntil ?? null,
      closedAt: c.closedAt ?? null,
    }))
    .sort((x, y) => Number(!!x.closedAt) - Number(!!y.closedAt) || LEVELS.indexOf(y.level) - LEVELS.indexOf(x.level) || y.openedAt.localeCompare(x.openedAt));
}

function caseFor(db: DB, a: StaffActor, id: string) {
  staff(a);
  const c = db.voo.cases.find((x) => x.id === id);
  if (!c || !receives(db.voo.settings, a.role, c.level, c.theme)) fail(VOO_MSG.notYours);
  if (c.closedAt) fail(VOO_MSG.caseClosed);
  return c;
}

/** Registro datado no passo atual; com `advance`, o caso segue para o próximo passo. */
export function addCaseNote(db: DB, a: StaffActor, id: string, text: string, advance: boolean, at: Date) {
  const c = caseFor(db, a, id);
  const clean = text.trim();
  if (clean.length < 5) fail(VOO_MSG.note);
  c.notes.push({ at: stamp(at), byId: a.personId, byRole: a.role, step: c.step, text: clean.slice(0, 600) });
  const next = CASE_STEPS[CASE_STEPS.indexOf(c.step) + 1];
  if (advance && next) {
    c.step = next;
    if (next === "acompanhamento") c.followUpUntil = day(new Date(at.getFullYear(), at.getMonth(), at.getDate() + 30));
  }
  log(db, a, at, `Registrou em um caso do Kuida Voo (${CASE_STEP_LABEL[c.step]})`);
}

export function setCaseFamily(db: DB, a: StaffActor, id: string, involvesFamily: boolean, at: Date) {
  const c = caseFor(db, a, id);
  c.involvesFamily = involvesFamily;
  log(db, a, at, involvesFamily ? "Marcou que a suspeita de um caso do Kuida Voo envolve a família" : "Desmarcou a suspeita sobre a família em um caso do Kuida Voo");
}

export function takeCase(db: DB, a: StaffActor, id: string, at: Date) {
  const c = caseFor(db, a, id);
  c.ownerId = a.personId;
  log(db, a, at, "Assumiu um caso do Kuida Voo");
}

export function closeVooCase(db: DB, a: StaffActor, id: string, text: string, at: Date) {
  const c = caseFor(db, a, id);
  if (c.step !== "acompanhamento") fail(VOO_MSG.caseEnd);
  const clean = text.trim();
  if (clean.length < 5) fail(VOO_MSG.note);
  c.notes.push({ at: stamp(at), byId: a.personId, byRole: a.role, step: c.step, text: clean.slice(0, 600) });
  c.closedAt = stamp(at);
  log(db, a, at, "Encerrou um caso do Kuida Voo");
}

// ---------- equipe: Revoada (clima por turma, sem nomes) ----------

export interface Grouped<T extends string> {
  total: number;
  /** % por item; null com menos de 10 respostas */
  shares: { key: T; label: string; percent: number }[] | null;
}

function grouped<T extends string>(keys: readonly T[], labels: Record<T, string>, values: T[]): Grouped<T> {
  const total = values.length;
  if (total < VOO_MIN_GROUP) return { total, shares: null };
  return { total, shares: keys.map((key) => ({ key, label: labels[key], percent: Math.round((values.filter((v) => v === key).length / total) * 100) })) };
}

export interface RevoadaClass {
  klassId: string;
  klassName: string;
  weeks: { week: string; label: string; mood: Grouped<VooMood> }[];
  themes: Grouped<VooTheme>;
  polls: PollView[];
}

/** Só números agrupados. Com menos de 10 respostas, o total também fica de fora da tela. */
export function revoadaView(db: DB, a: StaffActor, at: Date): RevoadaClass[] {
  if (!isStaff(a.role)) return [];
  const v = db.voo;
  const start = weekOf(at);
  const weeks = [0, 1, 2, 3].map((back) => {
    const [y, m, d] = start.split("-").map(Number);
    return day(new Date(y!, m! - 1, d! - back * 7));
  });
  return db.classes
    .filter((k) => v.settings.klassIds.includes(k.id))
    .map((k) => {
      const ids = new Set(db.students.filter((s) => s.klassId === k.id).map((s) => s.id));
      return {
        klassId: k.id,
        klassName: k.name,
        weeks: weeks.map((week, i) => ({
          week,
          label: i === 0 ? "Esta semana" : `Semana de ${formatVooMoment(week)}`,
          mood: grouped(MOODS, MOOD_LABEL, v.checkins.filter((c) => c.week === week && ids.has(c.studentId)).map((c) => c.mood)),
        })),
        themes: grouped(THEMES, THEME_LABEL, v.messages.filter((m) => ids.has(m.authorId)).map((m) => m.theme)),
        polls: v.polls.filter((p) => p.klassId === k.id).map((p) => pollView(p)),
      };
    });
}

// ---------- família ----------

/** A única coisa que a família sabe: se o filho tem acesso ao Pouso. Nunca o conteúdo. */
export function familyVooAccess(db: Pick<DB, "voo" | "students">, studentId: string): boolean {
  const st = db.students.find((s) => s.id === studentId);
  return !!st && !!db.voo && db.voo.settings.klassIds.includes(st.klassId);
}

// ---------- guarda das mensagens ----------

/** Apaga o que passou do prazo de guarda, menos o que ainda sustenta um caso aberto. */
export function purgeOldVoo(db: DB, at: Date) {
  const v = db.voo;
  const limit = stamp(new Date(at.getFullYear(), at.getMonth() - v.settings.retentionMonths, at.getDate()));
  const keep = new Set(v.cases.filter((c) => !c.closedAt).map((c) => c.origin.id));
  v.messages = v.messages.filter((m) => m.at >= limit || keep.has(m.id));
  v.reports = v.reports.filter((r) => r.at >= limit || keep.has(r.id));
  v.talkRequests = v.talkRequests.filter((t) => t.at >= limit);
  v.checkins = v.checkins.filter((c) => c.at >= limit);
}

// ---------- dados fictícios ----------

export const VOO_KLASS_ID = "k-voo-1";
export const VOO_TEACHER_ID = "prof-voo";
export const VOO_STUDENT_EMAIL = "aluno@demo.kuida";
export const VOO_FAMILY_EMAIL = "familia3@demo.kuida";

const VOO_NAMES = [
  "Íris Tavares Monteiro", "Abel Nóbrega Farias", "Bianca Paixão Leal", "Caetano Brandão Reis", "Dandara Queiroz Sena",
  "Estêvão Guimarães Luz", "Flora Bittencourt Maia", "Gustavo Aragão Pires", "Helena Sardinha Cruz", "Ivo Camargo Teles",
  "Janaína Figueira Brito", "Kauê Medeiros Pacheco", "Lia Vasconcelos Rangel", "Martim Siqueira Bento",
];
const WEEK_MOODS: VooMood[] = ["de_boa", "tranquila", "cansativa", "de_boa", "pesada", "cansativa", "de_boa", "nem_sei", "tranquila", "cansativa", "de_boa", "pesada"];

function emptyVoo(): VooData {
  return { settings: defaultVooSettings([VOO_KLASS_ID]), consents: [], checkins: [], messages: [], polls: [], talkRequests: [], reports: [], cases: [] };
}

/**
 * Uma turma fictícia da 1ª série do médio, 14 alunos, a conta do aluno e a de um responsável.
 * Os textos de exemplo não trazem conteúdo de autolesão: o caso vermelho leva só o rótulo.
 */
export function seedVoo(db: DB, today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const at = (daysAgo: number, time: string) => `${day(new Date(y!, m! - 1, d! - daysAgo))}T${time}`;
  const base = { active: true, createdAt: "2026-07-01T08:00", createdBy: "dir-1", klassIds: [] as string[], children: [] };

  if (!db.teachers.some((t) => t.id === VOO_TEACHER_ID)) db.teachers.push({ id: VOO_TEACHER_ID, name: "Ícaro Bandeira Lins", role: "professora" });
  if (!db.classes.some((k) => k.id === VOO_KLASS_ID)) {
    db.classes.push({ id: VOO_KLASS_ID, name: "1ª série do médio", stage: "Ensino Médio", ageRange: "15 anos", teacherId: VOO_TEACHER_ID });
  }
  const ids = VOO_NAMES.map((_, i) => `al-voo-${i + 1}`);
  VOO_NAMES.forEach((name, i) => {
    if (db.students.some((s) => s.id === ids[i])) return;
    db.students.push({
      id: ids[i]!, name, klassId: VOO_KLASS_ID, guardianName: i === 0 ? "Sônia Tavares Monteiro" : "Responsável não cadastrado",
      support: false, birthDate: `2011-${p2((i % 12) + 1)}-${p2(((i * 7) % 27) + 1)}`, distanceBand: null, enrollment: `2026M${p2(i + 1)}`,
    });
  });
  const add = (person: DB["people"][number]) => {
    if (!db.people.some((p) => p.id === person.id || p.email === person.email)) db.people.push(person);
  };
  add({ ...base, id: VOO_TEACHER_ID, name: "Ícaro Bandeira Lins", email: "icaro.lins@demo.kuida", roles: ["professora"], klassIds: [VOO_KLASS_ID] });
  add({ ...base, id: "pes-aluno-1", name: VOO_NAMES[0]!, email: VOO_STUDENT_EMAIL, roles: ["aluno"], studentId: ids[0]! });
  add({ ...base, id: "pes-familia-3", name: "Sônia Tavares Monteiro", email: VOO_FAMILY_EMAIL, whatsapp: "19900000204", roles: ["responsavel"], children: [{ studentId: ids[0]!, relation: "mãe" }] });

  const psy = db.psychologist.id;
  const coord = db.teachers.find((t) => t.role === "coordenacao")?.id ?? "coord-1";
  const v = emptyVoo();
  // a conta de demonstração começa sem o aceite, para mostrar o combinado de confiança
  v.consents = ids.slice(1).map((studentId) => ({ studentId, at: at(20, "09:00") }));
  const monday = weekOf(new Date(y!, m! - 1, d!));
  const weekBack = (n: number) => {
    const [wy, wm, wd] = monday.split("-").map(Number);
    return day(new Date(wy!, wm! - 1, wd! - n * 7));
  };
  // esta semana: 12 respostas (aparece); semana passada: 11; antes disso: 7 (fica de fora)
  [12, 11, 7, 10].forEach((n, back) => {
    ids.slice(1, n + 1).forEach((studentId, i) => {
      v.checkins.push({ studentId, week: weekBack(back), mood: WEEK_MOODS[(i + back * 2) % WEEK_MOODS.length]!, at: `${weekBack(back)}T07:${p2(10 + i)}` });
    });
  });

  const tone = v.settings.tone;
  const msg = (n: number, o: Pick<VooMessage, "channel" | "authorId" | "identified" | "text" | "at"> & Partial<VooMessage>): VooMessage => {
    const c = classify(o.text);
    const level = o.level ?? c.level;
    const theme = o.theme ?? c.theme;
    const when = new Date(`${o.at}:00`);
    const due = dueFor(v.settings, level, theme, when);
    return { id: `voo-msg-seed-${n}`, signals: c.signals, autoReply: autoReply(level, tone), replies: [], status: "aberta", ...(due ? { dueAt: due } : {}), ...o, level, theme };
  };
  const green = [
    "Hoje foi um dia comum, só queria registrar que consegui apresentar o trabalho.", "Gostei da aula de hoje, mas estou cansado da semana.",
    "Fiquei feliz que o grupo me chamou para o trabalho de história.", "Estou tentando organizar meus horários de estudo.",
    "A semana de provas acabou, que alívio.", "Meu amigo mudou de turma e sinto falta de conversar no intervalo.", "Não sei direito o que quero fazer depois do médio.",
  ];
  green.forEach((text, i) => v.messages.push(msg(i + 1, { channel: "desabafo", authorId: ids[2 + i]!, identified: i % 2 === 0, text, at: at(12 - i, "18:20") })));
  v.messages.push(
    msg(20, { channel: "desabafo", authorId: ids[3]!, identified: false, text: "Fico muito nervoso antes de prova e travo, mesmo tendo estudado.", at: at(0, "07:40") }),
    msg(21, { channel: "desabafo", authorId: ids[5]!, identified: true, text: "No intervalo fico sozinho, ninguém fala comigo desde que mudei de turma.", at: at(1, "12:15") }),
    msg(22, {
      channel: "desabafo", authorId: ids[0]!, identified: true, text: "Estou ansiosa com a prova de matemática e deu branco no simulado.", at: at(3, "19:05"), status: "respondida",
      replies: [{ id: "voo-resp-seed-1", at: at(2, "10:30"), byId: coord, byRole: "coordenacao", text: "Dar branco assusta, ainda mais depois de estudar. O que costuma acontecer logo antes de travar? Se quiser, combinamos um horário para conversar." }],
    }),
    msg(23, { channel: "desabafo", authorId: ids[7]!, identified: false, text: "Todo dia zoam meu jeito de falar na sala e colocaram apelido em mim.", at: at(0, "08:05") }),
    msg(24, { channel: "desabafo", authorId: ids[9]!, identified: false, text: "Tenho medo de voltar pra casa quando meu padrasto está lá, ele me machuca.", at: at(1, "17:45") }),
    // exemplo de nível vermelho: o texto não é reproduzido, só o rótulo
    msg(25, {
      channel: "desabafo", authorId: ids[11]!, identified: false, at: at(0, "07:15"), level: "vermelho", theme: "emocoes", signals: ["sinal de risco à vida"],
      text: "Mensagem de exemplo com sinal de risco à vida. O texto não é mostrado na demonstração.",
    }),
    msg(30, { channel: "pergunta", authorId: ids[4]!, identified: false, text: "É normal não ter vontade de sair com os amigos às vezes?", at: at(6, "20:10"), status: "respondida", publicAnswer: { text: "É, sim. Todo mundo tem fases em que prefere ficar mais quieto. Se a vontade some por muito tempo ou vem com tristeza, vale conversar com alguém.", at: at(5, "09:00"), byId: psy } }),
    msg(31, { channel: "pergunta", authorId: ids[6]!, identified: false, text: "Como falar para um amigo que uma brincadeira dele me incomoda?", at: at(9, "21:30"), status: "respondida", publicAnswer: { text: "Dá para dizer com calma, a sós, o que aconteceu e como você se sentiu, sem acusar. Se a brincadeira continuar depois disso, peça ajuda a um adulto da escola.", at: at(8, "09:20"), byId: psy } }),
    msg(32, { channel: "pergunta", authorId: ids[8]!, identified: false, text: "Como estudar quando em casa tem muito barulho?", at: at(4, "19:40"), status: "respondida", publicAnswer: { text: "Barulho atrapalha mesmo. Algumas pessoas se dão bem estudando em blocos curtos; outras usam a biblioteca da escola depois da aula. Quer testar um dos dois nesta semana?", at: at(3, "08:50"), byId: psy } }),
    msg(33, { channel: "pergunta", authorId: ids[10]!, identified: false, text: "Como saber se estou pronto para namorar?", at: at(0, "06:50") }),
  );
  v.messages.sort((a, b) => b.at.localeCompare(a.at));

  v.polls = [
    {
      id: "voo-enq-1", klassId: VOO_KLASS_ID, question: "O que mais ajudaria na semana de provas?", options: ["Plantão de dúvidas", "Mais tempo entre as provas", "Sala de estudo silenciosa"],
      votes: ids.slice(1, 12).map((studentId, i) => ({ studentId, option: i % 3 })), open: true, createdAt: at(4, "08:00"),
    },
    {
      id: "voo-enq-2", klassId: VOO_KLASS_ID, question: "Onde falta um lugar para ficar no intervalo?", options: ["Pátio coberto", "Biblioteca", "Quadra"],
      votes: ids.slice(1, 14).map((studentId, i) => ({ studentId, option: i % 4 === 0 ? 0 : i % 2 ? 1 : 2 })), open: false, createdAt: at(40, "08:00"),
      feedback: { asked: "Vocês pediram um lugar calmo para ficar no intervalo.", done: "A biblioteca agora abre no intervalo, todos os dias.", at: at(12, "08:00") },
    },
  ];
  v.talkRequests = [
    { id: "voo-conv-seed-1", studentId: ids[2]!, toPersonId: psy, when: "No intervalo", note: "Queria falar sobre a escolha do curso.", at: at(1, "13:10"), status: "pedido" },
    { id: "voo-conv-seed-2", studentId: ids[4]!, toPersonId: VOO_TEACHER_ID, when: "Depois da aula", at: at(0, "07:55"), status: "pedido" },
  ];

  const mkCase = (n: number, c: Omit<VooCase, "id" | "ownerId">): VooCase => ({ ...c, id: `voo-caso-seed-${n}`, ownerId: c.level === "amarelo" ? coord : psy });
  v.reports = [
    { id: "voo-rel-seed-1", kind: "bullying", text: "Um grupo tem excluído um colega dos trabalhos e feito piada dele no corredor.", where: "Corredor do 2º andar", at: at(2, "12:40"), level: "laranja", signals: [], caseId: "voo-caso-seed-1" },
  ];
  v.cases = [
    mkCase(1, {
      kind: "bullying", origin: { type: "relato", id: "voo-rel-seed-1" }, level: "laranja", theme: "convivencia", step: "triagem", involvesFamily: false, openedAt: at(2, "12:40"),
      notes: [{ at: at(2, "15:00"), byId: coord, byRole: "coordenacao", step: "relato", text: "Relato recebido. Vamos observar o corredor no intervalo antes de chamar alguém." }],
    }),
    mkCase(2, { kind: "bullying", origin: { type: "mensagem", id: "voo-msg-seed-23" }, level: "laranja", theme: "convivencia", step: "relato", involvesFamily: false, openedAt: at(0, "08:05"), notes: [] }),
    mkCase(3, { kind: "risco", origin: { type: "mensagem", id: "voo-msg-seed-24" }, level: "laranja", theme: "seguranca", step: "relato", involvesFamily: true, openedAt: at(1, "17:45"), notes: [] }),
    mkCase(4, { kind: "risco", origin: { type: "mensagem", id: "voo-msg-seed-25" }, level: "vermelho", theme: "emocoes", step: "relato", involvesFamily: false, openedAt: at(0, "07:15"), notes: [] }),
  ];
  db.voo = v;
}

/** Dados salvos antes deste módulo ganham a turma, as contas e os exemplos, sem perder o resto. */
export function withVooDefaults(db: DB, today: string): DB {
  if (!db.voo?.settings) seedVoo(db, today);
  return db;
}
