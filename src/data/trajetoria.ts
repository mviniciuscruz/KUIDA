// Trajetória do aluno: o que a família leva para outra escola — regras puras.
// Só a família gera, e a fonte é sempre o painel da família (familyPanel): por construção, só
// entra o que é do filho e que a escola já liberou. Depois disso o texto ainda é limpo: nomes
// viram "a professora", "a escola" e "colega", e textos que falam de saúde ficam retidos.
// Nunca vão: diagnóstico, laudo, saúde, inclusão, psicologia, nomes da equipe ou de colegas,
// nome da escola ou da turma, alertas, ocorrências, conversas, comparativos, radar, textos internos.
// Banco real: função `familia_trajetoria(aluno)` (security definer, só o responsável) e a tabela
// `trajetoria_codigos`, fora do banco da escola, para a escola nova resgatar com o código.
import { canManageRegistry } from "./cadastro";
import { familyTrackEvolution } from "./evolucao";
import { familyPanel, type FamilyActor } from "./portal";
import type { DB, Role, Situation, TrajectoryCode, TrajectoryFile, TrajectoryGrades, TrajectoryItem } from "./types";

export const CODE_LENGTH = 12;
export const CODE_DAYS = 7;
export const TRAJ_MSG = {
  noAccess: "Só a família gera a trajetória.",
  notFound: "Código não encontrado. Confira com a família.",
  used: "Este código já foi usado. Peça um novo à família.",
  cancelled: "Este código foi cancelado pela família.",
  expired: "Este código venceu. Peça um novo à família.",
  schoolOnly: "Só a direção e a coordenação recebem a trajetória.",
  studentNotFound: "Aluno não encontrado.",
  broughtByFamily: "Trazida pela família",
  intro: "A trajetória leva só o que é do seu filho e que a escola já liberou para você. Nomes de pessoas, da escola e da turma não vão.",
} as const;

export const withheldText = (n: number) =>
  n === 1 ? "1 texto ficou de fora porque falava de saúde ou de acompanhamento." : `${n} textos ficaram de fora porque falavam de saúde ou de acompanhamento.`;

/** Como cada situação sai na trajetória: "atenção" nunca aparece com esse nome. */
export const TRAJECTORY_SITUATION: Record<Situation, string> = {
  avancou: "Avançou",
  estavel: "Seguiu bem",
  atencao: "Em desenvolvimento",
};

function fail(msg: string): never {
  throw new Error(msg);
}
const p2 = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ACCENTS: Record<string,string> = {a:"[aáàâãä]",e:"[eéèêë]",i:"[iíìîï]",o:"[oóòôõö]",u:"[uúùûü]",c:"[cç]"};
const nameRx = (name: string) => [...plain(name)].map((ch) => ACCENTS[ch] ?? esc(ch)).join("");

// ---------- limpeza do texto ----------

/** Palavras que seguram o texto: saúde e acompanhamento não viajam com a criança. */
const HEALTH = [
  "saude", "medic", "remedio", "laudo", "diagnost", "terapia", "terapeut", "psicolog", "psicopedagog", "psiquiatr", "fonoaudi", "neuro",
  "alergi", "febre", "hospital", "convuls", "crise", "acompanhamento", "inclusao", "pei", "aee", "tdah", "autis", "tea", "sindrome",
  "deficien", "dose", "receita", "vacina", "internac", "cirurgi", "doenca", "enfermaria", "pediatra",
];
export function mentionsHealth(text: string): boolean {
  const words = plain(text).split(/[^a-z0-9]+/);
  return words.some((w) => HEALTH.some((h) => (h.length <= 4 ? w === h : w.startsWith(h))));
}

type NamesDb = Pick<DB, "students" | "teachers" | "classes" | "school" | "psychologist">;

/** Troca um nome (inteiro, sem acento ou só o primeiro nome) por outra palavra, respeitando palavras inteiras. */
function replaceName(text: string, name: string, by: string, prefix?: RegExp): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return text;
  const first = parts[0]!;
  const variants = [name.trim(), ...(parts.length > 2 ? [`${first} ${parts[parts.length - 1]}`, `${first} ${parts[1]}`] : []), first.length >= 3 ? first : ""].filter(Boolean);
  let out = text;
  variants.forEach((v) => {
    const core = `${nameRx(v)}(?![\\p{L}\\p{N}])`;
    if (prefix) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${prefix.source}\\s+${core}`, "giu"), by);
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${core}`, "giu"), by);
  });
  return out;
}

/** Tira de um texto os nomes da equipe, de colegas, da escola e da turma. */
export function scrubText(db: NamesDb, studentId: string, text: string): string {
  const me = db.students.find((s) => s.id === studentId);
  const myFirst = plain(me?.name.split(" ")[0] ?? "");
  let out = text;
  if (db.school.name) out = out.replace(new RegExp(nameRx(db.school.name), "giu"), "a escola");
  db.classes.forEach((k) => {
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:(?:d?a|n?a)\\s+)?(?:turma\\s+(?:d[oa]\\s+)?)?${nameRx(k.name)}(?![\\p{L}\\p{N}])`, "giu"), "a turma");
  });
  const TEACHER_PREFIX = /(?:(?:a|à)\s+)?(?:professora|professor|prof\.?|profe|tia|tio)/;
  const STAFF_PREFIX = /(?:(?:a|o)\s+)?(?:coordenadora|coordenador|diretora|diretor|psicóloga|psicólogo|orientadora|secretária)/;
  db.teachers.forEach((t) => {
    out = t.role === "professora" ? replaceName(out, t.name, "a professora", TEACHER_PREFIX) : replaceName(out, t.name, "a escola", STAFF_PREFIX);
  });
  out = replaceName(out, db.psychologist.name, "a escola", STAFF_PREFIX);
  // O portal pode ter mascarado um primeiro nome que também é de aluno. Ainda assim os
  // sobrenomes da equipe não viajam: tiramos cada parte restante do nome.
  [...db.teachers, db.psychologist].forEach((t) => {
    t.name.split(/\s+/).filter((w) => w.length >= 3 && !["dos", "das"].includes(plain(w))).forEach((w) => {
      out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${nameRx(w)}(?![\\p{L}\\p{N}])`, "giu"), t === db.psychologist || ("role" in t && t.role !== "professora") ? "a escola" : "a professora");
    });
  });
  db.students.forEach((s) => {
    if (s.id === studentId) return;
    // colega com o mesmo primeiro nome: só o nome completo é trocado, para não apagar o do próprio aluno
    if (plain(s.name.split(" ")[0] ?? "") === myFirst) out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${nameRx(s.name)}(?![\\p{L}\\p{N}])`, "gu"), "colega");
    else out = replaceName(out, s.name, "colega");
    if (s.nickname && plain(s.nickname) !== myFirst) out = replaceName(out, s.nickname, "colega");
  });
  return out.replace(/a professora(?:\s+(?:um colega|a professora))+/gi, "a professora").replace(/(?:do|da) a escola/gi, "da escola").replace(/\ba a (professora|escola|turma)\b/gi, "a $1").replace(/\s{2,}/g, " ").trim();
}

// ---------- montar ----------

export interface TrajectoryPreview {
  /** tudo o que pode ir; a família ainda tira itens e liga ou desliga as notas */
  file: TrajectoryFile;
  /** textos retidos por falarem de saúde ou de acompanhamento */
  withheld: number;
  /** aluno que já saiu: a trajetória é a do dia da saída */
  former: boolean;
  leftAt?: string;
}

function gradesOf(panel: ReturnType<typeof familyPanel>): TrajectoryGrades | null {
  const a = panel.academic;
  if (a.kind !== "fundamental") return null;
  const subjects = a.subjects.map((s) => ({
    subject: s.subject,
    values: a.stages.map((stage) => {
      const c = s.cells.find((x) => x.stage === stage);
      return c?.grade !== undefined ? String(c.grade).replace(".", ",") : (c?.concept ?? "—");
    }),
  }));
  return subjects.some((s) => s.values.some((v) => v !== "—")) ? { year: a.year, stages: a.stages, subjects } : null;
}

function build(db: DB, a: FamilyActor, studentId: string, at: Date): TrajectoryPreview {
  // familyPanel confere que a criança é do responsável e devolve só o que a escola liberou
  const panel = familyPanel(db, a, studentId, at);
  const student = db.students.find((s) => s.id === studentId) ?? fail(TRAJ_MSG.studentNotFound);
  const today = stamp(at).slice(0, 10);
  let withheld = 0;
  const items: TrajectoryItem[] = [];
  const add = (item: TrajectoryItem) => {
    const text = scrubText(db, studentId, item.text);
    if (mentionsHealth(item.text) || mentionsHealth(text) || mentionsHealth(item.area)) withheld += 1;
    else items.push({ ...item, text });
  };
  panel.news.forEach((n) => add({ id: `mom-${n.id}`, kind: "momento", date: n.date, area: n.track, text: n.text }));
  panel.summaries.forEach((s) => add({ id: `res-${s.id}`, kind: "resumo", date: s.month, area: "Resumo do mês", text: s.text }));
  const months = [...new Set(db.monthTracks.filter((m) => m.studentId === studentId).map((m) => m.month))].sort();
  if (months.length) {
    const evo = familyTrackEvolution(db, studentId, { label: "", from: `${months[0]}-01`, to: today }, null, today);
    evo.tracks.forEach((t) => t.current.forEach((c) => items.push({ id: `evo-${t.track}-${c.month}`, kind: "evolucao", date: c.month, area: t.label, text: TRAJECTORY_SITUATION[c.situation] })));
  }
  items.sort((x, y) => x.date.localeCompare(y.date) || x.area.localeCompare(y.area, "pt-BR") || x.id.localeCompare(y.id));
  return {
    file: { format: "kuida-trajetoria-v1", generatedAt: stamp(at), student: { name: student.name, birthDate: student.birthDate }, items, grades: gradesOf(panel) },
    withheld,
    former: false,
  };
}

const formerOf = (db: Pick<DB, "formerStudents">, a: FamilyActor, id: string) => db.formerStudents.find((f) => f.id === id && f.personIds.includes(a.personId));

/** Alunos que saíram da escola e cuja trajetória a família continua vendo. */
export function familyFormerStudents(db: Pick<DB, "formerStudents">, a: FamilyActor) {
  return db.formerStudents.filter((f) => f.personIds.includes(a.personId)).map((f) => ({ id: f.id, name: f.name, leftAt: f.leftAt }));
}

/** A prévia que a família vê. Aluno que já saiu: a trajetória guardada no dia da saída. */
export function trajectoryPreview(db: DB, a: FamilyActor, studentId: string, at: Date): TrajectoryPreview {
  const former = formerOf(db, a, studentId);
  if (former) return { file: former.file, withheld: 0, former: true, leftAt: former.leftAt };
  return build(db, a, studentId, at);
}

export interface TrajectoryChoices {
  includeGrades: boolean;
  removedIds: string[];
}

/** O arquivo final, com as escolhas da família: itens tirados e notas ligadas ou desligadas. */
export function applyChoices(file: TrajectoryFile, choices: TrajectoryChoices): TrajectoryFile {
  return { ...file, items: file.items.filter((i) => !choices.removedIds.includes(i.id)), grades: choices.includeGrades ? file.grades : null };
}

export function trajectoryFile(db: DB, a: FamilyActor, studentId: string, choices: TrajectoryChoices, at: Date): TrajectoryFile {
  return applyChoices(trajectoryPreview(db, a, studentId, at).file, choices);
}

/** Linha do tempo por ano, mês e área. */
export function timelineOf(file: TrajectoryFile) {
  const years = [...new Set(file.items.map((i) => i.date.slice(0, 4)))].sort();
  return years.map((year) => {
    const ofYear = file.items.filter((i) => i.date.startsWith(year));
    const months = [...new Set(ofYear.map((i) => i.date.slice(0, 7)))].sort();
    return {
      year,
      months: months.map((month) => {
        const ofMonth = ofYear.filter((i) => i.date.startsWith(month));
        const areas = [...new Set(ofMonth.map((i) => i.area))];
        return { month, areas: areas.map((area) => ({ area, items: ofMonth.filter((i) => i.area === area) })) };
      }),
    };
  });
}

// ---------- código para a nova escola ----------

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const formatCode = (code: string) => normalizeCode(code).replace(/(.{4})(?=.)/g, "$1-");

const isLive = (c: TrajectoryCode, now: string) => !c.usedAt && !c.cancelledAt && c.expiresAt >= now;

/** O código em uso da família para este aluno (null quando não há, venceu, foi usado ou cancelado). */
export function activeCode(db: Pick<DB, "trajectoryCodes">, a: FamilyActor, studentId: string, at: Date): TrajectoryCode | null {
  return db.trajectoryCodes.find((c) => c.personId === a.personId && c.studentId === studentId && isLive(c, stamp(at))) ?? null;
}

/** Gera o código de 12 caracteres, válido por 7 dias e de uso único. Um novo cancela o anterior. */
export function generateCode(db: DB, a: FamilyActor, studentId: string, choices: TrajectoryChoices, at: Date, random: () => number = Math.random): TrajectoryCode {
  const file = trajectoryFile(db, a, studentId, choices, at);
  const now = stamp(at);
  db.trajectoryCodes.forEach((c) => {
    if (c.personId === a.personId && c.studentId === studentId && isLive(c, now)) c.cancelledAt = now;
  });
  let code = "";
  let tries = 0;
  do {
    tries += 1;
    code = Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length) % ALPHABET.length]).join("");
    if (tries > 1) {
      let n = db.trajectoryCodes.length + tries;
      const suffix = Array.from({length:4}, () => { const ch=ALPHABET[n % ALPHABET.length]; n=Math.floor(n/ALPHABET.length); return ch; }).join("");
      code = code.slice(0,8) + suffix;
    }
  } while (db.trajectoryCodes.some((c) => c.code === code));
  const expires = new Date(at.getTime());
  expires.setDate(expires.getDate() + CODE_DAYS);
  const entry: TrajectoryCode = { code, studentId, personId: a.personId, createdAt: now, expiresAt: stamp(expires), file };
  db.trajectoryCodes.push(entry);
  return entry;
}

export function cancelCode(db: DB, a: FamilyActor, code: string, at: Date) {
  const c = db.trajectoryCodes.find((x) => x.code === normalizeCode(code) && x.personId === a.personId) ?? fail(TRAJ_MSG.notFound);
  if (!c.usedAt && !c.cancelledAt) c.cancelledAt = stamp(at);
}

/** Escola nova: recebe a trajetória com o código da família. O código vale uma vez só. */
export function redeemCode(db: DB, a: { role: Role; name: string }, studentId: string, code: string, at: Date) {
  if (!canManageRegistry(a.role)) fail(TRAJ_MSG.schoolOnly);
  const student = db.students.find((s) => s.id === studentId) ?? fail(TRAJ_MSG.studentNotFound);
  const c = db.trajectoryCodes.find((x) => x.code === normalizeCode(code)) ?? fail(TRAJ_MSG.notFound);
  const now = stamp(at);
  if (c.cancelledAt) fail(TRAJ_MSG.cancelled);
  if (c.usedAt) fail(TRAJ_MSG.used);
  if (c.expiresAt < now) fail(TRAJ_MSG.expired);
  c.usedAt = now;
  db.receivedTrajectories = db.receivedTrajectories.filter((r) => r.studentId !== studentId);
  db.receivedTrajectories.push({ studentId, receivedAt: now, receivedBy: a.name, file: c.file });
  db.accessLog.unshift({ id: `log-traj-${at.getTime()}-${db.accessLog.length}`, at: now.replace("T", " "), by: a.name, role: a.role, what: `Recebeu a trajetória anterior de ${student.name}, trazida pela família` });
}

/** "Trajetória anterior" na ficha: só leitura. Não entra em painéis nem nos registros da escola atual. */
export function receivedTrajectoryOf(db: Pick<DB, "receivedTrajectories">, role: Role, studentId: string) {
  if (role !== "direcao" && role !== "coordenacao" && role !== "professora") return null;
  return db.receivedTrajectories.find((r) => r.studentId === studentId) ?? null;
}

// ---------- dados fictícios ----------

export const EXAMPLE_CODE = "DEMOTRAJ2026";
export const ARRIVING_STUDENT_ID = "al-chegada";
export const FORMER_STUDENT_ID = "ex-1";

const item = (n: number, kind: TrajectoryItem["kind"], date: string, area: string, text: string): TrajectoryItem => ({ id: `ant-${n}`, kind, date, area, text });

function exampleItems(first: string): TrajectoryItem[] {
  return [
    item(1, "momento", "2025-03-18", "Social", `${first} convidou colega para montar o quebra-cabeça e esperou a vez de encaixar as peças.`),
    item(2, "evolucao", "2025-03", "Social", "Seguiu bem"),
    item(3, "momento", "2025-06-05", "Aprendizagem", `${first} contou até 20 usando as tampinhas e mostrou para a professora como separou em grupos.`),
    item(4, "resumo", "2025-06", "Resumo do mês", `Em junho, ${first} participou das rodas de história e passou a recontar trechos com as próprias palavras.`),
    item(5, "evolucao", "2025-06", "Aprendizagem", "Avançou"),
    item(6, "momento", "2025-10-14", "Emocional", `${first} pediu um tempo no cantinho da leitura quando ficou chateado e voltou para a atividade sozinho.`),
    item(7, "evolucao", "2025-10", "Emocional", "Em desenvolvimento"),
    item(8, "momento", "2026-04-09", "Aprendizagem", `${first} escreveu o próprio nome sem modelo e leu as palavras do cartaz para a turma.`),
    item(9, "resumo", "2026-06", "Resumo do mês", `No primeiro semestre, ${first} ganhou autonomia para organizar o material e começou a ler frases curtas.`),
    item(10, "evolucao", "2026-06", "Aprendizagem", "Avançou"),
    item(11, "evolucao", "2026-06", "Comportamental", "Seguiu bem"),
  ];
}

const exampleGrades = (): TrajectoryGrades => ({
  year: 2026,
  stages: ["1º bimestre", "2º bimestre"],
  subjects: [
    { subject: "Língua Portuguesa", values: ["8,0", "8,5"] },
    { subject: "Matemática", values: ["7,5", "8,0"] },
    { subject: "Ciências", values: ["9,0", "8,5"] },
  ],
});

/**
 * Dois exemplos: um filho de familia2@ que já saiu da escola (a família continua vendo a
 * trajetória) e um aluno recém-chegado, com um código de exemplo que funciona uma vez.
 */
export function seedTrajectory(db: DB, today: string) {
  db.trajectoryCodes = [];
  db.receivedTrajectories = [];
  db.formerStudents = [];
  const family = db.people.find((p) => p.email === "familia2@demo.kuida");
  if (family) {
    const surname = family.name.split(" ").slice(-1)[0] ?? "";
    const name = `Rafael ${surname}`.trim();
    db.formerStudents.push({
      id: FORMER_STUDENT_ID,
      name,
      leftAt: "2026-08-28",
      personIds: [family.id],
      file: { format: "kuida-trajetoria-v1", generatedAt: "2026-08-28T17:00", student: { name, birthDate: "2018-05-22" }, items: exampleItems("Rafael"), grades: exampleGrades() },
    });
  }
  const klass = db.classes[db.classes.length - 1];
  if (klass && !db.students.some((s) => s.id === ARRIVING_STUDENT_ID)) {
    db.students.push({ id: ARRIVING_STUDENT_ID, name: "Otto Valadares Pimentel", klassId: klass.id, guardianName: "Responsável não cadastrado", support: false, birthDate: "2018-11-03", distanceBand: "1_3km", enrollment: "20260999" });
  }
  const [y, m, d] = today.split("-").map(Number);
  const expires = new Date(y!, m! - 1, d! + CODE_DAYS - 1);
  db.trajectoryCodes.push({
    code: EXAMPLE_CODE,
    studentId: "escola-anterior",
    personId: "familia-de-exemplo",
    createdAt: `${today}T08:00`,
    expiresAt: `${expires.getFullYear()}-${p2(expires.getMonth() + 1)}-${p2(expires.getDate())}T08:00`,
    file: { format: "kuida-trajetoria-v1", generatedAt: `${today}T08:00`, student: { name: "Otto Valadares Pimentel", birthDate: "2018-11-03" }, items: exampleItems("Otto"), grades: exampleGrades() },
  });
}

export function withTrajectoryDefaults(db: DB, today: string): DB {
  if (!db.trajectoryCodes || !db.receivedTrajectories || !db.formerStudents) seedTrajectory(db, today);
  return db;
}
