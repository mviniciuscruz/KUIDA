// Família da criança — regras puras, sem UI e sem estado global.
// A escola não classifica a família: nada de "tipo de família" como categoria. A família conta,
// com as palavras dela, quem cuida da criança, e o Kuida guarda só o que ajuda a professora no
// dia a dia: quem é quem, como a criança chama cada pessoa, quem busca, quem recebe comunicados
// e como tratar as datas comemorativas.
// O store (src/data/store.ts) só embrulha estas funções; no banco real elas viram funções SQL
// com as mesmas regras. Toda função que recusa algo lança um erro em português.
//
// Regra 4: este arquivo NÃO tem (e não deve ganhar) filtro, contagem ou relatório por tipo de
// família. Só existem consultas por aluno e o planejamento de datas comemorativas por turma.
// Nenhum painel (Deslocamento, Radar, Visão geral, MCP) lê estes dados — há um teste que garante.
import { DEMO_TODAY } from "./depoimentos";
import type { Actor } from "./meetings";
import type {
  CommemorativeDatesPref,
  CourtRestriction,
  CustodyKind,
  DB,
  FamilyCircle,
  FamilyCircleChange,
  FamilyCorrectionSuggestion,
  FamilyPerson,
  Klass,
  Student,
} from "./types";
import { COMMEMORATIVE_PREFS } from "./types";

export const LIVES_WITH_MAX = 120;
export const FAMILY_NOTE_MAX = 300;
export const SUGGESTION_MIN = 5;
export const SUGGESTION_MAX = 300;
export const PICKUP_WARNING = "Atenção na saída: confira a lista de quem pode buscar";
export const FAMILY_FORM_INTRO =
  "Conte para a escola quem cuida da criança. Use as palavras de vocês. Tudo é opcional, menos quem pode buscar.";

export const FAMILY_MSG = {
  noAccess: "Você não tem acesso aos dados da família desta criança.",
  notFound: "Aluno não encontrado.",
  noCircle: "A família desta criança ainda não foi preenchida.",
  teacherCannotEdit: "A professora não edita os dados da família. Sugira a correção para a coordenação.",
  onlyOffice: "Só a família ou a secretaria/direção preenchem os dados da família.",
  needPickup: "Informe pelo menos uma pessoa que pode buscar a criança.",
  needName: "Informe o nome de cada pessoa.",
  longLivesWith: `“Mora com” tem no máximo ${LIVES_WITH_MAX} caracteres.`,
  longNote: `O recado para a professora tem no máximo ${FAMILY_NOTE_MAX} caracteres.`,
  badDates: "Escolha como a família prefere tratar as datas comemorativas.",
  guardianAlwaysReceives:
    "Todo responsável legal recebe os comunicados, mesmo morando em outra casa. Só uma decisão judicial registrada muda isso.",
  onlyDirectionRestriction: "Só a direção registra restrição judicial.",
  needDocumentRef: "Informe a referência do documento da decisão judicial.",
  needRestrictionText: "Informe a pessoa e o que a decisão determina.",
  onlyClassTeacherSuggests: "Só a professora da turma sugere correção nos dados da família.",
  shortSuggestion: `Descreva a correção em pelo menos ${SUGGESTION_MIN} caracteres.`,
  longSuggestion: `A sugestão tem no máximo ${SUGGESTION_MAX} caracteres.`,
  onlyManagementResolves: "Só a coordenação ou a direção encerram uma sugestão de correção.",
  suggestionNotFound: "Sugestão não encontrada.",
  familyMustSeeFirst:
    "O texto da família só entra em um documento depois que a família vê e concorda.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** Data e hora local, ISO sem fuso: "2026-10-10T08:30". */
function stamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function formatFamilyDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function actorName(db: Pick<DB, "teachers" | "psychologist">, a: Actor) {
  if (a.role === "psicologa") return db.psychologist.name;
  return db.teachers.find((t) => t.id === a.userId)?.name ?? "Escola";
}

function log(db: DB, a: Actor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-fam-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: actorName(db, a),
    role: a.role,
    what,
  });
}

function studentOf(db: Pick<DB, "students">, studentId: string): Student {
  return db.students.find((s) => s.id === studentId) ?? fail(FAMILY_MSG.notFound);
}

function teaches(db: Pick<DB, "classes">, a: Actor, klassId: string) {
  const k = db.classes.find((c) => c.id === klassId);
  return a.role === "professora" && !!k && (k.teacherId === a.userId || k.assistantTeacherId === a.userId);
}

// ---------- regra 2: quem vê ----------

/**
 * Professora (ou auxiliar) da turma, coordenação e direção. Psicóloga e outras professoras não.
 * Banco real: política de acesso (RLS) em `familia_da_crianca` e `familia_pessoas`.
 */
export function canSeeFamilyCircle(db: Pick<DB, "classes" | "students">, a: Actor, studentId: string) {
  const st = db.students.find((s) => s.id === studentId);
  if (!st) return false;
  if (a.role === "direcao" || a.role === "coordenacao") return true;
  return teaches(db, a, st.klassId);
}

/** Regra 1: na escola, só a direção (que faz o papel da secretaria) preenche. */
/**
 * Portal da família: quem tem restrição judicial registrada para a criança não abre o portal dela.
 * Devolve só sim ou não — o conteúdo da restrição continua só com a direção.
 * Banco real: conferido dentro de `familia_meus_filhos()` e `familia_painel(aluno)`.
 */
export function isCourtRestricted(db: Pick<DB, "familyCircles">, studentId: string, personName: string) {
  const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const restriction = db.familyCircles.find((c) => c.studentId === studentId)?.courtRestriction;
  return !!restriction && plain(restriction.person).includes(plain(personName));
}

export function canEditFamilyCircle(a: Pick<Actor, "role">) {
  return a.role === "direcao";
}

/** A prévia "Ver como a família" mostra contatos, então fica com quem já vê tudo. */
export function canOpenFamilyPreview(a: Pick<Actor, "role">) {
  return a.role === "direcao" || a.role === "coordenacao";
}

/** A pessoa como cada perfil pode ler. */
export interface FamilyPersonView {
  id: string;
  name: string;
  howChildCalls: string;
  canPickUp: boolean;
  receivesCommunications: boolean;
  /** só coordenação e direção */
  relation?: string;
  isLegalGuardian?: boolean;
  whatsapp?: string;
  email?: string;
}

/** A família da criança como cada perfil pode ler. Banco real: view `familia_da_crianca_visivel`. */
export interface FamilyCircleView {
  studentId: string;
  livesWith: string;
  people: FamilyPersonView[];
  commemorativeDates: CommemorativeDatesPref;
  notesForTeacher?: string;
  filledBy: FamilyCircle["filledBy"];
  updatedAt: string;
  updatedBy: string;
  /** existe restrição judicial: todos que veem recebem o aviso de saída, sem detalhes */
  pickupWarning: boolean;
  /** só coordenação e direção */
  custody?: CustodyKind | null;
  history?: FamilyCircleChange[];
  suggestions?: FamilyCorrectionSuggestion[];
  /** só a direção */
  courtRestriction?: CourtRestriction;
}

function toView(c: FamilyCircle, a: Actor): FamilyCircleView {
  const management = a.role === "direcao" || a.role === "coordenacao";
  const view: FamilyCircleView = {
    studentId: c.studentId,
    livesWith: c.livesWith,
    people: c.people.map((p) => ({
      id: p.id,
      name: p.name,
      howChildCalls: p.howChildCalls,
      canPickUp: p.canPickUp,
      receivesCommunications: p.receivesCommunications,
      ...(management
        ? {
            relation: p.relation,
            isLegalGuardian: p.isLegalGuardian,
            ...(p.whatsapp ? { whatsapp: p.whatsapp } : {}),
            ...(p.email ? { email: p.email } : {}),
          }
        : {}),
    })),
    commemorativeDates: c.commemorativeDates,
    ...(c.notesForTeacher ? { notesForTeacher: c.notesForTeacher } : {}),
    filledBy: c.filledBy,
    updatedAt: c.updatedAt,
    updatedBy: c.updatedBy,
    pickupWarning: !!c.courtRestriction,
  };
  if (management) {
    view.custody = c.custody ?? null;
    view.history = c.history;
    view.suggestions = c.suggestions;
  }
  if (a.role === "direcao" && c.courtRestriction) view.courtRestriction = c.courtRestriction;
  return view;
}

/**
 * A família de UMA criança, para quem pode ver. Não existe consulta por "tipo de família".
 * Banco real: SELECT na view por `aluno_id` — a RLS filtra e a view esconde colunas por perfil.
 */
export function familyCircleOf(db: DB, a: Actor, studentId: string): FamilyCircleView | null {
  if (!canSeeFamilyCircle(db, a, studentId)) fail(FAMILY_MSG.noAccess);
  const c = db.familyCircles.find((x) => x.studentId === studentId);
  return c ? toView(c, a) : null;
}

/** Regra 6: abrir a seção conta como leitura. */
export function logFamilyCircleOpened(db: DB, a: Actor, studentId: string, at: Date) {
  if (!canSeeFamilyCircle(db, a, studentId)) fail(FAMILY_MSG.noAccess);
  log(db, a, at, `Abriu a família da criança de ${studentOf(db, studentId).name}`);
}

// ---------- regra 3: comunicados ----------

/**
 * Quem recebe os comunicados da escola sobre a criança: todas as pessoas com
 * `receivesCommunications = true`. Por padrão, todo responsável legal recebe, mesmo morando em
 * outra casa — pela lei, pais separados continuam com direito à informação escolar; só uma
 * decisão judicial muda isso.
 * Banco real: `destinatarios_dos_comunicados(aluno)`, usada pelo n8n no envio.
 */
export function communicationRecipients(db: Pick<DB, "familyCircles">, studentId: string): FamilyPerson[] {
  const c = db.familyCircles.find((x) => x.studentId === studentId);
  return c ? c.people.filter((p) => p.receivesCommunications) : [];
}

// ---------- regra 1: quem preenche ----------

export interface FamilyPersonInput {
  id?: string;
  name: string;
  howChildCalls: string;
  relation: string;
  isLegalGuardian: boolean;
  canPickUp: boolean;
  /** quando não vem, responsável legal recebe e as demais pessoas não */
  receivesCommunications?: boolean;
  whatsapp?: string;
  email?: string;
}

export interface FamilyCircleInput {
  livesWith: string;
  people: FamilyPersonInput[];
  commemorativeDates: CommemorativeDatesPref;
  notesForTeacher?: string;
}

/** A secretaria/direção também registra a guarda, com documento. */
export interface OfficeFamilyInput extends FamilyCircleInput {
  custody?: CustodyKind | null;
}

/** O que a família (ou a secretaria) já preencheu, para abrir o formulário. */
export function familyFormDraft(db: DB, a: Actor, studentId: string): OfficeFamilyInput {
  if (!canOpenFamilyPreview(a)) fail(a.role === "professora" ? FAMILY_MSG.teacherCannotEdit : FAMILY_MSG.onlyOffice);
  studentOf(db, studentId);
  const c = db.familyCircles.find((x) => x.studentId === studentId);
  if (!c) return { livesWith: "", people: [], commemorativeDates: "comemora_normalmente", custody: null };
  return {
    livesWith: c.livesWith,
    people: c.people.map((p) => ({ ...p })),
    commemorativeDates: c.commemorativeDates,
    ...(c.notesForTeacher ? { notesForTeacher: c.notesForTeacher } : {}),
    custody: c.custody ?? null,
  };
}

function normalize(studentId: string, input: FamilyCircleInput, existing: FamilyCircle | undefined, byOffice: boolean) {
  const livesWith = input.livesWith.trim();
  if (livesWith.length > LIVES_WITH_MAX) fail(FAMILY_MSG.longLivesWith);
  const note = input.notesForTeacher?.trim() ?? "";
  if (note.length > FAMILY_NOTE_MAX) fail(FAMILY_MSG.longNote);
  if (!COMMEMORATIVE_PREFS.includes(input.commemorativeDates)) fail(FAMILY_MSG.badDates);
  const rows = input.people.filter((p) => p.name.trim() || p.howChildCalls.trim() || p.canPickUp);
  if (rows.some((p) => !p.name.trim())) fail(FAMILY_MSG.needName);
  if (!rows.some((p) => p.canPickUp)) fail(FAMILY_MSG.needPickup);
  const hasRestriction = !!existing?.courtRestriction;
  const people: FamilyPerson[] = rows.map((p, i) => {
    const before = existing?.people.find((x) => x.id === p.id);
    let receives = p.receivesCommunications ?? p.isLegalGuardian;
    if (p.isLegalGuardian && !receives) {
      // só uma decisão judicial registrada tira o comunicado de um responsável legal
      if (byOffice && !hasRestriction) fail(FAMILY_MSG.guardianAlwaysReceives);
      if (!byOffice) receives = !(hasRestriction && before?.isLegalGuardian && !before.receivesCommunications);
    }
    const whatsapp = p.whatsapp?.trim();
    const email = p.email?.trim();
    return {
      id: p.id && before ? p.id : `fp-${studentId}-${Date.now().toString(36)}-${i + 1}`,
      name: p.name.trim(),
      howChildCalls: p.howChildCalls.trim(),
      relation: p.relation.trim(),
      isLegalGuardian: p.isLegalGuardian,
      canPickUp: p.canPickUp,
      receivesCommunications: receives,
      ...(whatsapp ? { whatsapp } : {}),
      ...(email ? { email } : {}),
    };
  });
  return { livesWith, people, note };
}

function upsert(
  db: DB,
  studentId: string,
  input: FamilyCircleInput,
  at: Date,
  who: { name: string; role: FamilyCircleChange["role"]; filledBy: FamilyCircle["filledBy"] },
  custody?: CustodyKind | null,
): FamilyCircle {
  studentOf(db, studentId);
  const existing = db.familyCircles.find((x) => x.studentId === studentId);
  const { livesWith, people, note } = normalize(studentId, input, existing, who.filledBy === "secretaria");
  const now = stamp(at);
  const change: FamilyCircleChange = {
    by: who.name,
    role: who.role,
    at: now,
    what: existing ? "Atualizou os dados da família" : "Preencheu os dados da família",
  };
  const textChanged = !existing || existing.notesForTeacher !== (note || undefined) || existing.livesWith !== livesWith;
  const next: FamilyCircle = {
    id: existing?.id ?? `fam-${studentId}`,
    studentId,
    livesWith,
    people,
    custody: custody === undefined ? (existing?.custody ?? null) : custody,
    ...(existing?.courtRestriction ? { courtRestriction: existing.courtRestriction } : {}),
    commemorativeDates: input.commemorativeDates,
    ...(note ? { notesForTeacher: note } : {}),
    filledBy: who.filledBy,
    updatedAt: now,
    updatedBy: who.name,
    history: [change, ...(existing?.history ?? [])],
    suggestions: existing?.suggestions ?? [],
    // regra 7: texto novo da família precisa ser visto por ela de novo antes de ir a um documento
    ...(!textChanged && existing?.documentUseSeenAt ? { documentUseSeenAt: existing.documentUseSeenAt } : {}),
  };
  if (existing) db.familyCircles[db.familyCircles.indexOf(existing)] = next;
  else db.familyCircles.push(next);
  syncRegistryFromFamily(db, next, existing);
  return next;
}

/**
 * A família preenche (na demonstração, pela prévia "Ver como a família"). Nunca altera guarda
 * nem restrição judicial. Banco real: `salvar_familia_pela_familia(aluno, dados)`, chamada pelo
 * app da família.
 */
export function saveFamilyCircleByFamily(db: DB, studentId: string, input: FamilyCircleInput, at: Date) {
  const author = input.people.find((p) => p.isLegalGuardian && p.name.trim())?.name.trim() ?? "Família";
  return upsert(db, studentId, input, at, { name: author, role: "familia", filledBy: "familia" });
}

/**
 * A secretaria/direção preenche a partir da matrícula. A professora NÃO edita.
 * Banco real: `salvar_familia_pela_secretaria(aluno, dados)`.
 */
export function saveFamilyCircleByOffice(db: DB, a: Actor, studentId: string, input: OfficeFamilyInput, at: Date) {
  if (a.role === "professora") fail(FAMILY_MSG.teacherCannotEdit);
  if (!canEditFamilyCircle(a)) fail(FAMILY_MSG.onlyOffice);
  const c = upsert(
    db,
    studentId,
    input,
    at,
    { name: actorName(db, a), role: a.role, filledBy: "secretaria" },
    input.custody === undefined ? undefined : input.custody,
  );
  log(db, a, at, `Atualizou a família da criança de ${studentOf(db, studentId).name}`);
  return c;
}

// ---------- regra 5: restrição judicial ----------

export interface CourtRestrictionInput {
  person: string;
  description: string;
  documentRef: string;
}

/** Banco real: `registrar_restricao_judicial(aluno, pessoa, descricao, documento)` — só direção. */
export function registerCourtRestriction(db: DB, a: Actor, studentId: string, input: CourtRestrictionInput, at: Date) {
  if (a.role !== "direcao") fail(FAMILY_MSG.onlyDirectionRestriction);
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  if (!input.documentRef.trim()) fail(FAMILY_MSG.needDocumentRef);
  if (!input.person.trim() || !input.description.trim()) fail(FAMILY_MSG.needRestrictionText);
  const now = stamp(at);
  const by = actorName(db, a);
  c.courtRestriction = {
    person: input.person.trim(),
    description: input.description.trim(),
    documentRef: input.documentRef.trim(),
    registeredBy: by,
    at: now,
  };
  c.updatedAt = now;
  c.updatedBy = by;
  c.history.unshift({ by, role: a.role, at: now, what: "Registrou restrição judicial" });
  // A decisão de saída também fecha "Pode buscar" no cadastro, mesmo que tenha sido ligado antes.
  (db.studentLinks ?? []).filter((l) => l.studentId === studentId && !l.endedAt).forEach((l) => {
    const contact = (db.contacts ?? []).find((x) => x.id === l.contactId);
    if (contact && pickupBlocked(db, studentId, {name:contact.name,relation:l.relation})) l.canPickUp = false;
  });
  if (db.contacts) syncFamilyRegistry(db, studentId);
  log(db, a, at, `Registrou restrição judicial na família de ${studentOf(db, studentId).name}`);
  return c;
}

/** Só a direção retira, quando a decisão deixa de valer. */
export function removeCourtRestriction(db: DB, a: Actor, studentId: string, at: Date) {
  if (a.role !== "direcao") fail(FAMILY_MSG.onlyDirectionRestriction);
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  if (!c.courtRestriction) return c;
  const now = stamp(at);
  const by = actorName(db, a);
  delete c.courtRestriction;
  c.updatedAt = now;
  c.updatedBy = by;
  c.history.unshift({ by, role: a.role, at: now, what: "Retirou a restrição judicial" });
  log(db, a, at, `Retirou a restrição judicial da família de ${studentOf(db, studentId).name}`);
  return c;
}

// ---------- regra 1: a professora só sugere ----------

/** Banco real: INSERT em `familia_sugestoes`; a coordenação recebe e confirma com a família. */
export function suggestFamilyCorrection(db: DB, a: Actor, studentId: string, text: string, at: Date) {
  const st = studentOf(db, studentId);
  if (!teaches(db, a, st.klassId)) fail(FAMILY_MSG.onlyClassTeacherSuggests);
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  const body = text.trim();
  if (body.length < SUGGESTION_MIN) fail(FAMILY_MSG.shortSuggestion);
  if (body.length > SUGGESTION_MAX) fail(FAMILY_MSG.longSuggestion);
  const s: FamilyCorrectionSuggestion = {
    id: `fsug-${at.getTime()}-${c.suggestions.length + 1}`,
    text: body,
    by: actorName(db, a),
    at: stamp(at),
    status: "aberta",
  };
  c.suggestions.unshift(s);
  log(db, a, at, `Sugeriu uma correção na família de ${st.name}`);
  return s;
}

export function resolveFamilySuggestion(db: DB, a: Actor, studentId: string, suggestionId: string, at: Date) {
  if (a.role !== "coordenacao" && a.role !== "direcao") fail(FAMILY_MSG.onlyManagementResolves);
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  const s = c.suggestions.find((x) => x.id === suggestionId) ?? fail(FAMILY_MSG.suggestionNotFound);
  s.status = "resolvida";
  s.resolvedBy = actorName(db, a);
  s.resolvedAt = stamp(at);
  log(db, a, at, `Encerrou uma sugestão de correção na família de ${studentOf(db, studentId).name}`);
  return s;
}

// ---------- regra 7: documentos ----------

/** A família viu o texto dela e concordou com o uso em um documento. Banco real: aceite no app da família. */
export function recordFamilySawDocumentUse(db: DB, studentId: string, at: Date) {
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  c.documentUseSeenAt = stamp(at);
  c.history.unshift({ by: "Família", role: "familia", at: stamp(at), what: "Viu e autorizou o uso do texto em documento" });
  return c;
}

/**
 * ÚNICA porta para o texto da família entrar em resumo, ata ou outro documento: recusa enquanto a
 * família não tiver visto. Hoje nenhum documento do Kuida chama esta função.
 */
export function familyTextForDocument(db: Pick<DB, "familyCircles">, studentId: string) {
  const c = db.familyCircles.find((x) => x.studentId === studentId) ?? fail(FAMILY_MSG.noCircle);
  if (!c.documentUseSeenAt || c.documentUseSeenAt < c.updatedAt) fail(FAMILY_MSG.familyMustSeeFirst);
  return { livesWith: c.livesWith, notesForTeacher: c.notesForTeacher ?? "" };
}

// ---------- Turmas → Datas comemorativas ----------

export type CommemorativeOccasion = "Dia das Mães" | "Dia dos Pais";

/** Abril e maio: Dia das Mães. Julho e agosto: Dia dos Pais. Fora disso, nada aparece. */
export function commemorativeOccasion(at: Date): CommemorativeOccasion | null {
  const m = at.getMonth() + 1;
  if (m === 4 || m === 5) return "Dia das Mães";
  if (m === 7 || m === 8) return "Dia dos Pais";
  return null;
}

/** O que a professora precisa para planejar a atividade sem constranger ninguém. */
export interface DatesPlanning {
  klassId: string;
  occasion: CommemorativeOccasion;
  /** crianças cuja família prefere "Dia da Família" */
  familyDay: string[];
  /** crianças cuja família pede uma conversa antes */
  talkFirst: string[];
}

export function canSeeDatesPlanning(db: Pick<DB, "classes">, a: Actor, klassId: string) {
  if (a.role === "direcao" || a.role === "coordenacao") return true;
  return teaches(db, a, klassId);
}

/**
 * Só a preferência de datas, só da turma de quem pergunta e só na época. Não traz quem mora com
 * quem, guarda nem pessoas. Banco real: `datas_comemorativas_da_turma(turma)`.
 */
export function datesPlanning(db: DB, a: Actor, klassId: string, at: Date): DatesPlanning | null {
  if (!canSeeDatesPlanning(db, a, klassId)) fail(FAMILY_MSG.noAccess);
  const occasion = commemorativeOccasion(at);
  if (!occasion) return null;
  const names = (pref: CommemorativeDatesPref) =>
    db.students
      .filter((s) => s.klassId === klassId)
      .filter((s) => db.familyCircles.find((c) => c.studentId === s.id)?.commemorativeDates === pref)
      .map((s) => s.name)
      .sort((x, y) => x.localeCompare(y, "pt-BR"));
  return { klassId, occasion, familyDay: names("prefere_dia_da_familia"), talkFirst: names("conversar_antes") };
}

/** Regra 6: abrir o planejamento conta como leitura. */
export function logDatesPlanningOpened(db: DB, a: Actor, klassId: string, at: Date) {
  if (!canSeeDatesPlanning(db, a, klassId)) fail(FAMILY_MSG.noAccess);
  const k = db.classes.find((c) => c.id === klassId);
  log(db, a, at, `Abriu as datas comemorativas da turma ${k?.name ?? klassId}`);
}

// ---------- dados fictícios ----------

type SeedPerson = [name: string, calls: string, relation: string, legal: boolean, pickUp: boolean];

type SeedRow = {
  /** posição da turma e do aluno na turma — os nomes do seed mudam, as posições não */
  klass: number;
  pos: number;
  /** textos sem "ele/ela": o nome da criança é sorteado no seed */
  livesWith: string;
  people: SeedPerson[];
  dates: CommemorativeDatesPref;
  note?: (name: string) => string;
  custody?: CustodyKind;
  filledBy?: FamilyCircle["filledBy"];
  restriction?: Omit<CourtRestriction, "registeredBy" | "at">;
  suggestion?: string;
};

const SEED_ROWS: SeedRow[] = [
  // casal que mora junto
  { klass: 1, pos: 0, livesWith: "Com a mãe e o pai", dates: "comemora_normalmente",
    people: [["Juliana", "mamãe", "mãe", true, true], ["Marcelo", "papai", "pai", true, true], ["Aparecida", "vovó Cida", "avó materna", false, true]] },
  // guarda compartilhada, duas casas
  { klass: 1, pos: 1, livesWith: "Com a mãe durante a semana e com o pai a cada 15 dias", dates: "comemora_normalmente", custody: "compartilhada",
    people: [["Patrícia", "mamãe", "mãe", true, true], ["André", "papai", "pai", true, true]],
    note: (n) => `${n} leva a mochila de uma casa para a outra às sextas; às vezes a agenda fica na outra casa.`,
    suggestion: "A família comentou na saída que a avó paterna também passou a buscar às sextas." },
  // duas mães
  { klass: 1, pos: 3, livesWith: "Com as mães, Carla e Renata", dates: "prefere_dia_da_familia",
    people: [["Carla", "mamãe", "mãe", true, true], ["Renata", "mãe Renata", "mãe", true, true]],
    note: (n) => `No Dia das Mães, ${n} gosta de fazer dois presentes.` },
  // restrição judicial
  { klass: 1, pos: 5, livesWith: "Com a mãe", dates: "conversar_antes", custody: "unilateral", filledBy: "secretaria",
    people: [["Daniela", "mamãe", "mãe", true, true], ["Neusa", "vó Neusa", "avó materna", false, true]],
    restriction: {
      person: "Pai da criança",
      description: "Por decisão judicial, só a mãe ou quem ela autorizar por escrito retira a criança na escola.",
      documentRef: "Processo fictício nº 0001234-56.2026 — cópia na pasta da matrícula",
    } },
  // mora com a avó
  { klass: 1, pos: 7, livesWith: "Com a avó Lúcia", dates: "conversar_antes",
    people: [["Lúcia", "vovó", "avó e responsável legal", true, true], ["Roberto", "tio Beto", "tio", false, true]],
    note: (n) => `${n} às vezes chama a avó de mãe, e está tudo bem.` },
  // pai que faleceu — registrado só como a família escreveu
  { klass: 1, pos: 9, livesWith: "Com a mãe e o irmão mais velho", dates: "prefere_dia_da_familia",
    people: [["Sandra", "mamãe", "mãe", true, true], ["Lucas", "mano", "irmão de 19 anos", false, true]],
    note: (n) => `O pai faleceu em 2024; ${n} gosta de falar dele.` },
  { klass: 0, pos: 1, livesWith: "Com o pai e a Vanessa; fins de semana alternados com a mãe", dates: "comemora_normalmente", custody: "compartilhada",
    people: [["Rogério", "papai", "pai", true, true], ["Elaine", "mamãe", "mãe", true, true], ["Vanessa", "tia Van", "companheira do pai", false, true]] },
  { klass: 2, pos: 0, livesWith: "Com os tios, Marta e José, desde bebê", dates: "comemora_normalmente",
    people: [["Marta", "mãe", "tia e responsável legal", true, true], ["José", "pai", "tio e responsável legal", true, true]],
    note: (n) => `${n} chama os tios de mãe e pai.` },
];

const SEED_AT = `${DEMO_TODAY.slice(0, 5)}08-03T10:00`;

/** 8 famílias fictícias, variadas e respeitosas. As demais crianças ficam sem preenchimento. */
export function buildFamilyCircleSeed(students: Student[], classes: Klass[], directionName = "Direção"): FamilyCircle[] {
  const out: FamilyCircle[] = [];
  SEED_ROWS.forEach((row, i) => {
    const klass = classes[row.klass];
    const st = students.filter((s) => s.klassId === klass?.id)[row.pos];
    if (!klass || !st) return;
    const first = st.name.split(" ")[0] ?? st.name;
    const surname = st.name.split(" ").slice(-1)[0] ?? "";
    const filledBy = row.filledBy ?? "familia";
    const people: FamilyPerson[] = row.people.map(([name, calls, relation, legal, pickUp], j) => ({
      id: `fp-${i + 1}-${j + 1}`,
      name: `${name} ${surname}`.trim(),
      howChildCalls: calls,
      relation,
      isLegalGuardian: legal,
      canPickUp: pickUp,
      receivesCommunications: legal,
      ...(legal ? { whatsapp: `(11) 90000-${p2(i + 1)}${p2(j + 1)}` } : {}),
    }));
    const updatedBy = filledBy === "secretaria" ? directionName : (people[0]?.name ?? "Família");
    const note = row.note?.(first);
    out.push({
      id: `fam-${i + 1}`,
      studentId: st.id,
      livesWith: row.livesWith,
      people,
      custody: row.custody ?? null,
      ...(row.restriction ? { courtRestriction: { ...row.restriction, registeredBy: directionName, at: SEED_AT } } : {}),
      commemorativeDates: row.dates,
      ...(note ? { notesForTeacher: note } : {}),
      filledBy,
      updatedAt: SEED_AT,
      updatedBy,
      history: [
        {
          by: updatedBy,
          role: filledBy === "secretaria" ? "direcao" : "familia",
          at: SEED_AT,
          what: "Preencheu os dados da família",
        },
      ],
      suggestions: row.suggestion
        ? [{ id: `fsug-${i + 1}`, text: row.suggestion, by: "Professora da turma", at: `${DEMO_TODAY}T07:50`, status: "aberta" }]
        : [],
    });
  });
  return out;
}

/** Dados salvos antes deste módulo ganham as famílias fictícias, sem perder o resto. */
export function withFamilyCircleDefaults(db: DB): DB {
  if (!db.familyCircles) {
    db.familyCircles = buildFamilyCircleSeed(
      db.students,
      db.classes,
      db.teachers.find((t) => t.role === "direcao")?.name,
    );
  }
  return db;
}

// ---------- ligação com o login do responsável ----------

/** Nome e parentesco de um responsável legal, na ordem em que a família escreveu. */
export function legalGuardianAt(db: DB, studentId: string, index = 0): { name: string; relation: string } | null {
  const circle = db.familyCircles?.find((c) => c.studentId === studentId);
  const g = circle?.people.filter((p) => p.isLegalGuardian)[index];
  return g ? { name: g.name, relation: g.relation } : null;
}

/**
 * Dados fictícios: garante que a pessoa com login de responsável aparece como responsável
 * legal na família da criança (cria o preenchimento quando ainda não existe).
 * Banco real: `responsavel_aluno` e `familia_pessoas` apontam para o mesmo responsável.
 */
export function ensureLegalGuardian(
  db: DB,
  studentId: string,
  g: { name: string; relation: string; howChildCalls: string; whatsapp?: string },
) {
  const person = (id: string): FamilyPerson => ({
    id,
    name: g.name,
    howChildCalls: g.howChildCalls,
    relation: g.relation,
    isLegalGuardian: true,
    canPickUp: true,
    receivesCommunications: true,
    ...(g.whatsapp ? { whatsapp: g.whatsapp } : {}),
  });
  const circle = db.familyCircles.find((c) => c.studentId === studentId);
  if (circle) {
    if (!circle.people.some((p) => p.name === g.name)) circle.people.push(person(`fp-${circle.id}-login`));
    return;
  }
  db.familyCircles.push({
    id: `fam-login-${studentId}`,
    studentId,
    livesWith: `Com a ${g.relation}`,
    people: [person(`fp-login-${studentId}`)],
    custody: null,
    commemorativeDates: "comemora_normalmente",
    filledBy: "familia",
    updatedAt: SEED_AT,
    updatedBy: g.name,
    history: [{ by: g.name, role: "familia", at: SEED_AT, what: "Preencheu os dados da família" }],
    suggestions: [],
  });
}

// ---------- ligação com o cadastro (cadastro.ts) ----------

/** Uma pessoa que a família já contou, pronta para virar ficha do cadastro (sem duplicar). */
export interface RegistrySourceRow {
  studentId: string;
  name: string;
  relation: string;
  legal: boolean;
  canPickUp: boolean;
  receivesCommunications: boolean;
  whatsapp?: string;
  email?: string;
}

/** Só nome, parentesco e contatos: o cadastro nunca recebe "com quem mora", guarda ou a restrição. */
export function registrySourceRows(db: Pick<DB, "familyCircles">): RegistrySourceRow[] {
  return (db.familyCircles ?? []).flatMap((c) =>
    c.people.map((p) => ({
      studentId: c.studentId,
      name: p.name,
      relation: p.relation,
      legal: p.isLegalGuardian,
      canPickUp: p.canPickUp,
      receivesCommunications: p.receivesCommunications,
      ...(p.whatsapp ? { whatsapp: p.whatsapp } : {}),
      ...(p.email ? { email: p.email } : {}),
    })),
  );
}

/**
 * Há restrição de saída que alcança esta pessoa? Devolve só sim ou não; o conteúdo segue só
 * com a direção. No cadastro, "Pode buscar" fica desligado para ela.
 */
export function pickupBlocked(db: Pick<DB, "familyCircles">, studentId: string, person: { name: string; relation: string }) {
  const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const restriction = (db.familyCircles ?? []).find((c) => c.studentId === studentId)?.courtRestriction;
  if (!restriction) return false;
  const target = plain(restriction.person);
  const relationWord = plain(person.relation).split(/\s+/)[0] ?? "";
  return (!!person.name.trim() && target.includes(plain(person.name))) || (!!relationWord && target.split(/\s+/).includes(relationWord));
}

/** Ponte para a mesma pessoa no cadastro: o formulário da família continua sem CPF/endereço. */
export function attachRegistryPerson(db: DB, studentId: string, name: string, contactId: string) {
  const c = db.familyCircles.find((c) => c.studentId === studentId);
  const p = c?.people.find((p) => p.name === name);
  if (p) p.contactId = contactId;
}

/** Atualiza a projeção de nomes e papéis na Família da criança, nunca guarda ou composição familiar. */
export function syncFamilyRegistry(db: DB, studentId: string) {
  const c = db.familyCircles.find((c) => c.studentId === studentId);
  if (!c) return;
  const links = (db.studentLinks ?? []).filter((l) => l.studentId === studentId && !l.endedAt);
  c.people = c.people.filter((p) => !p.contactId || links.some((l) => l.contactId === p.contactId));
  links.forEach((l) => {
    const contact = db.contacts.find((x) => x.id === l.contactId);
    if (!contact) return;
    let p = c.people.find((p) => p.contactId === contact.id);
    if (!p) {
      p = { id: `fp-reg-${l.id}`, contactId: contact.id, name: contact.name, howChildCalls: "", relation: l.relation, isLegalGuardian: l.legal, canPickUp: l.canPickUp, receivesCommunications: l.receivesCommunications };
      c.people.push(p);
    }
    p.name = contact.name;
    p.relation = l.relation;
    p.isLegalGuardian = l.legal;
    p.canPickUp = l.canPickUp && !pickupBlocked(db, studentId, {name:contact.name,relation:l.relation});
    p.receivesCommunications = l.receivesCommunications;
    if (contact.email) p.email = contact.email; else delete p.email;
    if (contact.whatsapp) p.whatsapp = contact.whatsapp; else delete p.whatsapp;
  });
}

/** Edição da Família da criança: devolve nomes/contatos à ficha já ligada, sem tocar CPF ou financeiro. */
function syncRegistryFromFamily(db: DB, c: FamilyCircle, previous?: FamilyCircle) {
  if (!db.contacts || !db.studentLinks) return;
  c.people.forEach((p) => {
    const old = previous?.people.find((x) => x.id === p.id);
    const id = p.contactId ?? old?.contactId;
    const contact = db.contacts.find((x) => x.id === id);
    if (!contact) return;
    p.contactId = contact.id;
    contact.name = p.name;
    if (p.email) contact.email = p.email;
    if (p.whatsapp) contact.whatsapp = p.whatsapp.replace(/\D/g, "");
    const link = db.studentLinks.find((l) => l.contactId === contact.id && l.studentId === c.studentId && !l.endedAt);
    if (link) {
      link.relation = p.relation; link.legal = p.isLegalGuardian; link.canPickUp = p.canPickUp; link.receivesCommunications = p.receivesCommunications;
    }
    db.studentLinks.filter((l) => l.contactId === contact.id && !l.endedAt && l.academic).forEach((l) => {
      const student = db.students.find((s) => s.id === l.studentId);
      if (student) student.guardianName = contact.name;
    });
  });
}
