// Diário do integral — regras puras, sem UI e sem estado global.
// A direção ou a coordenação liga o diário na ficha do aluno e escolhe os itens; a professora
// e a auxiliar da turma lançam com um toque. "Passou mal" exige observação e avisa a coordenação.
// A família vê o dia do próprio filho pelo portal (portal.ts → familyPanel), só com o diário ligado.
// Banco real: tabelas `diario_config` e `diario_itens`; a família lê pela função `familia_painel`.
import { DEMO_TODAY } from "./depoimentos";
import type { Actor } from "./meetings";
import { reportAuthorName } from "./relatos";
import type { DB, DiaryAmount, DiaryEntry, DiaryItem, DiaryMeal, DiarySetting, Student } from "./types";

export const DIARY_ITEMS: { id: DiaryItem; label: string; emoji: string; quick: boolean }[] = [
  { id: "sono", label: "Sono", emoji: "😴", quick: false },
  { id: "refeicao", label: "Refeição", emoji: "🍽️", quick: false },
  { id: "agua", label: "Água", emoji: "🥤", quick: true },
  { id: "xixi", label: "Xixi", emoji: "💧", quick: true },
  { id: "coco", label: "Cocô", emoji: "💩", quick: true },
  { id: "fralda", label: "Troca de fralda", emoji: "🧷", quick: true },
  { id: "banho", label: "Banho", emoji: "🛁", quick: true },
  { id: "escovacao", label: "Escovação", emoji: "🪥", quick: true },
  { id: "passou_mal", label: "Passou mal", emoji: "🤒", quick: false },
];

export const DIARY_ITEM_IDS = DIARY_ITEMS.map((i) => i.id);
const ITEM = new Map(DIARY_ITEMS.map((i) => [i.id, i]));
export const diaryItemDef = (id: DiaryItem) => ITEM.get(id)!;

export const DIARY_MEALS: DiaryMeal[] = ["cafe", "almoco", "lanche", "jantar", "fruta"];
export const DIARY_MEAL_LABEL: Record<DiaryMeal, string> = { cafe: "Café", almoco: "Almoço", lanche: "Lanche", jantar: "Jantar", fruta: "Fruta" };
export const DIARY_AMOUNTS: DiaryAmount[] = ["tudo", "bem", "pouco", "recusou"];
export const DIARY_AMOUNT_LABEL: Record<DiaryAmount, string> = { tudo: "Comeu tudo", bem: "Comeu bem", pouco: "Comeu pouco", recusou: "Recusou" };

export const SICK_NOTICE = "A coordenação será avisada. Em emergência, ligue 192.";
export const SICK_ALERT_RULE = "passou_mal" as const;
export const SICK_NOTE_MIN = 5;
export const SICK_NOTE_MAX = 300;

export const DIARY_MSG = {
  notAllowed: "O diário do integral é lançado pela professora ou auxiliar da turma.",
  onlyManagers: "Só a direção e a coordenação ligam o diário do integral.",
  studentNotFound: "Aluno não encontrado.",
  off: "O diário do integral está desligado para esta criança.",
  itemOff: "Este item não está ligado para esta criança.",
  noItems: "Escolha pelo menos um item para ligar o diário.",
  sleepTimes: "Informe a hora em que dormiu e a hora em que acordou.",
  sleepOrder: "A hora de acordar precisa ser depois da hora de dormir.",
  meal: "Escolha qual refeição e quanto comeu.",
  sickNote: "Escreva o que aconteceu. A observação é obrigatória quando a criança passa mal.",
  entryNotFound: "Item não encontrado.",
  undoSameDay: "Só dá para desfazer o que foi lançado hoje.",
} as const;

const fail = (msg: string): never => {
  throw new Error(msg);
};

type DiaryDb = Pick<DB, "students" | "classes" | "diarySettings" | "diaryEntries" | "alerts" | "people" | "teachers" | "psychologist">;

const p2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const hm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const isTime = (t: string | undefined): t is string => !!t && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const first = (name: string) => name.split(" ")[0] ?? name;

/** "1 h 20 min" */
export const formatMinutes = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`);

// ---------- quem pode ----------

export const canConfigureDiary = (a: Pick<Actor, "role">) => a.role === "direcao" || a.role === "coordenacao";

/** Professora ou auxiliar da turma, coordenação e direção. */
export function canUseDiaryOf(db: Pick<DB, "classes">, a: Actor, student: Pick<Student, "klassId">): boolean {
  if (a.role === "direcao" || a.role === "coordenacao") return true;
  if (a.role !== "professora") return false;
  const k = db.classes.find((c) => c.id === student.klassId);
  return !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

// ---------- configuração (ficha do aluno) ----------

export function diarySettingOf(db: Pick<DB, "diarySettings">, studentId: string): DiarySetting {
  return db.diarySettings.find((s) => s.studentId === studentId) ?? { studentId, enabled: false, items: [] };
}

export const isDiaryOn = (db: Pick<DB, "diarySettings">, studentId: string) => {
  const s = diarySettingOf(db, studentId);
  return s.enabled && s.items.length > 0;
};

/** Banco real: função `diario_configurar(aluno, ligado, itens)` — só direção e coordenação. */
export function setDiarySetting(db: DiaryDb, a: Actor, studentId: string, input: { enabled: boolean; items: DiaryItem[] }, at: Date): DiarySetting {
  if (!canConfigureDiary(a)) fail(DIARY_MSG.onlyManagers);
  if (!db.students.some((s) => s.id === studentId)) fail(DIARY_MSG.studentNotFound);
  const items = DIARY_ITEM_IDS.filter((i) => input.items.includes(i));
  if (input.enabled && items.length === 0) fail(DIARY_MSG.noItems);
  const next: DiarySetting = { studentId, enabled: input.enabled, items, updatedBy: reportAuthorName(db, a), updatedAt: `${ymd(at)}T${hm(at)}` };
  const i = db.diarySettings.findIndex((s) => s.studentId === studentId);
  if (i === -1) db.diarySettings.push(next);
  else db.diarySettings[i] = next;
  return next;
}

// ---------- o dia ----------

export interface DiaryTimelineRow {
  id: string;
  time: string;
  item: DiaryItem;
  emoji: string;
  label: string;
  /** "Dormiu das 12:10 às 13:40 (1 h 30 min)", "Almoço: comeu bem"… */
  detail: string;
  authorName: string;
}

export interface DiaryDayView {
  date: string;
  counts: Record<DiaryItem, number>;
  sleepMinutes: number;
  meals: { time: string; which: string; amount: string }[];
  timeline: DiaryTimelineRow[];
}

function detailOf(e: DiaryEntry): string {
  if (e.item === "sono" && e.sleep) return `Dormiu das ${e.sleep.from} às ${e.sleep.to} (${formatMinutes(e.sleep.minutes)})`;
  if (e.item === "refeicao" && e.meal) return `${DIARY_MEAL_LABEL[e.meal.which]}: ${DIARY_AMOUNT_LABEL[e.meal.amount].toLowerCase()}`;
  if (e.item === "passou_mal") return e.note ?? "";
  return "";
}

const emptyCounts = () => Object.fromEntries(DIARY_ITEM_IDS.map((i) => [i, 0])) as Record<DiaryItem, number>;

/** O dia de UMA criança, sem conferir quem pede: quem chama confere (escola ou portal). */
export function buildDiaryDay(db: Pick<DB, "diaryEntries">, studentId: string, date: string): DiaryDayView {
  const entries = db.diaryEntries.filter((e) => e.studentId === studentId && e.date === date).sort((x, y) => x.time.localeCompare(y.time));
  const counts = emptyCounts();
  entries.forEach((e) => {
    counts[e.item]++;
  });
  return {
    date,
    counts,
    sleepMinutes: entries.reduce((n, e) => n + (e.sleep?.minutes ?? 0), 0),
    meals: entries.flatMap((e) => (e.meal ? [{ time: e.time, which: DIARY_MEAL_LABEL[e.meal.which], amount: DIARY_AMOUNT_LABEL[e.meal.amount] }] : [])),
    timeline: entries.map((e) => ({ id: e.id, time: e.time, item: e.item, emoji: diaryItemDef(e.item).emoji, label: diaryItemDef(e.item).label, detail: detailOf(e), authorName: e.authorName })),
  };
}

export interface DiaryStudentRow {
  studentId: string;
  name: string;
  klassId: string;
  klassName: string;
  items: DiaryItem[];
  day: DiaryDayView;
}

/** Alunos com o diário ligado que a pessoa atende, por turma e nome. */
export function diaryBoard(db: DiaryDb, a: Actor, date: string, klassId?: string): DiaryStudentRow[] {
  const order = new Map(db.classes.map((k, i) => [k.id, i]));
  return db.students
    .filter((s) => (!klassId || s.klassId === klassId) && isDiaryOn(db, s.id) && canUseDiaryOf(db, a, s))
    .sort((x, y) => (order.get(x.klassId) ?? 0) - (order.get(y.klassId) ?? 0) || x.name.localeCompare(y.name, "pt-BR"))
    .map((s) => ({
      studentId: s.id,
      name: s.name,
      klassId: s.klassId,
      klassName: db.classes.find((k) => k.id === s.klassId)?.name ?? "",
      items: diarySettingOf(db, s.id).items,
      day: buildDiaryDay(db, s.id, date),
    }));
}

export interface DiaryInput {
  item: DiaryItem;
  sleep?: { from?: string; to?: string };
  meal?: { which?: DiaryMeal; amount?: DiaryAmount };
  note?: string;
}

/** Por que este lançamento não pode ser salvo (null = pode). */
export function diaryBlockReason(input: DiaryInput): string | null {
  if (input.item === "sono") {
    if (!isTime(input.sleep?.from) || !isTime(input.sleep?.to)) return DIARY_MSG.sleepTimes;
    if (minutesOf(input.sleep.to) <= minutesOf(input.sleep.from)) return DIARY_MSG.sleepOrder;
  }
  if (input.item === "refeicao" && (!input.meal?.which || !input.meal.amount || !DIARY_MEALS.includes(input.meal.which) || !DIARY_AMOUNTS.includes(input.meal.amount))) return DIARY_MSG.meal;
  if (input.item === "passou_mal" && (input.note ?? "").trim().length < SICK_NOTE_MIN) return DIARY_MSG.sickNote;
  return null;
}

/**
 * Lança um item do dia. "Passou mal" abre um alerta de saúde para a coordenação.
 * Banco real: função `diario_lancar(aluno, item, …)`; o alerta nasce num gatilho da tabela.
 */
export function addDiaryEntry(db: DiaryDb, a: Actor, studentId: string, input: DiaryInput, at: Date): DiaryEntry {
  const student = db.students.find((s) => s.id === studentId);
  if (!student) return fail(DIARY_MSG.studentNotFound);
  if (!canUseDiaryOf(db, a, student)) fail(DIARY_MSG.notAllowed);
  const setting = diarySettingOf(db, studentId);
  if (!setting.enabled) fail(DIARY_MSG.off);
  if (!setting.items.includes(input.item)) fail(DIARY_MSG.itemOff);
  const reason = diaryBlockReason(input);
  if (reason) fail(reason);

  const date = ymd(at);
  const entry: DiaryEntry = {
    id: `dia-${date}-${db.diaryEntries.length + 1}-${Math.abs(at.getTime() % 100000)}`,
    studentId,
    klassId: student.klassId,
    date,
    time: input.item === "sono" ? input.sleep!.from! : hm(at),
    item: input.item,
    authorId: a.userId,
    authorName: reportAuthorName(db, a),
  };
  if (input.item === "sono") entry.sleep = { from: input.sleep!.from!, to: input.sleep!.to!, minutes: minutesOf(input.sleep!.to!) - minutesOf(input.sleep!.from!) };
  if (input.item === "refeicao") entry.meal = { which: input.meal!.which!, amount: input.meal!.amount! };
  if (input.item === "passou_mal") {
    entry.note = (input.note ?? "").trim().slice(0, SICK_NOTE_MAX);
    db.alerts.unshift({
      id: `al-mal-${entry.id}`,
      studentId,
      rule: SICK_ALERT_RULE,
      reason: `${first(student.name)} passou mal no integral às ${entry.time}: ${entry.note}`,
      suggestedAction: "Falar com a família hoje e seguir o cartão de emergência, se houver. Em emergência, ligue 192.",
      createdAt: date,
      status: "aberto",
      onlyFor: "coordenacao",
      diaryEntryId: entry.id,
    });
  }
  db.diaryEntries.push(entry);
  return entry;
}

/** Desfaz um item lançado por engano, só no mesmo dia. O alerta de "passou mal" ainda aberto sai junto. */
export function undoDiaryEntry(db: DiaryDb, a: Actor, entryId: string, at: Date): void {
  const i = db.diaryEntries.findIndex((e) => e.id === entryId);
  const entry = db.diaryEntries[i];
  if (!entry) return fail(DIARY_MSG.entryNotFound);
  if (!canUseDiaryOf(db, a, entry)) fail(DIARY_MSG.notAllowed);
  if (entry.date !== ymd(at)) fail(DIARY_MSG.undoSameDay);
  db.diaryEntries.splice(i, 1);
  db.alerts = db.alerts.filter((x) => !(x.diaryEntryId === entryId && x.status === "aberto"));
}

// ---------- portal da família ----------

/**
 * "Como foi o dia": os últimos dias com lançamentos, do mais novo para o mais antigo.
 * null = diário desligado (a família não vê nada). Só é chamada por portal.ts, depois de
 * conferir que a criança é do responsável. O nome de quem lançou não vai para a família.
 */
export function familyDiaryDays(db: Pick<DB, "diarySettings" | "diaryEntries">, studentId: string, today: string, max = 5): DiaryDayView[] | null {
  if (!isDiaryOn(db, studentId)) return null;
  const allowed = new Set(diarySettingOf(db, studentId).items);
  const days = [...new Set(db.diaryEntries.filter((e) => e.studentId === studentId && e.date <= today).map((e) => e.date))].sort().reverse().slice(0, max);
  return days.map((date) => {
    const day = buildDiaryDay({ diaryEntries: db.diaryEntries.filter((e) => allowed.has(e.item)) }, studentId, date);
    return { ...day, timeline: day.timeline.map((t) => ({ ...t, authorName: "" })) };
  });
}

// ---------- dados de exemplo ----------

const SEED_KIDS: { klass: number; pos: number; items: DiaryItem[] }[] = [
  { klass: 0, pos: 0, items: ["sono", "refeicao", "agua", "xixi", "coco", "fralda", "passou_mal"] },
  { klass: 0, pos: 3, items: ["sono", "refeicao", "agua", "xixi", "coco", "escovacao", "passou_mal"] },
  { klass: 1, pos: 1, items: ["sono", "refeicao", "agua", "xixi", "banho", "escovacao", "passou_mal"] },
];

type SeedRow = [time: string, item: DiaryItem, extra?: Partial<Pick<DiaryEntry, "sleep" | "meal" | "note">>];
const sleep = (from: string, to: string) => ({ sleep: { from, to, minutes: minutesOf(to) - minutesOf(from) } });
const meal = (which: DiaryMeal, amount: DiaryAmount) => ({ meal: { which, amount } });

const SEED_DAY: SeedRow[][] = [
  [["08:10", "refeicao", meal("cafe", "bem")], ["09:20", "xixi"], ["10:00", "agua"], ["11:40", "refeicao", meal("almoco", "tudo")], ["12:15", "sono", sleep("12:15", "13:45")], ["14:00", "xixi"], ["15:10", "refeicao", meal("lanche", "bem")], ["15:30", "agua"], ["16:20", "coco"]],
  [["08:05", "refeicao", meal("cafe", "pouco")], ["09:40", "agua"], ["10:10", "xixi"], ["11:45", "refeicao", meal("almoco", "bem")], ["12:20", "sono", sleep("12:20", "13:30")], ["14:10", "xixi"], ["15:00", "refeicao", meal("fruta", "tudo")], ["16:00", "agua"]],
  [["08:15", "refeicao", meal("cafe", "tudo")], ["09:30", "xixi"], ["11:50", "refeicao", meal("almoco", "pouco")], ["12:30", "sono", sleep("12:30", "14:00")], ["14:20", "agua"], ["15:15", "refeicao", meal("lanche", "recusou")], ["16:10", "xixi"]],
];

/** 3 alunos com o diário ligado e a semana preenchida, com um "passou mal" (já visto pela coordenação). */
export function seedDiary(db: DB, today: string = DEMO_TODAY): void {
  db.diarySettings = [];
  db.diaryEntries = [];
  const [y, m, d] = today.split("-").map(Number);
  const dayBack = (n: number) => ymd(new Date(y ?? 2026, (m ?? 1) - 1, (d ?? 1) - n));
  // a demonstração "hoje" é sábado: os dias letivos são de segunda a sexta da semana
  const days = [1, 2, 3, 4, 5].map(dayBack).reverse();
  let n = 0;
  SEED_KIDS.forEach((kid, k) => {
    const klass = db.classes[kid.klass];
    const mates = klass ? db.students.filter((s) => s.klassId === klass.id) : [];
    const student = mates.length ? mates[kid.pos % mates.length] : undefined;
    if (!klass || !student) return;
    const author = db.teachers.find((t) => t.id === klass.teacherId);
    db.diarySettings.push({ studentId: student.id, enabled: true, items: DIARY_ITEM_IDS.filter((i) => kid.items.includes(i)), updatedBy: db.teachers.find((t) => t.role === "coordenacao")?.name ?? "Coordenação", updatedAt: `${dayBack(12)}T09:00` });
    const push = (date: string, [time, item, extra]: SeedRow) => {
      if (!kid.items.includes(item)) return;
      db.diaryEntries.push({ id: `dia-seed-${++n}`, studentId: student.id, klassId: klass.id, date, time, item, authorId: author?.id ?? klass.teacherId, authorName: author?.name ?? "Professora", ...extra });
    };
    days.forEach((date, i) => (SEED_DAY[(i + k) % SEED_DAY.length] ?? []).forEach((row) => push(date, row)));
    if (kid.items.includes("banho")) days.forEach((date) => push(date, ["16:30", "banho"]));
    if (kid.items.includes("escovacao")) days.forEach((date) => push(date, ["12:05", "escovacao"]));
    if (kid.items.includes("fralda")) days.forEach((date) => push(date, ["10:30", "fralda"]));
    if (k === 0) {
      const date = days[2] ?? today;
      push(date, ["14:40", "passou_mal", { note: "Ficou com dor de barriga depois do lanche e vomitou uma vez. A família foi avisada e veio buscar." }]);
      const entry = db.diaryEntries[db.diaryEntries.length - 1]!;
      db.alerts.push({
        id: `al-mal-${entry.id}`,
        studentId: student.id,
        rule: SICK_ALERT_RULE,
        reason: `${first(student.name)} passou mal no integral às ${entry.time}: ${entry.note ?? ""}`,
        suggestedAction: "Falar com a família hoje e seguir o cartão de emergência, se houver. Em emergência, ligue 192.",
        createdAt: date,
        status: "aberto",
        onlyFor: "coordenacao",
        diaryEntryId: entry.id,
      });
    }
  });
}

/** Dados salvos antes deste módulo ganham o diário de exemplo, sem perder o resto. */
export function withDiaryDefaults(db: DB): DB {
  if (!db.diarySettings || !db.diaryEntries) seedDiary(db);
  return db;
}
