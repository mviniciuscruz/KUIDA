import { useSyncExternalStore } from "react";
import { buildSeed } from "./seed";
import {
  MONTHS,
  type Alert_,
  type DB,
  type FamilySummary,
  type Record_,
  type Role,
  type Situation,
  type Student,
  type TrackId,
} from "./types";

const STORAGE_KEY = "trilha-demo-v2";
const ROLE_KEY = "trilha-role-v1";

interface AppState {
  db: DB;
  role: Role;
  /** professora logada na simulação */
  currentTeacherId: string;
}

function load(): AppState {
  const fresh: AppState = { db: buildSeed(), role: "coordenacao", currentTeacherId: "prof-2" };
  if (typeof window === "undefined") return fresh;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const role = window.localStorage.getItem(ROLE_KEY) as Role | null;
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db?.students?.length) return { db, role: role ?? "coordenacao", currentTeacherId: "prof-2" };
    }
  } catch {
    /* ignora e recomeça com dados fictícios */
  }
  return { ...fresh, role: (typeof window !== "undefined" && (window.localStorage.getItem(ROLE_KEY) as Role)) || "coordenacao" };
}

let state: AppState = load();
/** Estado igual ao do servidor, usado na hidratação para evitar divergência. */
const serverState: AppState = { db: buildSeed(), role: "coordenacao", currentTeacherId: "prof-2" };
let hydrated = typeof window !== "undefined";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
    window.localStorage.setItem(ROLE_KEY, state.role);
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

export function setRole(role: Role) {
  state = { ...state, role };
  persist();
  emit();
}

export function resetDemo() {
  state = { ...state, db: buildSeed() };
  persist();
  emit();
}

// ---------- ações ----------

export function saveRecords(items: Omit<Record_, "id" | "status">[]) {
  setDb((db) => {
    let n = db.records.length + 1;
    items.forEach((i) => db.records.push({ ...i, id: `reg-n${n++}`, status: "confirmado" }));
  });
}

export function decideSummary(ids: string[], status: FamilySummary["status"], by: string, text?: string) {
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
  setDb((db) => {
    const s = db.summaries.find((x) => x.id === id);
    if (s) s.text = text;
  });
}

export function closeAlert(id: string, note: string, by: string) {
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
  setDb((db) => {
    db.school = { ...db.school, ...patch };
  });
}

export function importStudentsCsv(csv: string): { added: number; errors: string[] } {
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
      });
      added++;
    });
  });
  return { added, errors };
}

// ---------- permissões ----------

export function visibleClasses(s: AppState) {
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

/** Dados de apoio/inclusão só para quem atende o aluno. */
export function canSeeSupport(s: AppState, student: Student) {
  if (!student.support) return false;
  if (s.role === "professora") {
    const k = s.db.classes.find((c) => c.id === student.klassId);
    return !!k && (k.teacherId === s.currentTeacherId || k.assistantTeacherId === s.currentTeacherId);
  }
  return true;
}

export function canSeeRetention(s: AppState) {
  return s.role === "direcao" || s.role === "coordenacao";
}

export function currentUserName(s: AppState) {
  if (s.role === "direcao") return s.db.teachers.find((t) => t.role === "direcao")!.name;
  if (s.role === "coordenacao") return s.db.teachers.find((t) => t.role === "coordenacao")!.name;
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

export function studentSituation(s: AppState, studentId: string, track: TrackId, month: string): Situation | null {
  const items = s.db.monthTracks.filter(
    (m) => m.studentId === studentId && m.track === track && m.month === month,
  );
  if (!items.length) return null;
  if (items.some((i) => i.situation === "atencao")) return "atencao";
  if (items.some((i) => i.situation === "avancou")) return "avancou";
  return "estavel";
}

export function overview(s: AppState, month = "2026-10") {
  const students = visibleStudents(s);
  const ids = new Set(students.map((x) => x.id));
  const followed = students.filter((st) =>
    s.db.records.some((r) => r.studentId === st.id && r.date.startsWith(month)),
  ).length;
  const openAlerts = s.db.alerts.filter((a) => a.status === "aberto" && ids.has(a.studentId));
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

const TRACK_HINTS: { track: TrackId; words: string[] }[] = [
  { track: "emocional", words: ["chorou", "choro", "saudade", "colo", "triste", "medo", "ansios"] },
  { track: "social", words: ["colega", "empurr", "brincou", "dividiu", "grupo", "amigo", "parque"] },
  { track: "comportamental", words: ["combinado", "guardou", "levantou", "fila", "esperou", "rotina", "interromp"] },
  { track: "casa", words: ["família", "familia", "mãe", "pai", "em casa", "avó", "jantar", "dormi"] },
  { track: "aprendizagem", words: ["escreveu", "leu", "contou até", "recortou", "conta", "letra", "número", "atividade"] },
];

export function suggestTrack(text: string): TrackId {
  const lower = text.toLowerCase();
  for (const h of TRACK_HINTS) {
    if (h.words.some((w) => lower.includes(w))) return h.track;
  }
  return "aprendizagem";
}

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
