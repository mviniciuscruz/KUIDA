// Regras do "Novo relato" (escrito ou em áudio), como funções puras sobre o DB.
// Banco real: INSERT em `registros` (autor_id, autor_perfil, audio_duracao_seg) feito pela
// função `novo_relato(aluno, texto, trilha)`; o arquivo de áudio nunca é guardado.
import { diagnosisGuard, checkInclusionRecord, openHealthCrisisAlert } from "./inclusao";
import type { Actor } from "./meetings";
import { MAX_AUDIO_SECONDS } from "./rounds";
import type { DB, Record_, RecordAudio, Role, TrackId } from "./types";

const TRACK_HINTS: { track: TrackId; words: string[] }[] = [
  { track: "emocional", words: ["chorou", "choro", "saudade", "colo", "triste", "medo", "ansios"] },
  { track: "social", words: ["colega", "empurr", "brincou", "dividiu", "grupo", "amigo", "parque"] },
  { track: "comportamental", words: ["combinado", "guardou", "levantou", "fila", "esperou", "rotina", "interromp"] },
  { track: "casa", words: ["família", "familia", "mãe", "pai", "em casa", "avó", "jantar", "dormi"] },
  { track: "aprendizagem", words: ["escreveu", "leu", "contou até", "recortou", "conta", "letra", "número", "atividade"] },
];

/** Trilha sugerida para um texto (sempre corrigível por uma pessoa). */
export function suggestTrack(text: string): TrackId {
  const lower = text.toLowerCase();
  for (const h of TRACK_HINTS) {
    if (h.words.some((w) => lower.includes(w))) return h.track;
  }
  return "aprendizagem";
}

export const REPORT_MIN_TEXT = 5;

export const REPORT_MSG = {
  notAllowed: "Este perfil não registra relatos. Só a equipe da escola escreve na ficha do aluno.",
  otherClass: "Você só registra relatos dos alunos das suas turmas.",
  studentNotFound: "Aluno não encontrado nesta turma.",
  emptyText: "Escreva ou revise a transcrição antes de salvar.",
} as const;

const fail = (msg: string): never => {
  throw new Error(msg);
};

/** Quem pode usar o "Novo relato": os perfis da escola. A família nunca. */
export const canWriteReport = (role: Role) => role !== "responsavel" && role !== "aluno";

/** Por que esta pessoa não pode registrar um relato nesta turma; null = pode. */
export function reportBlockReason(db: Pick<DB, "classes">, a: Actor, klassId: string): string | null {
  if (!canWriteReport(a.role)) return REPORT_MSG.notAllowed;
  const klass = db.classes.find((k) => k.id === klassId);
  if (!klass) return REPORT_MSG.studentNotFound;
  if (a.role === "professora" && klass.teacherId !== a.userId && klass.assistantTeacherId !== a.userId) return REPORT_MSG.otherClass;
  return null;
}

export function reportAuthorName(db: Pick<DB, "people" | "teachers" | "psychologist">, a: Actor) {
  return (
    db.people.find((p) => p.id === a.userId)?.name ??
    db.teachers.find((t) => t.id === a.userId)?.name ??
    (db.psychologist.id === a.userId ? db.psychologist.name : "Equipe da escola")
  );
}

export type ReportInput = Pick<Record_, "studentId" | "klassId" | "date" | "text" | "track" | "isSupportData"> &
  Partial<Pick<Record_, "teacherId" | "inclusionGoalId" | "discipline">> & {
    /** relato gravado: só a duração chega aqui; o áudio fica na memória do navegador */
    audio?: { durationSec: number };
  };

/**
 * Salva os relatos de quem está logado, com autor e perfil em uso.
 * O relato entra como registro da escola: só chega à família depois que a coordenação ou a
 * direção libera a "versão para a família" (portal.ts) — igual para texto e áudio.
 */
export function writeReports(db: DB, a: Actor, items: ReportInput[], at: Date): { records: Record_[]; crisisStudentIds: string[] } {
  items.forEach((i) => {
    const reason = reportBlockReason(db, a, i.klassId);
    if (reason) fail(reason);
    if (!db.students.some((s) => s.id === i.studentId && s.klassId === i.klassId)) fail(REPORT_MSG.studentNotFound);
    if (i.text.trim().length < REPORT_MIN_TEXT) fail(REPORT_MSG.emptyText);
    const blocked = diagnosisGuard(i.text);
    if (blocked) fail(blocked);
    if (i.track === "inclusao" || i.inclusionGoalId) checkInclusionRecord(db, a, i.studentId, i.inclusionGoalId);
  });
  const authorName = reportAuthorName(db, a);
  const records: Record_[] = [];
  const crisisStudentIds: string[] = [];
  let n = db.records.length + 1;
  items.forEach((i) => {
    const klass = db.classes.find((k) => k.id === i.klassId);
    const inclusion = i.track === "inclusao" || !!i.inclusionGoalId;
    // só metadados do áudio: nada de arquivo, blob ou endereço
    const audio: RecordAudio | undefined = i.audio
      ? { kind: "audio", durationSec: Math.min(MAX_AUDIO_SECONDS, Math.max(1, Math.round(i.audio.durationSec))), at: at.toISOString() }
      : undefined;
    const record: Record_ = {
      id: `reg-n${n++}`,
      studentId: i.studentId,
      klassId: i.klassId,
      teacherId: i.teacherId ?? klass?.teacherId ?? a.userId,
      date: i.date,
      text: i.text.trim(),
      track: i.track,
      ...(i.inclusionGoalId ? { inclusionGoalId: i.inclusionGoalId } : {}),
      ...(i.discipline ? { discipline: i.discipline } : {}),
      // registro do plano de inclusão é dado de apoio: nunca vai para a família
      isSupportData: inclusion ? true : i.isSupportData,
      status: "confirmado",
      authorId: a.userId,
      authorName,
      authorRole: a.role,
      ...(audio ? { audio } : {}),
    };
    db.records.push(record);
    records.push(record);
    if (openHealthCrisisAlert(db, i.studentId, i.text, at)) crisisStudentIds.push(i.studentId);
  });
  return { records, crisisStudentIds };
}

const first = (name: string) => name.split(" ")[0] ?? name;

/**
 * Transcrição simulada da demonstração (não há reconhecimento de fala).
 * Banco real: o n8n transcreve o áudio e devolve o texto para a pessoa revisar.
 */
export function simulateTranscription(db: Pick<DB, "students">, where: { klassId: string; studentId?: string }): string {
  if (where.studentId) {
    const st = db.students.find((s) => s.id === where.studentId);
    return `Hoje ${first(st?.name ?? "a criança")} participou da roda de conversa, esperou a vez de falar e contou uma história com começo, meio e fim.`;
  }
  const names = db.students
    .filter((s) => s.klassId === where.klassId)
    .sort((x, y) => x.name.localeCompare(y.name, "pt-BR"))
    .slice(0, 2)
    .map((s) => first(s.name));
  if (!names.length) return "";
  const [a, b] = names;
  return `Hoje ${a} recortou sem ajuda pela primeira vez, seguindo a linha do desenho.${b && b !== a ? ` No parque, ${b} esperou a vez no escorregador e convidou outras crianças para brincar.` : ""}`;
}
