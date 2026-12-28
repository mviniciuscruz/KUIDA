// Regras do "Áudio da turma": um áudio só que fala de várias crianças.
// Funções puras sobre o DB, com quem está logado e a data; lançam um Error em português quando
// a regra recusa. Só este arquivo (e o seed/store, para criar as listas vazias) toca em
// `db.classAudios`, `db.classAudioDoubts` e `db.restrictedCases` — um teste varre o src para garantir.
//
// Banco real: o n8n transcreve o áudio e chama `audio_turma_separar(turma, texto)`, que grava em
// `audios_turma`, `audio_turma_duvidas`, `registros` (pendentes) e `casos_restritos`. As leituras
// daqui viram funções com RLS: `minhas_duvidas()`, `fila_registros()`, `casos_restritos_direcao()`.
import { addStep, stepStamp, trailOf } from "./caminho";
import { detectGuardianFlags } from "./depoimentos";
import { diagnosisGuard } from "./inclusao";
import type { Actor } from "./meetings";
import { reportAuthorName, reportBlockReason, suggestTrack } from "./relatos";
import {
  GUARDIAN_RULE_LABEL,
  type ClassAudio,
  type ClassAudioDoubt,
  type ClassAudioDoubtKind,
  type ClassAudioSegment,
  type DB,
  type GuardianHit,
  type GuardianRuleType,
  type Record_,
  type RecordStep,
  type RestrictedCase,
  type Role,
  type Student,
} from "./types";

export const CLASS_AUDIO_MAX_TEXT = 3000;
export const CLASS_AUDIO_EXAMPLE_SECONDS = 52;
export const DECISION_MIN = 5;

export const CLASS_AUDIO_MSG = {
  goldenRule: "Na dúvida, o Kuida pergunta. Ele nunca adivinha.",
  demoNote: "Na demonstração, o áudio gravado não é transcrito de verdade: use o áudio de exemplo ou escreva o texto.",
  emptyText: "Escreva ou cole o que você quer contar sobre a turma.",
  longText: `O texto pode ter até ${CLASS_AUDIO_MAX_TEXT} caracteres.`,
  notFoundInClass: "Não encontrei essa criança na sua turma",
  noName: "Este trecho não cita o nome de nenhuma criança. De quem você está falando?",
  severalChildren: "Este trecho fala de mais de uma criança. Sobre quem é o registro?",
  restrictedThanks: "Obrigado por contar. A direção foi avisada e vai cuidar disso.",
  doubtNotYours: "Só quem enviou o áudio responde a esta pergunta.",
  doubtAnswered: "Esta pergunta já foi respondida.",
  doubtWrongChild: "Escolha uma criança desta turma.",
  onlyManagers: "Só a coordenação e a direção aprovam registros.",
  ownRecord: "Quem escreveu o registro não aprova o próprio. Peça a outra pessoa da coordenação ou da direção.",
  notPending: "Este registro não está aguardando aprovação.",
  recordNotFound: "Registro não encontrado.",
  decisionRequired: "Este registro tem um alerta. Escreva o que foi decidido antes de aprovar.",
  keepFact: "Sugestão: mantenha o fato que a pessoa viu e tire o rótulo.",
  labelInText: "O texto aprovado ainda traz um rótulo ou diagnóstico. Mantenha só o que a criança fez ou disse.",
  shortText: "O texto do registro ficou curto demais.",
  flagNote: "Escreva em poucas palavras por que este registro precisa de alerta.",
  alreadyOpen: "Este registro já tem um alerta em aberto.",
  noOpenAlert: "Este registro não tem alerta em aberto.",
  resolveNote: "Escreva o que foi decidido para resolver o alerta.",
  onlyDirection: "Só a direção conduz os casos restritos.",
  caseNotFound: "Caso não encontrado.",
  caseNote: "Escreva a providência antes de salvar.",
  caseCloseNeedsNote: "Anote ao menos uma providência antes de encerrar o caso.",
} as const;

const fail = (msg: string): never => {
  throw new Error(msg);
};

const isManager = (a: Pick<Actor, "role">) => a.role === "direcao" || a.role === "coordenacao";
const firstName = (name: string) => name.split(" ")[0] ?? name;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tokens = (s: string) => norm(s).match(/[\p{L}\p{N}]+/gu) ?? [];
const byName = <T extends { name: string }>(list: T[]) => [...list].sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));

function log(db: DB, by: string, role: Role, at: Date, what: string) {
  db.accessLog.unshift({ id: `log-at-${at.getTime()}-${db.accessLog.length}`, at: stepStamp(at).replace("T", " "), by, role, what });
}

const studentName = (db: Pick<DB, "students">, id: string | undefined) => db.students.find((s) => s.id === id)?.name ?? "Criança não identificada";

// ---------- Guardião: regras fixas de texto ----------

const LABEL_WORDS = ["preguicos", "malcriad", "mal educad", "birrent", "problematic", "crianca dificil", "sem limite", "e agressiv"];
const HEALTH_WORDS = ["febre", "vomit", "doenca", "doente", "convuls", "desmai", "crise de asma"];
const COMPARE_WORDS = [
  "melhor que", "melhor do que", "pior que", "pior do que", "mais que os colegas", "menos que os colegas", "diferente dos colegas",
  "diferente das outras", "diferente dos outros", "ao contrario d", "enquanto os outros", "enquanto os colegas", "como os outros",
  "mais lento que", "mais lenta que", "mais atrasad", "atras dos colegas", "o mais fraco", "a mais fraca", "o pior da", "a pior da", "o melhor da", "a melhor da",
];
const FAMILY_WORDS = [
  "a mae nao", "o pai nao", "os pais nao", "a familia nao", "culpa da mae", "culpa do pai", "culpa dos pais", "culpa da familia",
  "familia desestruturad", "pais ausentes", "mae ausente", "pai ausente", "falta de limite em casa", "nao cuidam", "nao cuida del",
];
const VIOLENCE_WORDS = ["marca rox", "marcas rox", "hematoma", "marcas no corpo", "queimadura", "bateram nel", "abus", "medo de ir para casa", "medo de voltar para casa", "apanha em casa"];

const has = (text: string, words: string[]) => words.some((w) => text.includes(w));

/** Partes de uma frase (entre vírgulas), para apontar só o trecho que pede cuidado. */
function clauses(text: string) {
  return text
    .split(/(?<=[.!?;])\s+|\n+|,\s*/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function clauseTypes(clause: string): GuardianRuleType[] {
  const t = norm(clause);
  const flags = detectGuardianFlags({ students: [] }, "", clause).map((f) => f.type);
  const out: GuardianRuleType[] = [];
  if (diagnosisGuard(clause) || has(t, LABEL_WORDS)) out.push("diagnostico");
  else if (flags.includes("saude") || has(t, HEALTH_WORDS)) out.push("saude");
  if (has(t, COMPARE_WORDS)) out.push("comparacao");
  if (flags.includes("juizo_outra_familia") || has(t, FAMILY_WORDS)) out.push("juizo_familia");
  if (flags.includes("violencia") || has(t, VIOLENCE_WORDS)) out.push("violencia");
  return out;
}

/**
 * O que o Guardião aponta num texto: diagnóstico ou rótulo, saúde, comparação entre crianças,
 * juízo sobre a família e suspeita de violência. Banco real: o n8n confere antes de gravar.
 */
export function guardianCheck(text: string): GuardianHit[] {
  const hits: GuardianHit[] = [];
  clauses(text).forEach((c) => clauseTypes(c).forEach((type) => hits.push({ type, excerpt: c })));
  return hits;
}

export const hasViolence = (hits: GuardianHit[]) => hits.some((h) => h.type === "violencia");

/** Sugestão para quem aprova: fica o fato, sai a parte que o Guardião apontou. Vazio = não há o que manter. */
export function suggestFactOnly(text: string): string {
  const kept = text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((sentence) =>
      sentence
        .split(/,\s*/)
        .filter((c) => c.trim() && clauseTypes(c).length === 0)
        .join(", ")
        .trim(),
    )
    .filter(Boolean)
    .map((s) => (/[.!?…]$/.test(s) ? s : `${s}.`));
  return kept.join(" ");
}

// ---------- separar por criança ----------

export interface SplitSegment {
  text: string;
  /** "unica" = uma criança só, sem dúvida */
  kind: "unica" | ClassAudioDoubtKind;
  studentId?: string;
  candidateIds: string[];
  /** nome ou apelido citado, como a escola escreve */
  mention?: string;
  hits: GuardianHit[];
}

/** Crianças ativas da turma. Banco real: `alunos` com matrícula ativa na turma. */
function classStudents(db: Pick<DB, "students">, klassId: string) {
  return db.students.filter((s) => s.klassId === klassId);
}

const STOP = new Set([
  "hoje", "ontem", "amanha", "segunda", "terca", "quarta", "quinta", "sexta", "sabado", "domingo", "kuida", "deus", "janeiro", "fevereiro", "marco",
  "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro", "natal", "pascoa", "escola", "infantil", "fundamental",
]);

/** Palavra com cara de nome (maiúscula no meio da frase) que não é de ninguém da turma. */
function strangerName(sentence: string): string | undefined {
  const raw = sentence.match(/[\p{L}]+/gu) ?? [];
  return raw.find((w, i) => i > 0 && /^\p{Lu}\p{Ll}+$/u.test(w) && !STOP.has(norm(w)));
}

interface Mention {
  at: number;
  label: string;
  candidates: Student[];
}

function mentionsIn(sentence: string, students: Student[]): Mention[] {
  const words = tokens(sentence);
  const used = new Array<boolean>(words.length).fill(false);
  const found: Mention[] = [];
  const indexOf = (seq: string[]) => {
    if (!seq.length) return -1;
    for (let i = 0; i + seq.length <= words.length; i++) {
      if (seq.every((w, j) => words[i + j] === w && !used[i + j])) return i;
    }
    return -1;
  };
  const take = (i: number, n: number) => {
    for (let j = i; j < i + n; j++) used[j] = true;
  };
  // 1) nome completo: não deixa dúvida
  students.forEach((st) => {
    const seq = tokens(st.name);
    if (seq.length < 2) return;
    const i = indexOf(seq);
    if (i >= 0) {
      take(i, seq.length);
      found.push({ at: i, label: st.name, candidates: [st] });
    }
  });
  // 2) primeiro nome ou apelido: pode ser de mais de uma criança
  const keys = new Map<string, { label: string; students: Student[] }>();
  const addKey = (label: string, st: Student) => {
    const key = tokens(label).join(" ");
    if (!key) return;
    const entry = keys.get(key) ?? { label, students: [] };
    if (!entry.students.includes(st)) entry.students.push(st);
    keys.set(key, entry);
  };
  students.forEach((st) => {
    addKey(firstName(st.name), st);
    if (st.nickname) addKey(st.nickname, st);
  });
  [...keys.entries()]
    .sort((x, y) => y[0].length - x[0].length)
    .forEach(([key, entry]) => {
      const seq = key.split(" ");
      let i = indexOf(seq);
      while (i >= 0) {
        take(i, seq.length);
        // "Caio Souza" resolve a dúvida entre dois Caios quando o sobrenome dito é de um só
        const next = words[i + seq.length];
        const bySurname = next ? entry.students.filter((st) => tokens(st.name).slice(1).includes(next)) : [];
        found.push({ at: i, label: entry.label, candidates: bySurname.length === 1 ? bySurname : entry.students });
        i = indexOf(seq);
      }
    });
  return found.sort((x, y) => x.at - y.at);
}

/**
 * Separa o texto em trechos e diz de quem é cada um — só entre as crianças da turma escolhida,
 * e só em turma que a pessoa pode ver. Ignora acentos e maiúsculas e compara palavras inteiras.
 * Nunca adivinha: nome repetido, nome de fora da turma, mais de uma criança ou trecho sem nome viram dúvida.
 */
export function splitClassAudio(db: Pick<DB, "classes" | "students">, a: Actor, klassId: string, text: string): SplitSegment[] {
  const reason = reportBlockReason(db, a, klassId);
  if (reason) fail(reason);
  const students = classStudents(db, klassId);
  return text
    .split(/(?<=[.!?;])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => tokens(s).length >= 2)
    .map((sentence): SplitSegment => {
      const hits = guardianCheck(sentence);
      const mentions = mentionsIn(sentence, students);
      const doubtful = mentions.find((m) => m.candidates.length > 1);
      if (doubtful) return { text: sentence, kind: "nome_repetido", candidateIds: byName(doubtful.candidates).map((s) => s.id), mention: doubtful.label, hits };
      const ids = [...new Set(mentions.map((m) => m.candidates[0]!.id))];
      if (ids.length === 1) return { text: sentence, kind: "unica", studentId: ids[0]!, candidateIds: ids, hits };
      if (ids.length > 1) return { text: sentence, kind: "varias_criancas", candidateIds: ids, hits };
      const stranger = strangerName(sentence);
      return stranger ? { text: sentence, kind: "fora_da_turma", candidateIds: [], mention: stranger, hits } : { text: sentence, kind: "sem_nome", candidateIds: [], hits };
    });
}

/**
 * Texto do áudio de exemplo, com nomes de crianças que existem na turma. Quando a turma tem duas
 * crianças com o mesmo primeiro nome ou apelido, uma das frases usa esse nome de propósito.
 */
export function exampleClassAudio(db: Pick<DB, "classes" | "students">, klassId: string): { text: string; durationSec: number } {
  const students = classStudents(db, klassId);
  const count = (label: string) => students.filter((s) => norm(firstName(s.name)) === norm(label) || (s.nickname && norm(s.nickname) === norm(label))).length;
  const shared = students.map((s) => firstName(s.name)).find((n) => count(n) > 1) ?? students.find((s) => s.nickname && count(s.nickname) > 1)?.nickname;
  const unique = students.map((s) => firstName(s.name)).filter((n) => count(n) === 1);
  const [a, b, c, d] = unique;
  const story = shared ?? d;
  const parts = [
    a ? `${a} dividiu o lanche com a colega.` : "",
    story ? `${story} contou uma história linda na roda.` : "",
    b ? `${b} chorou na chegada, acho que tem autismo.` : "",
    c ? `E ${c} estava com uma marca roxa no braço.` : "",
  ];
  return { text: parts.filter(Boolean).join(" "), durationSec: CLASS_AUDIO_EXAMPLE_SECONDS };
}

/** A demonstração precisa de uma turma com duas crianças de mesmo primeiro nome: cria a segunda, se faltar. */
export const NAMESAKE_ID = "al-xara";
export function ensureNamesake(db: Pick<DB, "classes" | "students">, klassId = "turma-2") {
  const students = classStudents(db, klassId);
  if (!students.length || students.some((s) => s.id === NAMESAKE_ID)) return;
  const firsts = students.map((s) => norm(firstName(s.name)));
  if (firsts.some((f, i) => firsts.indexOf(f) !== i)) return;
  const twin = students[1] ?? students[0]!;
  db.students.push({
    id: NAMESAKE_ID,
    name: `${firstName(twin.name)} Monteiro Lacerda`,
    klassId,
    guardianName: "Helena Lacerda",
    support: false,
    birthDate: twin.birthDate,
    distanceBand: null,
  });
}

// ---------- enviar o áudio ----------

const nextId = (prefix: string, list: { id: string }[], at: Date) => `${prefix}-${at.getTime()}-${list.length + 1}`;

function newCase(db: DB, a: Actor, at: Date, input: Pick<RestrictedCase, "origin" | "text" | "klassId" | "candidateIds" | "trail"> & Partial<RestrictedCase>): RestrictedCase {
  const item: RestrictedCase = {
    id: nextId("caso", db.restrictedCases, at),
    at: stepStamp(at),
    reporterId: a.userId,
    reporterName: reportAuthorName(db, a),
    reporterRole: a.role,
    viewerIds: [a.userId],
    status: "aberto",
    notes: [],
    ...input,
  };
  db.restrictedCases.unshift(item);
  return item;
}

interface Origin {
  audio: ClassAudio;
  segment: ClassAudioSegment;
  steps: RecordStep[];
}

/** Trecho com criança certa: vira registro aguardando aprovação — ou caso restrito, se houver suspeita de violência. */
function fileSegment(db: DB, a: Actor, at: Date, o: Origin, text: string, studentId: string, hits: GuardianHit[], otherStudentId?: string) {
  const author = reportAuthorName(db, a);
  const when = stepStamp(at);
  if (hasViolence(hits)) {
    const restricted: RecordStep = { step: "restrito", by: "Guardião", at: when, note: "Suspeita de violência: só a direção e quem relatou enxergam." };
    const item = newCase(db, a, at, { origin: "audio_turma", text, klassId: o.audio.klassId, studentId, candidateIds: [studentId], audioId: o.audio.id, trail: [...o.steps, restricted] });
    o.segment.caseId = item.id;
    o.segment.outcome = "restrito";
    o.segment.text = "";
    return;
  }
  const klass = db.classes.find((k) => k.id === o.audio.klassId);
  const others = hits.filter((h) => h.type !== "violencia");
  const record: Record_ = {
    id: nextId("reg-at", db.records, at),
    studentId,
    klassId: o.audio.klassId,
    teacherId: klass?.teacherId ?? a.userId,
    date: when.slice(0, 10),
    text,
    track: suggestTrack(text),
    isSupportData: false,
    status: "pendente",
    authorId: a.userId,
    authorName: author,
    authorRole: a.role,
    classAudioId: o.audio.id,
    ...(otherStudentId ? { involvesOtherStudentId: otherStudentId } : {}),
    ...(others.length ? { guardianAlert: { hits: others, status: "aberto" as const, raisedBy: "Guardião", raisedAt: when } } : {}),
    trail: [
      ...o.steps,
      { step: "conferido", by: "Guardião", at: when, note: others.length ? `Alerta para a coordenação: ${alertLabels(others).join(", ")}.` : "Sem alerta." },
    ],
  };
  db.records.push(record);
  o.segment.outcome = "registro";
  o.segment.recordId = record.id;
}

export const alertLabels = (hits: GuardianHit[]) => [...new Set(hits.map((h) => GUARDIAN_RULE_LABEL[h.type]))];

export interface ClassAudioInput {
  klassId: string;
  text: string;
  source: ClassAudio["source"];
}

/**
 * Recebe o áudio da turma (na demonstração, o texto do exemplo ou o que a pessoa escreveu), separa
 * por criança e confere com o Guardião. Só grava registro quando a criança é uma só e certa.
 */
export function sendClassAudio(db: DB, a: Actor, input: ClassAudioInput, at: Date): ClassAudio {
  const text = input.text.trim();
  const segments = splitClassAudio(db, a, input.klassId, text);
  if (!segments.length) fail(CLASS_AUDIO_MSG.emptyText);
  if (text.length > CLASS_AUDIO_MAX_TEXT) fail(CLASS_AUDIO_MSG.longText);
  const author = reportAuthorName(db, a);
  const when = stepStamp(at);
  const audio: ClassAudio = {
    id: nextId("at", db.classAudios, at),
    klassId: input.klassId,
    authorId: a.userId,
    authorName: author,
    authorRole: a.role,
    at: when,
    source: input.source,
    ...(input.source === "exemplo" ? { durationSec: CLASS_AUDIO_EXAMPLE_SECONDS } : {}),
    segments: [],
  };
  db.classAudios.unshift(audio);
  const base: RecordStep[] = [
    { step: input.source === "exemplo" ? "falado" : "escrito", by: author, at: when, note: "Áudio da turma" },
    { step: "separado", by: "Kuida", at: when },
  ];
  segments.forEach((s, i) => {
    const segment: ClassAudioSegment = { id: `${audio.id}-t${i + 1}`, text: s.text, outcome: "duvida" };
    audio.segments.push(segment);
    if (s.kind === "unica") {
      fileSegment(db, a, at, { audio, segment, steps: base }, s.text, s.studentId!, s.hits);
      return;
    }
    const violence = hasViolence(s.hits);
    const doubt: ClassAudioDoubt = {
      id: `${segment.id}-d`,
      audioId: audio.id,
      segmentId: segment.id,
      klassId: input.klassId,
      authorId: a.userId,
      excerpt: violence ? "" : s.text,
      kind: s.kind,
      ...(s.mention ? { mention: s.mention } : {}),
      candidateIds: s.candidateIds,
      createdAt: when,
      status: "aberta",
    };
    segment.doubtId = doubt.id;
    if (violence) {
      // dúvida de nome + suspeita de violência: a direção é avisada na hora, sem gravar em ficha nenhuma
      const item = newCase(db, a, at, {
        origin: "audio_turma",
        text: s.text,
        klassId: input.klassId,
        candidateIds: s.candidateIds,
        doubtId: doubt.id,
        audioId: audio.id,
        trail: [
          ...base,
          { step: "restrito", by: "Guardião", at: when, note: "Suspeita de violência: só a direção e quem relatou enxergam." },
          { step: "em_duvida", by: "Kuida", at: when, note: "Ainda sem ficha: quem relatou precisa confirmar de qual criança falava." },
        ],
      });
      doubt.caseId = item.id;
      segment.caseId = item.id;
      segment.text = "";
    }
    db.classAudioDoubts.unshift(doubt);
  });
  const klassName = db.classes.find((k) => k.id === input.klassId)?.name ?? "turma";
  log(db, author, a.role, at, `Enviou um áudio da turma (${klassName}): ${audio.segments.length} trecho(s) separados`);
  if (db.restrictedCases.some((c) => c.audioId === audio.id)) log(db, "Guardião", a.role, at, "Avisou a direção de um registro restrito");
  return audio;
}

// ---------- perguntas para quem enviou ----------

export interface DoubtView {
  id: string;
  excerpt: string;
  kind: ClassAudioDoubtKind;
  question: string;
  /** uma criança por botão, com o nome completo */
  options: { id: string; name: string }[];
  /** true = as opções são a turma inteira (o Kuida não achou candidato) */
  wholeClass: boolean;
  klassName: string;
  createdAt: string;
  /** o trecho também é restrito: a direção já foi avisada */
  restricted: boolean;
}

function doubtView(db: DB, d: ClassAudioDoubt): DoubtView {
  const narrowed = d.kind === "nome_repetido" || d.kind === "varias_criancas";
  const pool = narrowed ? db.students.filter((s) => d.candidateIds.includes(s.id)) : classStudents(db, d.klassId);
  const question =
    d.kind === "nome_repetido"
      ? `De qual ${d.mention ?? "criança"} você está falando?`
      : d.kind === "varias_criancas"
        ? CLASS_AUDIO_MSG.severalChildren
        : d.kind === "fora_da_turma"
          ? `${CLASS_AUDIO_MSG.notFoundInClass}${d.mention ? ` (${d.mention})` : ""}. Escolha na lista ou descarte o trecho.`
          : CLASS_AUDIO_MSG.noName;
  return {
    id: d.id,
    excerpt: d.caseId ? (db.restrictedCases.find((c) => c.id === d.caseId)?.text ?? "") : d.excerpt,
    kind: d.kind,
    question,
    options: byName(pool).map((s) => ({ id: s.id, name: s.name })),
    wholeClass: !narrowed,
    klassName: db.classes.find((k) => k.id === d.klassId)?.name ?? "",
    createdAt: d.createdAt,
    restricted: !!d.caseId,
  };
}

/** "Perguntas para você": só as dúvidas de quem está logado, até ela responder. Banco real: `minhas_duvidas()`. */
export function openDoubts(db: DB, a: Actor): DoubtView[] {
  if (a.role === "responsavel") return [];
  return db.classAudioDoubts.filter((d) => d.authorId === a.userId && d.status === "aberta").map((d) => doubtView(db, d));
}

/**
 * Resposta à dúvida. Com uma criança, o trecho segue o caminho normal (registro aguardando aprovação
 * ou caso restrito). Com null ("Não é nenhuma delas" / descartar), o trecho não vai para ficha nenhuma.
 */
export function answerDoubt(db: DB, a: Actor, doubtId: string, studentId: string | null, at: Date): { restricted: boolean; studentId: string | null } {
  const d = db.classAudioDoubts.find((x) => x.id === doubtId);
  if (!d || d.authorId !== a.userId) fail(CLASS_AUDIO_MSG.doubtNotYours);
  if (d.status !== "aberta") fail(CLASS_AUDIO_MSG.doubtAnswered);
  const audio = db.classAudios.find((x) => x.id === d.audioId);
  const segment = audio?.segments.find((s) => s.id === d.segmentId);
  const linked = d.caseId ? db.restrictedCases.find((c) => c.id === d.caseId) : undefined;
  const author = reportAuthorName(db, a);
  const when = stepStamp(at);
  d.answeredAt = when;
  if (studentId === null) {
    d.status = "descartada";
    if (segment) segment.outcome = linked ? "restrito" : "descartado";
    // suspeita de violência nunca é apagada: a direção segue com o caso, sabendo que a criança não foi confirmada
    linked?.trail.push({ step: "duvida_respondida", by: author, at: when, note: "Quem relatou disse que não é nenhuma das crianças sugeridas." });
    log(db, author, a.role, at, "Descartou um trecho em dúvida do áudio da turma");
    return { restricted: !!linked, studentId: null };
  }
  const narrowed = d.kind === "nome_repetido" || d.kind === "varias_criancas";
  const allowed = narrowed ? d.candidateIds.includes(studentId) : classStudents(db, d.klassId).some((s) => s.id === studentId);
  if (!allowed) fail(CLASS_AUDIO_MSG.doubtWrongChild);
  d.status = "respondida";
  d.studentId = studentId;
  const answered: RecordStep = { step: "duvida_respondida", by: author, at: when, note: `Confirmou: ${studentName(db, studentId)}.` };
  if (linked) {
    linked.studentId = studentId;
    linked.trail.push(answered);
    if (segment) segment.outcome = "restrito";
    log(db, author, a.role, at, "Confirmou a criança de um registro restrito");
    return { restricted: true, studentId };
  }
  if (audio && segment) {
    const steps: RecordStep[] = [
      { step: audio.source === "exemplo" ? "falado" : "escrito", by: audio.authorName, at: audio.at, note: "Áudio da turma" },
      { step: "separado", by: "Kuida", at: audio.at },
      { step: "em_duvida", by: "Kuida", at: d.createdAt, note: doubtView(db, d).question },
      answered,
    ];
    const other = d.kind === "varias_criancas" ? d.candidateIds.find((id) => id !== studentId) : undefined;
    fileSegment(db, a, at, { audio, segment, steps }, d.excerpt, studentId, guardianCheck(d.excerpt), other);
  }
  log(db, author, a.role, at, `Respondeu a uma dúvida do áudio da turma: ${studentName(db, studentId)}`);
  return { restricted: false, studentId };
}

// ---------- o que quem enviou vê depois ----------

export interface SegmentView {
  id: string;
  text: string;
  outcome: ClassAudioSegment["outcome"];
  studentId?: string;
  studentName?: string;
  /** o que o Guardião pediu para a coordenação conferir */
  alerts: string[];
  doubt?: DoubtView;
}

export interface ClassAudioView {
  id: string;
  klassName: string;
  at: string;
  source: ClassAudio["source"];
  durationSec: number | null;
  segments: SegmentView[];
}

/** O resultado de um áudio da turma, só para quem enviou. */
export function classAudioView(db: DB, a: Actor, audioId: string): ClassAudioView | null {
  const audio = db.classAudios.find((x) => x.id === audioId);
  if (!audio || audio.authorId !== a.userId) return null;
  return {
    id: audio.id,
    klassName: db.classes.find((k) => k.id === audio.klassId)?.name ?? "",
    at: audio.at,
    source: audio.source,
    durationSec: audio.durationSec ?? null,
    segments: audio.segments.map((s): SegmentView => {
      const record = s.recordId ? db.records.find((r) => r.id === s.recordId) : undefined;
      const item = db.restrictedCases.find((c) => c.id === s.caseId || (s.recordId && c.record?.id === s.recordId));
      const doubt = db.classAudioDoubts.find((d) => d.id === s.doubtId && d.status === "aberta");
      const studentId = record?.studentId ?? item?.studentId;
      return {
        id: s.id,
        text: item ? item.text : s.text,
        outcome: item ? "restrito" : s.outcome,
        ...(studentId ? { studentId, studentName: studentName(db, studentId) } : {}),
        alerts: record?.guardianAlert?.status === "aberto" ? alertLabels(record.guardianAlert.hits) : [],
        ...(doubt ? { doubt: doubtView(db, doubt) } : {}),
      };
    }),
  };
}

// ---------- fila da coordenação ----------

export const canApproveRecords = (a: Pick<Actor, "role">) => isManager(a);

const wroteIt = (r: Record_, a: Actor) => (r.authorId ? r.authorId === a.userId : r.teacherId === a.userId);

export interface PendingRecordView {
  id: string;
  studentId: string;
  studentName: string;
  klassName: string;
  date: string;
  text: string;
  authorName: string;
  fromClassAudio: boolean;
  alerts: GuardianHit[];
  /** texto sugerido para aprovar: o fato, sem a parte apontada */
  suggestion: string;
  /** por que esta pessoa não pode aprovar; null = pode */
  blocked: string | null;
  trail: RecordStep[];
}

/**
 * Registros aguardando aprovação, por turma e pelo nome da criança (nunca por gravidade).
 * Registro restrito não entra: ele nem está em `records`. Banco real: `fila_registros()`.
 */
export function pendingRecords(db: DB, a: Actor): PendingRecordView[] {
  if (!isManager(a)) return [];
  const klassName = (id: string) => db.classes.find((k) => k.id === id)?.name ?? "";
  return db.records
    .filter((r) => r.status === "pendente")
    .map((r): PendingRecordView => {
      const alerts = r.guardianAlert?.status === "aberto" ? r.guardianAlert.hits : [];
      return {
        id: r.id,
        studentId: r.studentId,
        studentName: studentName(db, r.studentId),
        klassName: klassName(r.klassId),
        date: r.date,
        text: r.text,
        authorName: r.authorName ?? "Professora da turma",
        fromClassAudio: !!r.classAudioId,
        alerts,
        suggestion: alerts.length ? suggestFactOnly(r.text) : r.text,
        blocked: wroteIt(r, a) ? CLASS_AUDIO_MSG.ownRecord : null,
        trail: trailOf(r),
      };
    })
    .sort((x, y) => x.klassName.localeCompare(y.klassName, "pt-BR") || x.studentName.localeCompare(y.studentName, "pt-BR") || x.id.localeCompare(y.id));
}

/**
 * Aprovar um registro pendente. Quem escreveu nunca aprova o próprio; com alerta do Guardião, só
 * aprova depois de escrever o que foi decidido. Banco real: `aprovar_registro(registro, texto, decisao)`.
 */
export function approveRecord(db: DB, a: Actor, recordId: string, input: { text?: string | undefined; decision?: string | undefined }, at: Date): Record_ {
  if (!isManager(a)) fail(CLASS_AUDIO_MSG.onlyManagers);
  const r = db.records.find((x) => x.id === recordId);
  if (!r) fail(CLASS_AUDIO_MSG.recordNotFound);
  if (r.status !== "pendente") fail(CLASS_AUDIO_MSG.notPending);
  if (wroteIt(r, a)) fail(CLASS_AUDIO_MSG.ownRecord);
  const by = reportAuthorName(db, a);
  const when = stepStamp(at);
  const decision = input.decision?.trim() ?? "";
  const open = r.guardianAlert?.status === "aberto" ? r.guardianAlert : undefined;
  if (open && decision.length < DECISION_MIN) fail(CLASS_AUDIO_MSG.decisionRequired);
  const text = (input.text ?? r.text).trim();
  if (text.length < DECISION_MIN) fail(CLASS_AUDIO_MSG.shortText);
  if (guardianCheck(text).some((h) => h.type === "diagnostico")) fail(CLASS_AUDIO_MSG.labelInText);
  if (text !== r.text) {
    r.originalText = r.originalText ?? r.text;
    r.text = text;
  }
  if (open) {
    open.status = "resolvido";
    open.resolution = { note: decision, by, at: when };
    addStep(r, { step: "alerta_resolvido", by, at: when, note: decision });
  }
  r.status = "confirmado";
  addStep(r, { step: "aprovado", by, at: when, ...(r.originalText ? { note: "Texto ajustado: ficou o fato, saiu o rótulo." } : {}) });
  log(db, by, a.role, at, `Aprovou um registro de ${studentName(db, r.studentId)}${open ? " com decisão escrita sobre o alerta" : ""}`);
  return r;
}

// ---------- alerta marcado pela equipe e recolhimento automático ----------

export const canFlagRecords = (a: Pick<Actor, "role">) => isManager(a);

/**
 * "Marcar alerta neste registro" (direção e coordenação). Se o registro estava liberado, o texto sai
 * do portal da família na mesma hora, sem mostrar o motivo a ela. Suspeita de violência tira o
 * registro da ficha e o entrega só à direção. Banco real: `marcar_alerta(registro, tipo, nota)` +
 * gatilho que recolhe a liberação.
 */
export function flagRecord(db: DB, a: Actor, recordId: string, input: { type: GuardianRuleType; note: string }, at: Date): { restricted: boolean; withdrawn: boolean } {
  if (!canFlagRecords(a)) fail(CLASS_AUDIO_MSG.onlyManagers);
  const r = db.records.find((x) => x.id === recordId);
  if (!r) fail(CLASS_AUDIO_MSG.recordNotFound);
  const note = input.note.trim();
  if (note.length < DECISION_MIN) fail(CLASS_AUDIO_MSG.flagNote);
  if (r.guardianAlert?.status === "aberto") fail(CLASS_AUDIO_MSG.alreadyOpen);
  const by = reportAuthorName(db, a);
  const when = stepStamp(at);
  addStep(r, { step: "alerta", by, at: when, note: `${GUARDIAN_RULE_LABEL[input.type]}: ${note}` });
  const withdrawn = !!r.familyRelease;
  if (r.familyRelease) {
    r.familyWithdrawal = { at: when, reason: "alerta novo", release: r.familyRelease };
    delete r.familyRelease;
    addStep(r, { step: "recolhido", by: "Kuida", at: when, note: "Saiu do portal da família por alerta novo." });
  }
  if (input.type === "violencia") {
    addStep(r, { step: "restrito", by: "Guardião", at: when, note: "Suspeita de violência: só a direção e quem relatou enxergam." });
    const authorId = r.authorId ?? r.teacherId;
    const item = newCase(db, a, at, {
      origin: "alerta_marcado",
      text: r.text,
      klassId: r.klassId,
      studentId: r.studentId,
      candidateIds: [r.studentId],
      viewerIds: [...new Set([authorId, a.userId])],
      trail: r.trail ?? [],
      record: r,
    });
    item.notes.push({ text: `Alerta marcado: ${note}`, by, at: when });
    db.records = db.records.filter((x) => x.id !== r.id);
    log(db, by, a.role, at, "Marcou um registro como restrito e avisou a direção");
    return { restricted: true, withdrawn };
  }
  r.guardianAlert = { hits: [{ type: input.type, excerpt: note }], status: "aberto", raisedBy: by, raisedAt: when };
  log(db, by, a.role, at, `Marcou alerta em um registro de ${studentName(db, r.studentId)}${withdrawn ? " (recolhido da família)" : ""}`);
  return { restricted: false, withdrawn };
}

/** Resolver por escrito o alerta de um registro já aprovado. Só depois disso ele pode ser liberado de novo. */
export function resolveRecordAlert(db: DB, a: Actor, recordId: string, note: string, at: Date): Record_ {
  if (!isManager(a)) fail(CLASS_AUDIO_MSG.onlyManagers);
  const r = db.records.find((x) => x.id === recordId);
  if (!r) fail(CLASS_AUDIO_MSG.recordNotFound);
  if (r.guardianAlert?.status !== "aberto") fail(CLASS_AUDIO_MSG.noOpenAlert);
  if (r.status === "pendente") fail(CLASS_AUDIO_MSG.decisionRequired);
  if (wroteIt(r, a)) fail(CLASS_AUDIO_MSG.ownRecord);
  const text = note.trim();
  if (text.length < DECISION_MIN) fail(CLASS_AUDIO_MSG.resolveNote);
  const by = reportAuthorName(db, a);
  const when = stepStamp(at);
  r.guardianAlert.status = "resolvido";
  r.guardianAlert.resolution = { note: text, by, at: when };
  addStep(r, { step: "alerta_resolvido", by, at: when, note: text });
  log(db, by, a.role, at, `Resolveu por escrito o alerta de um registro de ${studentName(db, r.studentId)}`);
  return r;
}

// ---------- casos restritos (direção) ----------

export const canLeadRestricted = (a: Pick<Actor, "role">) => a.role === "direcao";

export interface RestrictedCaseView {
  id: string;
  status: RestrictedCase["status"];
  at: string;
  text: string;
  reporterName: string;
  reporterRole: Role;
  klassName: string;
  studentId: string | null;
  studentName: string | null;
  /** nomes possíveis enquanto a criança não foi confirmada */
  possibleNames: string[];
  waitingAnswer: boolean;
  notes: RestrictedCase["notes"];
  trail: RecordStep[];
}

function caseView(db: DB, c: RestrictedCase): RestrictedCaseView {
  const doubt = db.classAudioDoubts.find((d) => d.id === c.doubtId);
  return {
    id: c.id,
    status: c.status,
    at: c.at,
    text: c.text,
    reporterName: c.reporterName,
    reporterRole: c.reporterRole,
    klassName: db.classes.find((k) => k.id === c.klassId)?.name ?? "",
    studentId: c.studentId ?? null,
    studentName: c.studentId ? studentName(db, c.studentId) : null,
    possibleNames: c.studentId ? [] : byName(db.students.filter((s) => c.candidateIds.includes(s.id))).map((s) => s.name),
    waitingAnswer: !c.studentId && doubt?.status === "aberta",
    notes: c.notes,
    trail: c.trail,
  };
}

/** Tela da direção: os casos, do mais novo para o mais antigo. Banco real: `casos_restritos_direcao()`. */
export function restrictedCases(db: DB, a: Actor): RestrictedCaseView[] {
  if (!canLeadRestricted(a)) return [];
  return db.restrictedCases.map((c) => caseView(db, c));
}

/** Aviso para a direção: quantos casos estão abertos. Zero para qualquer outro perfil. */
export const openRestrictedCount = (db: DB, a: Pick<Actor, "role">) => (canLeadRestricted(a) ? db.restrictedCases.filter((c) => c.status === "aberto").length : 0);

/** Abrir o relato original fica no histórico de acessos. */
export function logCaseRead(db: DB, a: Actor, caseId: string, at: Date) {
  if (!canLeadRestricted(a)) fail(CLASS_AUDIO_MSG.onlyDirection);
  const c = db.restrictedCases.find((x) => x.id === caseId);
  if (!c) fail(CLASS_AUDIO_MSG.caseNotFound);
  log(db, reportAuthorName(db, a), a.role, at, `Abriu o relato original de um caso restrito (${c.studentId ? studentName(db, c.studentId) : "criança ainda não confirmada"})`);
}

export function addCaseNote(db: DB, a: Actor, caseId: string, note: string, at: Date) {
  if (!canLeadRestricted(a)) fail(CLASS_AUDIO_MSG.onlyDirection);
  const c = db.restrictedCases.find((x) => x.id === caseId);
  if (!c) fail(CLASS_AUDIO_MSG.caseNotFound);
  const text = note.trim();
  if (text.length < DECISION_MIN) fail(CLASS_AUDIO_MSG.caseNote);
  const by = reportAuthorName(db, a);
  const when = stepStamp(at);
  c.notes.push({ text, by, at: when });
  c.trail.push({ step: "providencia", by, at: when });
  log(db, by, a.role, at, "Anotou providência em um caso restrito");
}

export function closeCase(db: DB, a: Actor, caseId: string, at: Date) {
  if (!canLeadRestricted(a)) fail(CLASS_AUDIO_MSG.onlyDirection);
  const c = db.restrictedCases.find((x) => x.id === caseId);
  if (!c) fail(CLASS_AUDIO_MSG.caseNotFound);
  const by = reportAuthorName(db, a);
  if (!c.trail.some((t) => t.step === "providencia")) fail(CLASS_AUDIO_MSG.caseCloseNeedsNote);
  c.status = "encerrado";
  c.trail.push({ step: "encerrado", by, at: stepStamp(at) });
  log(db, by, a.role, at, "Encerrou um caso restrito");
}

export interface RestrictedNotice {
  id: string;
  at: string;
  /** só quem relatou lê o próprio relato aqui; a direção abre o caso na tela dela */
  text: string | null;
  forDirection: boolean;
}

/** Na ficha: a direção vê que há caso restrito; quem relatou vê só o próprio relato. Os outros perfis, nada. */
export function restrictedNotices(db: DB, a: Actor, studentId: string): RestrictedNotice[] {
  return db.restrictedCases
    .filter((c) => c.studentId === studentId && (canLeadRestricted(a) || c.viewerIds.includes(a.userId)))
    .map((c) => ({ id: c.id, at: c.at, text: canLeadRestricted(a) ? null : c.reporterId === a.userId ? c.text : null, forDirection: canLeadRestricted(a) }));
}

/** Dados salvos antes desta função existir ganham as listas vazias e a criança de mesmo nome. */
export function withClassAudioDefaults(db: DB): DB {
  db.classAudios = db.classAudios ?? [];
  db.classAudioDoubts = db.classAudioDoubts ?? [];
  db.restrictedCases = db.restrictedCases ?? [];
  ensureNamesake(db);
  return db;
}
