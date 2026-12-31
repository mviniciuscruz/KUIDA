// Cadastro de alunos e das pessoas ligadas a eles — regras puras.
// Uma ficha por pessoa (db.contacts), mesmo com vários filhos; a ligação com cada aluno fica em
// db.studentLinks, com os papéis (financeiro, acadêmico, legal, pode buscar…).
// Só direção e coordenação leem e alteram: CPF, endereço e responsável financeiro nunca saem
// daqui para professora, psicóloga ou família. Esta regra é fixa, não passa pela matriz.
// Banco real: `alunos`, `pessoas_do_aluno`, `aluno_pessoas`, `importacoes_cadastro`, com RLS
// só para direção e coordenação e as funções `cadastro_*` espelhando as daqui.
import { dateToIso, fictitiousCpf, isValidCep, isValidCpf, isValidEmail, isValidPhone, onlyDigits } from "./cpf";
import { attachRegistryPerson, pickupBlocked, registrySourceRows, syncFamilyRegistry } from "./familia";
import type { Address, Contact, DB, ImportRun, ImportSummary, Klass, LinkFlag, Role, Student, StudentLink } from "./types";
import { LINK_FLAGS } from "./types";

export const NOTE_MAX = 300;
export const RELATIONS = ["mãe", "pai", "avó", "avô", "tia", "tio", "vizinha", "babá", "amigo da família"] as const;
export const DEMO_SCHOOL_YEAR = 2026;

export const REG_MSG = {
  noAccess: "O cadastro é só para a direção e a coordenação.",
  notFound: "Cadastro não encontrado.",
  name: "Escreva o nome completo.",
  cpf: "CPF inválido. Confira os números.",
  cpfTaken: "Este CPF já está em outro cadastro.",
  email: "E-mail inválido.",
  phone: "Telefone inválido. Use DDD e número.",
  cep: "CEP inválido.",
  birth: "Data de nascimento inválida.",
  enrollment: "Informe a matrícula.",
  enrollmentTaken: "Esta matrícula já é de outro aluno.",
  klass: "Escolha a turma.",
  relation: "Escreva a relação com o aluno.",
  note: `A observação pode ter até ${NOTE_MAX} caracteres.`,
  alreadyLinked: "Esta pessoa já está ligada a este aluno.",
  noSystemData: "Não há dados do sistema da escola para voltar.",
  onlyWhatNeeded: "Peça só o que a escola precisa.",
  noHealth: "Não escreva dados de saúde aqui.",
  pickupBlocked: "Há uma restrição de saída registrada pela direção: \"Pode buscar\" fica desligado.",
  demoData: "Demonstração: não use dados de pessoas reais.",
  klassName: "Escreva o nome da turma.",
  klassTeacher: "Escolha a professora da turma.",
  sameTeacher: "A auxiliar precisa ser outra pessoa.",
  noStudents: "Escolha pelo menos um aluno.",
} as const;

function fail(msg: string): never {
  throw new Error(msg);
}

const p2 = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const plainText = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clean = (s: string | undefined) => (s ?? "").trim().replace(/\s+/g, " ");

export interface RegistryActor {
  role: Role;
  name: string;
}

export const canManageRegistry = (role: Role) => role === "direcao" || role === "coordenacao";
function guard(a: RegistryActor) {
  if (!canManageRegistry(a.role)) fail(REG_MSG.noAccess);
}

function log(db: DB, a: RegistryActor, at: Date, what: string) {
  db.accessLog.unshift({ id: `log-cad-${at.getTime()}-${db.accessLog.length}`, at: stamp(at).replace("T", " "), by: a.name, role: a.role, what });
}

// ---------- campos: leitura e escrita por nome, com "Alterado na escola" ----------

type Entity = { schoolEdited?: string[]; systemData?: Record<string, string>; address?: Address } & Record<string, unknown>;
const EMPTY_ADDRESS: Address = { cep: "", street: "", number: "", district: "", city: "", state: "" };
const ADDRESS_KEYS = ["cep", "street", "number", "complement", "district", "city", "state"] as const;
const isFlag = (key: string): key is LinkFlag => (LINK_FLAGS as readonly string[]).includes(key);

function getField(o: Entity, key: string): string {
  if (key.startsWith("address.")) return (o.address as Record<string, string> | undefined)?.[key.slice(8)] ?? "";
  const v = o[key];
  return typeof v === "boolean" ? (v ? "sim" : "nao") : typeof v === "string" ? v : "";
}

function setField(o: Entity, key: string, value: string) {
  if (key.startsWith("address.")) {
    const next = { ...EMPTY_ADDRESS, ...(o.address ?? {}), [key.slice(8)]: value } as Address;
    if (!next.complement) delete next.complement;
    if (ADDRESS_KEYS.every((k) => !next[k])) delete o.address;
    else o.address = next;
  } else if (isFlag(key)) o[key] = value === "sim";
  else if (value === "") delete o[key];
  else o[key] = value;
}

/** Edição feita na escola: grava e marca o campo, para a importação não trocar. */
function editFields(o: Entity, values: Record<string, string>): string[] {
  const changed = Object.keys(values).filter((k) => getField(o, k) !== values[k]);
  changed.forEach((k) => setField(o, k, values[k]!));
  if (changed.length) o.schoolEdited = [...new Set([...(o.schoolEdited ?? []), ...changed])];
  return changed;
}

/** Valor vindo do sistema ou da planilha: guarda sempre em systemData; só troca o que a escola não alterou. */
function importFields(o: Entity, values: Record<string, string>, tally: { changed: boolean; kept: number }) {
  for (const [k, v] of Object.entries(values)) {
    if (v === "") continue;
    o.systemData = { ...(o.systemData ?? {}), [k]: v };
    if (getField(o, k) === v) continue;
    if (o.schoolEdited?.includes(k)) tally.kept += 1;
    else {
      setField(o, k, v);
      tally.changed = true;
    }
  }
}

const snapshot = (o: Entity, keys: readonly string[]) => {
  const data: Record<string, string> = {};
  keys.forEach((k) => {
    const v = getField(o, k);
    if (v) data[k] = v;
  });
  return data;
};

const STUDENT_KEYS = ["name", "enrollment", "cpf", "birthDate", "email", "phone", "klassId", ...ADDRESS_KEYS.map((k) => `address.${k}`)] as const;
const CONTACT_KEYS = ["name", "cpf", "birthDate", "email", "whatsapp", "phone", ...ADDRESS_KEYS.map((k) => `address.${k}`)] as const;
const LINK_KEYS = ["relation", "note", ...LINK_FLAGS] as const;

// ---------- nome do responsável nas outras telas ----------

const activeLinks = (db: Pick<DB, "studentLinks">, studentId: string) => db.studentLinks.filter((l) => l.studentId === studentId && !l.endedAt);
const contactOf = (db: Pick<DB, "contacts">, id: string) => db.contacts.find((c) => c.id === id);

/** O responsável que as outras telas mostram: acadêmico, senão legal. */
export function mainGuardianName(db: Pick<DB, "contacts" | "studentLinks">, studentId: string): string | null {
  const links = activeLinks(db, studentId);
  const pick = links.find((l) => l.academic) ?? links.find((l) => l.legal);
  return (pick && contactOf(db, pick.contactId)?.name) || null;
}

/** Student.guardianName é só um espelho do cadastro: recalculado a cada mudança. */
function syncGuardian(db: DB, studentId: string) {
  const st = db.students.find((s) => s.id === studentId);
  const name = mainGuardianName(db, studentId);
  if (st) st.guardianName = name ?? "Responsável não cadastrado";
  syncFamilyRegistry(db, studentId);
}

// ---------- turmas ----------

export const klassIsActive = (k: Pick<Klass, "active">) => k.active !== false;
export const klassYear = (k: Pick<Klass, "schoolYear">) => k.schoolYear ?? DEMO_SCHOOL_YEAR;

export interface KlassInput {
  name: string;
  schoolYear: number;
  stage: Klass["stage"];
  ageRange: string;
  teacherId: string;
  assistantTeacherId?: string;
  active: boolean;
}

export function updateClass(db: DB, a: RegistryActor, klassId: string, input: KlassInput, at: Date) {
  guard(a);
  const k = db.classes.find((x) => x.id === klassId) ?? fail(REG_MSG.notFound);
  const name = clean(input.name);
  if (name.length < 2) fail(REG_MSG.klassName);
  if (!db.teachers.some((t) => t.id === input.teacherId && t.role === "professora")) fail(REG_MSG.klassTeacher);
  if (input.assistantTeacherId && input.assistantTeacherId === input.teacherId) fail(REG_MSG.sameTeacher);
  k.name = name;
  k.schoolYear = input.schoolYear;
  k.stage = input.stage;
  k.ageRange = clean(input.ageRange);
  k.teacherId = input.teacherId;
  if (input.assistantTeacherId) k.assistantTeacherId = input.assistantTeacherId;
  else delete k.assistantTeacherId;
  k.active = input.active;
  // quem dá aula na turma segue a turma (login da professora)
  db.people.forEach((p) => {
    if (!p.roles.includes("professora")) return;
    const teaches = k.teacherId === p.id || k.assistantTeacherId === p.id;
    const has = p.klassIds.includes(k.id);
    if (teaches && !has) p.klassIds.push(k.id);
    if (!teaches && has) p.klassIds = p.klassIds.filter((id) => id !== k.id);
  });
  log(db, a, at, `Cadastro: editou a turma ${name}`);
}

export function moveStudents(db: DB, a: RegistryActor, studentIds: string[], klassId: string, at: Date): number {
  guard(a);
  const k = db.classes.find((x) => x.id === klassId) ?? fail(REG_MSG.klass);
  if (!studentIds.length) fail(REG_MSG.noStudents);
  let moved = 0;
  db.students.forEach((s) => {
    if (!studentIds.includes(s.id) || s.klassId === klassId) return;
    editFields(s as unknown as Entity, { klassId });
    moved += 1;
  });
  if (moved) log(db, a, at, `Cadastro: mudou ${moved} aluno(s) para a turma ${k.name}`);
  return moved;
}

// ---------- lista da turma ----------

export interface RosterRow {
  studentId: string;
  name: string;
  klassId: string;
  enrollment: string;
  financial: string[];
  academic: string[];
  others: string[];
  missing: string[];
}

/** O que falta no cadastro deste aluno, em palavras simples. */
export function missingOf(db: Pick<DB, "contacts" | "studentLinks">, s: Student): string[] {
  const links = activeLinks(db, s.id);
  const guardians = links.filter((l) => l.financial || l.academic || l.legal);
  const out: string[] = [];
  if (!s.enrollment) out.push("Matrícula");
  if (!s.cpf) out.push("CPF do aluno");
  if (!s.address?.cep) out.push("Endereço");
  if (!links.some((l) => l.financial)) out.push("Responsável financeiro");
  if (!links.some((l) => l.academic)) out.push("Responsável acadêmico");
  if (guardians.length && !guardians.some((l) => contactOf(db, l.contactId)?.email)) out.push("E-mail de um responsável");
  if (!links.some((l) => l.emergency)) out.push("Contato de emergência");
  return out;
}

export function classRoster(db: DB, a: RegistryActor, klassId: string | null, search = ""): RosterRow[] {
  guard(a);
  const q = plainText(search);
  const digits = onlyDigits(search);
  return db.students
    .filter((s) => !klassId || s.klassId === klassId)
    .map((s): RosterRow => {
      const links = activeLinks(db, s.id);
      const names = (pick: (l: StudentLink) => boolean) => links.filter(pick).map((l) => contactOf(db, l.contactId)?.name ?? "").filter(Boolean);
      return {
        studentId: s.id,
        name: s.name,
        klassId: s.klassId,
        enrollment: s.enrollment ?? "",
        financial: names((l) => l.financial),
        academic: names((l) => l.academic),
        others: links.filter((l) => !l.financial && !l.academic).map((l) => `${contactOf(db, l.contactId)?.name ?? ""} (${l.relation})`),
        missing: missingOf(db, s),
      };
    })
    .filter((r) => !q || plainText(r.name).includes(q) || (!!digits && r.enrollment.includes(digits)) || [...r.financial, ...r.academic, ...r.others].some((n) => plainText(n).includes(q)))
    .sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
}

// ---------- ficha de cadastro ----------

export interface PersonCard {
  linkId: string;
  contactId: string;
  contact: Contact;
  link: StudentLink;
  /** outros alunos ligados à mesma pessoa (irmãos) */
  otherStudents: string[];
  isGuardian: boolean;
  pickupBlocked: boolean;
  edited: boolean;
  canRevert: boolean;
}

export interface StudentRegistry {
  student: Student;
  klassName: string;
  edited: string[];
  canRevert: boolean;
  missing: string[];
  people: PersonCard[];
}

const revertable = (o: Entity) => (o.schoolEdited ?? []).some((k) => o.systemData?.[k] !== undefined && o.systemData[k] !== getField(o, k));

export function studentRegistry(db: DB, a: RegistryActor, studentId: string): StudentRegistry {
  guard(a);
  const student = db.students.find((s) => s.id === studentId) ?? fail(REG_MSG.notFound);
  const people = activeLinks(db, studentId).flatMap((link): PersonCard[] => {
    const contact = contactOf(db, link.contactId);
    if (!contact) return [];
    const others = db.studentLinks
      .filter((l) => l.contactId === contact.id && l.studentId !== studentId && !l.endedAt)
      .map((l) => db.students.find((s) => s.id === l.studentId)?.name ?? "")
      .filter(Boolean);
    return [{
      linkId: link.id,
      contactId: contact.id,
      contact,
      link,
      otherStudents: others,
      isGuardian: link.financial || link.academic || link.legal,
      pickupBlocked: pickupBlocked(db, studentId, { name: contact.name, relation: link.relation }),
      edited: !!contact.schoolEdited?.length || !!link.schoolEdited?.length,
      canRevert: revertable(contact as unknown as Entity) || revertable(link as unknown as Entity),
    }];
  });
  return {
    student,
    klassName: db.classes.find((k) => k.id === student.klassId)?.name ?? "",
    edited: student.schoolEdited ?? [],
    canRevert: revertable(student as unknown as Entity),
    missing: missingOf(db, student),
    people,
  };
}

export interface AddressInput {
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
}
export const emptyAddressInput = (): AddressInput => ({ cep: "", street: "", number: "", complement: "", district: "", city: "", state: "" });
export const addressInputOf = (a: Address | undefined): AddressInput => ({ ...emptyAddressInput(), ...(a ?? {}) });

function addressValues(input: AddressInput): Record<string, string> {
  const cep = onlyDigits(input.cep);
  if (cep && !isValidCep(cep)) fail(REG_MSG.cep);
  return {
    "address.cep": cep,
    "address.street": clean(input.street),
    "address.number": clean(input.number),
    "address.complement": clean(input.complement),
    "address.district": clean(input.district),
    "address.city": clean(input.city),
    "address.state": clean(input.state).toUpperCase().slice(0, 2),
  };
}

function checkedCpf(db: DB, value: string, self: { studentId?: string; contactId?: string }): string {
  const cpf = onlyDigits(value);
  if (!cpf) return "";
  if (!isValidCpf(cpf)) fail(REG_MSG.cpf);
  if (db.students.some((s) => s.cpf === cpf && s.id !== self.studentId) || db.contacts.some((c) => c.cpf === cpf && c.id !== self.contactId)) fail(REG_MSG.cpfTaken);
  return cpf;
}
function checkedBirth(value: string): string {
  if (!value.trim()) return "";
  return dateToIso(value) ?? fail(REG_MSG.birth);
}
function checkedEmail(value: string): string {
  const email = value.trim().toLowerCase();
  if (email && !isValidEmail(email)) fail(REG_MSG.email);
  return email;
}
function checkedPhone(value: string): string {
  const phone = onlyDigits(value);
  if (phone && !isValidPhone(phone)) fail(REG_MSG.phone);
  return phone;
}

export interface StudentInput {
  name: string;
  enrollment: string;
  cpf: string;
  birthDate: string;
  email: string;
  phone: string;
  klassId: string;
  address: AddressInput;
}

function studentValues(db: DB, input: StudentInput, selfId?: string): Record<string, string> {
  const name = clean(input.name);
  if (name.length < 3) fail(REG_MSG.name);
  const enrollment = clean(input.enrollment);
  if (!enrollment) fail(REG_MSG.enrollment);
  if (db.students.some((s) => s.enrollment === enrollment && s.id !== selfId)) fail(REG_MSG.enrollmentTaken);
  if (!db.classes.some((k) => k.id === input.klassId)) fail(REG_MSG.klass);
  return {
    name,
    enrollment,
    cpf: checkedCpf(db, input.cpf, selfId ? { studentId: selfId } : {}),
    birthDate: checkedBirth(input.birthDate),
    email: checkedEmail(input.email),
    phone: checkedPhone(input.phone),
    klassId: input.klassId,
    ...addressValues(input.address),
  };
}

export function saveStudent(db: DB, a: RegistryActor, studentId: string, input: StudentInput, at: Date) {
  guard(a);
  const st = db.students.find((s) => s.id === studentId) ?? fail(REG_MSG.notFound);
  const values = studentValues(db, input, studentId);
  if (!values["birthDate"]) fail(REG_MSG.birth);
  const changed = editFields(st as unknown as Entity, values);
  if (changed.length) log(db, a, at, `Cadastro: alterou os dados de ${st.name}`);
}

export function createStudent(db: DB, a: RegistryActor, input: StudentInput, at: Date): Student {
  guard(a);
  const values = studentValues(db, input);
  if (!values["birthDate"]) fail(REG_MSG.birth);
  const st: Student = { id: `al-c${at.getTime()}-${db.students.length + 1}`, name: values["name"]!, klassId: input.klassId, guardianName: "Responsável não cadastrado", support: false, birthDate: values["birthDate"]!, distanceBand: null };
  Object.entries(values).forEach(([k, v]) => setField(st as unknown as Entity, k, v));
  db.students.push(st);
  log(db, a, at, `Cadastro: cadastrou o aluno ${st.name}`);
  return st;
}

export interface ContactInput {
  name: string;
  cpf: string;
  birthDate: string;
  email: string;
  whatsapp: string;
  phone: string;
  address: AddressInput;
}
export const emptyContactInput = (): ContactInput => ({ name: "", cpf: "", birthDate: "", email: "", whatsapp: "", phone: "", address: emptyAddressInput() });

export type LinkInput = Record<LinkFlag, boolean> & { relation: string; note: string };
export const emptyLinkInput = (): LinkInput => ({ relation: "", note: "", financial: false, academic: false, legal: false, canPickUp: false, receivesCommunications: false, emergency: false });

function contactValues(db: DB, input: ContactInput, selfId?: string): Record<string, string> {
  const name = clean(input.name);
  if (name.length < 3) fail(REG_MSG.name);
  return {
    name,
    cpf: checkedCpf(db, input.cpf, selfId ? { contactId: selfId } : {}),
    birthDate: checkedBirth(input.birthDate),
    email: checkedEmail(input.email),
    whatsapp: checkedPhone(input.whatsapp),
    phone: checkedPhone(input.phone),
    ...addressValues(input.address),
  };
}

function linkValues(db: DB, studentId: string, contactName: string, input: LinkInput): Record<string, string> {
  const relation = clean(input.relation);
  if (!relation) fail(REG_MSG.relation);
  const note = input.note.trim();
  if (note.length > NOTE_MAX) fail(REG_MSG.note);
  const blocked = pickupBlocked(db, studentId, { name: contactName, relation });
  const values: Record<string, string> = { relation, note };
  LINK_FLAGS.forEach((f) => {
    values[f] = input[f] && !(f === "canPickUp" && blocked) ? "sim" : "nao";
  });
  return values;
}

/** Busca quem já está cadastrado (para irmãos), por nome, CPF ou e-mail. */
export function searchContacts(db: DB, a: RegistryActor, query: string, exceptStudentId?: string): { contact: Contact; students: string[] }[] {
  guard(a);
  const q = plainText(query);
  const digits = onlyDigits(query);
  if (q.length < 2) return [];
  const linked = new Set(exceptStudentId ? activeLinks(db, exceptStudentId).map((l) => l.contactId) : []);
  return db.contacts
    .filter((c) => !linked.has(c.id) && (plainText(c.name).includes(q) || (digits.length >= 3 && !!c.cpf?.includes(digits)) || (!!c.email && c.email.includes(q))))
    .slice(0, 8)
    .map((c) => ({
      contact: c,
      students: db.studentLinks.filter((l) => l.contactId === c.id && !l.endedAt).map((l) => db.students.find((s) => s.id === l.studentId)?.name ?? "").filter(Boolean),
    }));
}

/** Liga uma pessoa ao aluno: com `contactId`, reaproveita a ficha que já existe. */
export function addPerson(db: DB, a: RegistryActor, studentId: string, input: { contactId?: string; contact?: ContactInput; link: LinkInput }, at: Date): StudentLink {
  guard(a);
  const st = db.students.find((s) => s.id === studentId) ?? fail(REG_MSG.notFound);
  let contact: Contact;
  if (input.contactId) {
    contact = contactOf(db, input.contactId) ?? fail(REG_MSG.notFound);
    if (activeLinks(db, studentId).some((l) => l.contactId === contact.id)) fail(REG_MSG.alreadyLinked);
  } else {
    const values = contactValues(db, input.contact ?? emptyContactInput());
    contact = { id: `ct-${at.getTime()}-${db.contacts.length + 1}`, name: values["name"]! };
    Object.entries(values).forEach(([k, v]) => setField(contact as unknown as Entity, k, v));
  }
  const values = linkValues(db, studentId, contact.name, input.link);
  if (!input.contactId) db.contacts.push(contact);
  const link = { id: `lk-${at.getTime()}-${db.studentLinks.length + 1}`, studentId, contactId: contact.id, relation: "" } as StudentLink;
  Object.entries(values).forEach(([k, v]) => setField(link as unknown as Entity, k, v));
  db.studentLinks.push(link);
  syncGuardian(db, studentId);
  log(db, a, at, `Cadastro: ligou uma pessoa (${values["relation"]}) a ${st.name}`);
  return link;
}

export function updatePerson(db: DB, a: RegistryActor, linkId: string, input: { contact: ContactInput; link: LinkInput }, at: Date) {
  guard(a);
  const link = db.studentLinks.find((l) => l.id === linkId && !l.endedAt) ?? fail(REG_MSG.notFound);
  const contact = contactOf(db, link.contactId) ?? fail(REG_MSG.notFound);
  const cv = contactValues(db, input.contact, contact.id);
  const lv = linkValues(db, link.studentId, cv["name"]!, input.link);
  const changed = [...editFields(contact as unknown as Entity, cv), ...editFields(link as unknown as Entity, lv)];
  // a mesma pessoa pode ser responsável de irmãos: o nome muda para todos
  db.studentLinks.filter((l) => l.contactId === contact.id).forEach((l) => syncGuardian(db, l.studentId));
  if (changed.length) log(db, a, at, `Cadastro: alterou uma pessoa ligada a ${db.students.find((s) => s.id === link.studentId)?.name ?? "um aluno"}`);
}

/** "Desligar": a ligação sai das telas e fica no histórico; a ficha da pessoa continua para os irmãos. */
export function endLink(db: DB, a: RegistryActor, linkId: string, at: Date) {
  guard(a);
  const link = db.studentLinks.find((l) => l.id === linkId && !l.endedAt) ?? fail(REG_MSG.notFound);
  link.endedAt = stamp(at);
  syncGuardian(db, link.studentId);
  log(db, a, at, `Cadastro: desligou uma pessoa de ${db.students.find((s) => s.id === link.studentId)?.name ?? "um aluno"}`);
}

function revert(o: Entity): boolean {
  const keys = (o.schoolEdited ?? []).filter((k) => o.systemData?.[k] !== undefined);
  keys.forEach((k) => setField(o, k, o.systemData![k]!));
  delete o.schoolEdited;
  return keys.length > 0;
}

/** "Voltar a usar os dados do sistema": desfaz o que foi alterado na escola. */
export function revertToSystem(db: DB, a: RegistryActor, target: { studentId: string } | { linkId: string }, at: Date) {
  guard(a);
  if ("studentId" in target) {
    const st = db.students.find((s) => s.id === target.studentId) ?? fail(REG_MSG.notFound);
    if (!revert(st as unknown as Entity)) fail(REG_MSG.noSystemData);
    log(db, a, at, `Cadastro: voltou aos dados do sistema em ${st.name}`);
    return;
  }
  const link = db.studentLinks.find((l) => l.id === target.linkId) ?? fail(REG_MSG.notFound);
  const contact = contactOf(db, link.contactId) ?? fail(REG_MSG.notFound);
  const done = [revert(contact as unknown as Entity), revert(link as unknown as Entity)];
  if (!done.some(Boolean)) fail(REG_MSG.noSystemData);
  db.studentLinks.filter((l) => l.contactId === contact.id).forEach((l) => syncGuardian(db, l.studentId));
  log(db, a, at, "Cadastro: voltou aos dados do sistema em uma pessoa ligada");
}

// ---------- importação ----------

export const IMPORT_COLUMNS = [
  { key: "matricula", label: "Matrícula", aliases: ["matricula", "ra", "codigo do aluno"] },
  { key: "aluno_nome", label: "Nome do aluno", aliases: ["aluno", "nome do aluno", "aluno nome"] },
  { key: "aluno_cpf", label: "CPF do aluno", aliases: ["cpf do aluno", "aluno cpf"] },
  { key: "aluno_nascimento", label: "Nascimento do aluno", aliases: ["nascimento do aluno", "data de nascimento", "aluno nascimento"] },
  { key: "turma", label: "Turma", aliases: ["turma", "classe"] },
  { key: "aluno_email", label: "E-mail do aluno", aliases: ["email do aluno", "aluno email"] },
  { key: "aluno_telefone", label: "Telefone do aluno", aliases: ["telefone do aluno", "aluno telefone"] },
  { key: "cep", label: "CEP", aliases: ["cep"] },
  { key: "logradouro", label: "Rua", aliases: ["logradouro", "rua", "endereco"] },
  { key: "numero", label: "Número", aliases: ["numero", "num"] },
  { key: "complemento", label: "Complemento", aliases: ["complemento"] },
  { key: "bairro", label: "Bairro", aliases: ["bairro"] },
  { key: "cidade", label: "Cidade", aliases: ["cidade", "municipio"] },
  { key: "uf", label: "UF", aliases: ["uf", "estado"] },
  { key: "pessoa_nome", label: "Nome da pessoa", aliases: ["pessoa", "responsavel", "nome do responsavel", "nome da pessoa", "pessoa nome"] },
  { key: "pessoa_cpf", label: "CPF da pessoa", aliases: ["cpf do responsavel", "cpf da pessoa", "pessoa cpf"] },
  { key: "pessoa_nascimento", label: "Nascimento da pessoa", aliases: ["nascimento da pessoa", "pessoa nascimento"] },
  { key: "pessoa_email", label: "E-mail da pessoa", aliases: ["email", "e mail", "email do responsavel", "pessoa email"] },
  { key: "pessoa_whatsapp", label: "WhatsApp da pessoa", aliases: ["whatsapp", "celular", "pessoa whatsapp"] },
  { key: "pessoa_telefone", label: "Telefone da pessoa", aliases: ["telefone", "pessoa telefone"] },
  { key: "relacao", label: "Relação", aliases: ["relacao", "parentesco"] },
  { key: "financeiro", label: "Responsável financeiro", aliases: ["financeiro", "responsavel financeiro"] },
  { key: "academico", label: "Responsável acadêmico", aliases: ["academico", "responsavel academico", "pedagogico"] },
  { key: "legal", label: "Responsável legal", aliases: ["legal", "responsavel legal"] },
  { key: "pode_buscar", label: "Pode buscar", aliases: ["pode buscar", "busca"] },
  { key: "recebe_comunicados", label: "Recebe comunicados", aliases: ["recebe comunicados", "comunicados"] },
  { key: "emergencia", label: "Contato de emergência", aliases: ["emergencia", "contato de emergencia"] },
  { key: "observacao", label: "Observação", aliases: ["observacao", "obs"] },
  { key: "pessoa_cep", label: "CEP da pessoa", aliases: ["pessoa cep", "cep da pessoa", "cep do responsavel"] },
  { key: "pessoa_logradouro", label: "Rua da pessoa", aliases: ["pessoa logradouro", "rua da pessoa", "endereco do responsavel"] },
  { key: "pessoa_numero", label: "Número da pessoa", aliases: ["pessoa numero", "numero da pessoa"] },
  { key: "pessoa_complemento", label: "Complemento da pessoa", aliases: ["pessoa complemento", "complemento da pessoa"] },
  { key: "pessoa_bairro", label: "Bairro da pessoa", aliases: ["pessoa bairro", "bairro da pessoa"] },
  { key: "pessoa_cidade", label: "Cidade da pessoa", aliases: ["pessoa cidade", "cidade da pessoa"] },
  { key: "pessoa_uf", label: "UF da pessoa", aliases: ["pessoa uf", "uf da pessoa"] },
] as const;
export type ImportKey = (typeof IMPORT_COLUMNS)[number]["key"];
/** coluna da planilha (índice) de cada campo; -1 = não usar */
export type ImportMapping = Record<ImportKey, number>;

const headerKey = (h: string) => plainText(String(h ?? "")).replace(/[^a-z0-9]+/g, " ").trim();

/** Sugere a coluna de cada campo pelo título; a pessoa confere e troca na tela. */
export function guessMapping(header: string[]): ImportMapping {
  const keys = header.map(headerKey);
  const out = {} as ImportMapping;
  IMPORT_COLUMNS.forEach((c) => {
    const names = [c.key.replace(/_/g, " "), ...c.aliases];
    out[c.key] = keys.findIndex((h) => names.includes(h));
  });
  return out;
}

/** Lê CSV com vírgula ou ponto e vírgula e aspas. Só no navegador: nada é enviado. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const first = src.split(/\r?\n/)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c));
}

export const toCsv = (rows: string[][]) => rows.map((r) => r.map((c) => (/[",;\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\n");

export const TEMPLATE_HEADER: string[] = IMPORT_COLUMNS.map((c) => c.key);
/** Modelo para baixar: o título das colunas e uma linha de exemplo fictícia. */
export const templateRows = (): string[][] => [
  TEMPLATE_HEADER,
  ["20269001", "Aluno Exemplo da Silva", fictitiousCpf(901), "12/04/2019", "Infantil 4", "", "", "13000-001", "Rua do Exemplo", "100", "", "Centro", "Campinas", "SP", "Pessoa Exemplo da Silva", fictitiousCpf(902), "", "pessoa.exemplo@exemplo.com", "(19) 90000-9001", "", "mãe", "sim", "sim", "sim", "sim", "sim", "sim", ""],
];

export interface ImportProblem {
  line: number;
  message: string;
}
export interface ImportResult {
  summary: ImportSummary;
  problems: ImportProblem[];
}

const yes = (v: string) => ["sim", "s", "x", "1", "true", "yes"].includes(plainText(v));

function runImport(db: DB, rows: string[][], mapping: ImportMapping, seq: number): ImportResult {
  const summary: ImportSummary = { lines: 0, studentsNew: 0, studentsUpdated: 0, contactsNew: 0, contactsUpdated: 0, linksNew: 0, linksUpdated: 0, keptSchoolEdits: 0, problems: 0 };
  const problems: ImportProblem[] = [];
  const touched = { students: new Set<string>(), contacts: new Set<string>(), links: new Set<string>() };
  const created = { students: new Set<string>(), contacts: new Set<string>(), links: new Set<string>() };
  const bad = (line: number, message: string) => problems.push({ line, message });

  rows.forEach((row, i) => {
    const line = i + 2; // linha 1 é o título
    const get = (k: ImportKey) => (mapping[k] >= 0 ? String(row[mapping[k]] ?? "").trim() : "");
    if (!row.some((c) => String(c ?? "").trim())) return;
    summary.lines += 1;

    // ---- aluno: pela matrícula ou pelo CPF, nunca pelo nome
    const enrollment = get("matricula");
    let studentCpf = onlyDigits(get("aluno_cpf"));
    if (studentCpf && !isValidCpf(studentCpf)) { bad(line, "CPF do aluno inválido: ficou de fora."); studentCpf = ""; }
    if (!enrollment && !studentCpf) { bad(line, "Sem matrícula e sem CPF do aluno: a linha não foi usada."); return; }
    const byEnrollment = enrollment ? db.students.find((s) => s.enrollment === enrollment || s.systemData?.["enrollment"] === enrollment) : undefined;
    const byCpf = studentCpf ? db.students.find((s) => s.cpf === studentCpf || s.systemData?.["cpf"] === studentCpf) : undefined;
    if (byEnrollment && byCpf && byEnrollment.id !== byCpf.id) {
      bad(line, "Matrícula e CPF apontam para alunos diferentes: a linha não foi usada.");
      return;
    }
    let st = byEnrollment ?? byCpf;
    const klassName = get("turma");
    const klass = klassName ? db.classes.find((k) => plainText(k.name) === plainText(klassName)) : undefined;
    if (klassName && !klass) bad(line, `Turma "${klassName}" não encontrada.`);
    let birth = "";
    if (get("aluno_nascimento")) {
      birth = dateToIso(get("aluno_nascimento")) ?? "";
      if (!birth) bad(line, "Nascimento do aluno inválido: ficou de fora.");
    }
    let studentEmail = get("aluno_email").toLowerCase();
    if (studentEmail && !isValidEmail(studentEmail)) { bad(line, "E-mail do aluno inválido: ficou de fora."); studentEmail = ""; }
    let cep = onlyDigits(get("cep"));
    if (cep && !isValidCep(cep)) { bad(line, "CEP inválido: ficou de fora."); cep = ""; }

    if (!st) {
      if (!get("aluno_nome") || !klass || !enrollment) { bad(line, "Aluno novo precisa de matrícula, nome e turma: a linha não foi usada."); return; }
      st = { id: `al-imp-${seq}-${db.students.length + 1}`, name: clean(get("aluno_nome")), klassId: klass.id, guardianName: "Responsável não cadastrado", support: false, birthDate: birth || "2020-01-01", distanceBand: null, enrollment };
      db.students.push(st);
      created.students.add(st.id);
    }
    const sTally = { changed: false, kept: 0 };
    importFields(st as unknown as Entity, {
      name: clean(get("aluno_nome")), enrollment, cpf: studentCpf, birthDate: birth, email: studentEmail, phone: onlyDigits(get("aluno_telefone")),
      klassId: klass?.id ?? "",
      "address.cep": cep, "address.street": get("logradouro"), "address.number": get("numero"), "address.complement": get("complemento"),
      "address.district": get("bairro"), "address.city": get("cidade"), "address.state": get("uf").toUpperCase().slice(0, 2),
    }, sTally);
    summary.keptSchoolEdits += sTally.kept;
    if (sTally.changed && !created.students.has(st.id)) touched.students.add(st.id);

    // ---- pessoa (uma linha por par aluno + pessoa); linha só com o aluno também vale
    const personName = clean(get("pessoa_nome"));
    if (!personName) return;
    let personCpf = onlyDigits(get("pessoa_cpf"));
    if (personCpf && !isValidCpf(personCpf)) { bad(line, "CPF da pessoa inválido: ficou de fora."); personCpf = ""; }
    let personEmail = get("pessoa_email").toLowerCase();
    if (personEmail && !isValidEmail(personEmail)) { bad(line, "E-mail da pessoa inválido: ficou de fora."); personEmail = ""; }
    let personBirth = "";
    if (get("pessoa_nascimento")) {
      personBirth = dateToIso(get("pessoa_nascimento")) ?? "";
      if (!personBirth) bad(line, "Nascimento da pessoa inválido: ficou de fora.");
    }
    const ofStudent = db.studentLinks.filter((l) => l.studentId === st!.id).map((l) => l.contactId);
    let contact =
      (personCpf && db.contacts.find((c) => c.cpf === personCpf || c.systemData?.["cpf"] === personCpf)) ||
      (personEmail && db.contacts.find((c) => (c.email === personEmail || c.systemData?.["email"] === personEmail) && (plainText(c.name) === plainText(personName) || plainText(c.systemData?.["name"] ?? "") === plainText(personName)))) ||
      db.contacts.find((c) => ofStudent.includes(c.id) && (plainText(c.name) === plainText(personName) || plainText(c.systemData?.["name"] ?? "") === plainText(personName))) ||
      undefined;
    if (!contact) {
      contact = { id: `ct-imp-${seq}-${db.contacts.length + 1}`, name: personName };
      db.contacts.push(contact);
      created.contacts.add(contact.id);
    }
    const cTally = { changed: false, kept: 0 };
    let personCep = onlyDigits(get("pessoa_cep"));
    if (personCep && !isValidCep(personCep)) { bad(line, "CEP da pessoa inválido: ficou de fora."); personCep = ""; }
    importFields(contact as unknown as Entity, {
      name: personName, cpf: personCpf, birthDate: personBirth, email: personEmail, whatsapp: onlyDigits(get("pessoa_whatsapp")), phone: onlyDigits(get("pessoa_telefone")),
      "address.cep": personCep, "address.street": get("pessoa_logradouro"), "address.number": get("pessoa_numero"), "address.complement": get("pessoa_complemento"),
      "address.district": get("pessoa_bairro"), "address.city": get("pessoa_cidade"), "address.state": get("pessoa_uf").toUpperCase().slice(0,2),
    }, cTally);
    summary.keptSchoolEdits += cTally.kept;
    if (cTally.changed && !created.contacts.has(contact.id)) touched.contacts.add(contact.id);

    let link = db.studentLinks.find((l) => l.studentId === st!.id && l.contactId === contact!.id);
    if (!link) {
      link = { id: `lk-imp-${seq}-${db.studentLinks.length + 1}`, studentId: st.id, contactId: contact.id, relation: "", financial: false, academic: false, legal: false, canPickUp: false, receivesCommunications: false, emergency: false };
      db.studentLinks.push(link);
      created.links.add(link.id);
    }
    const relation = clean(get("relacao")) || link.relation || "responsável";
    const blocked = pickupBlocked(db, st.id, { name: contact.name, relation });
    if (blocked && yes(get("pode_buscar"))) bad(line, "\"Pode buscar\" ficou desligado: há restrição de saída registrada.");
    const flag = (k: ImportKey, off = false) => (mapping[k] >= 0 && get(k) ? (yes(get(k)) && !off ? "sim" : "nao") : "");
    const lTally = { changed: false, kept: 0 };
    importFields(link as unknown as Entity, {
      relation, note: get("observacao").slice(0, NOTE_MAX),
      financial: flag("financeiro"), academic: flag("academico"), legal: flag("legal"), canPickUp: flag("pode_buscar", blocked),
      receivesCommunications: flag("recebe_comunicados"), emergency: flag("emergencia"),
    }, lTally);
    if (blocked) link.canPickUp = false;
    summary.keptSchoolEdits += lTally.kept;
    if (lTally.changed && !created.links.has(link.id)) touched.links.add(link.id);
    syncGuardian(db, st.id);
  });

  summary.studentsNew = created.students.size;
  summary.contactsNew = created.contacts.size;
  summary.linksNew = created.links.size;
  summary.studentsUpdated = touched.students.size;
  summary.contactsUpdated = touched.contacts.size;
  summary.linksUpdated = touched.links.size;
  summary.problems = problems.length;
  return { summary, problems };
}

/** Simulação: roda a importação em uma cópia e devolve o resumo, sem gravar nada. */
export function simulateImport(db: DB, a: RegistryActor, rows: string[][], mapping: ImportMapping): ImportResult {
  guard(a);
  const copy = JSON.parse(JSON.stringify(db)) as DB;
  return runImport(copy, rows, mapping, 0);
}

export function applyImport(db: DB, a: RegistryActor, rows: string[][], mapping: ImportMapping, source: ImportRun["source"], label: string, at: Date): ImportResult {
  guard(a);
  const result = runImport(db, rows, mapping, db.importRuns.length + 1);
  db.importRuns.unshift({ id: `imp-${db.importRuns.length + 1}`, at: stamp(at), by: a.name, source, label, summary: result.summary });
  log(db, a, at, `Cadastro: importou ${result.summary.lines} linha(s) de ${label}`);
  return result;
}

export function importHistory(db: DB, a: RegistryActor): ImportRun[] {
  guard(a);
  return db.importRuns;
}

// planilha de exemplo e "sistema da escola" simulado: só gente fictícia

export const SCHOOL_SYSTEMS = ["TOTVS Educacional RM", "Sponte", "Lyceum"] as const;
export type SchoolSystem = (typeof SCHOOL_SYSTEMS)[number];
export const SYSTEM_NOTE = "Na escola real, a conexão com o sistema é feita junto com a equipe do Kuida. Aqui a busca é simulada, com pessoas fictícias.";

const cpfText = (n: number) => onlyDigits(fictitiousCpf(n));

function row(values: Partial<Record<ImportKey, string>>): string[] {
  return TEMPLATE_HEADER.map((k) => values[k as ImportKey] ?? "");
}

/** Planilha de exemplo: atualiza dois alunos que já existem, traz um aluno novo com pai e mãe e duas linhas com problema. */
export function exampleSheet(db: Pick<DB, "students" | "classes">): string[][] {
  const [a, b] = db.students.filter((s) => s.enrollment);
  const klass = db.classes[0]?.name ?? "";
  return [
    TEMPLATE_HEADER,
    ...(a ? [row({ matricula: a.enrollment!, aluno_telefone: "(19) 90000-7001", pessoa_nome: "Marina Exemplo Duarte", pessoa_cpf: cpfText(7001), pessoa_email: "marina.duarte@exemplo.com", pessoa_whatsapp: "(19) 90000-7002", relacao: "tia", pode_buscar: "sim", emergencia: "sim" })] : []),
    ...(b ? [row({ matricula: b.enrollment!, cep: "13000-702", logradouro: "Rua do Exemplo", numero: "72", bairro: "Centro", cidade: "Campinas", uf: "SP" })] : []),
    row({ matricula: "20267010", aluno_nome: "Téo Exemplo Prado", aluno_cpf: cpfText(7010), aluno_nascimento: "03/02/2021", turma: klass, pessoa_nome: "Lívia Exemplo Prado", pessoa_cpf: cpfText(7011), pessoa_email: "livia.prado@exemplo.com", pessoa_whatsapp: "(19) 90000-7011", relacao: "mãe", academico: "sim", legal: "sim", pode_buscar: "sim", recebe_comunicados: "sim", emergencia: "sim" }),
    row({ matricula: "20267010", pessoa_nome: "Renan Exemplo Prado", pessoa_cpf: cpfText(7012), pessoa_email: "renan.prado@exemplo.com", relacao: "pai", financeiro: "sim", legal: "sim", pode_buscar: "sim", recebe_comunicados: "sim" }),
    row({ aluno_nome: "Sem Matrícula Exemplo", turma: klass, pessoa_nome: "Pessoa Exemplo", relacao: "mãe" }),
    row({ matricula: "20267013", aluno_nome: "Íris Exemplo Luz", aluno_cpf: "111.111.111-11", turma: "Turma que não existe" }),
  ];
}

/** "Simular busca": o que o sistema da escola devolveria. Alunos e responsáveis fictícios. */
export function systemFetchRows(db: Pick<DB, "students" | "classes">, system: SchoolSystem): string[][] {
  const n = SCHOOL_SYSTEMS.indexOf(system) + 1;
  const existing = db.students.filter((s) => s.enrollment).slice(2, 5);
  const klass = db.classes[1]?.name ?? db.classes[0]?.name ?? "";
  return [
    TEMPLATE_HEADER,
    ...existing.map((s, i) => row({ matricula: s.enrollment!, aluno_email: `aluno${n}${i}@exemplo.com`, cep: `13010-${n}0${i}`, logradouro: "Avenida do Sistema", numero: String(100 * n + i), bairro: "Jardim Exemplo", cidade: "Campinas", uf: "SP" })),
    row({ matricula: `2026${n}801`, aluno_nome: `Nina Sistema Rocha ${n}`, aluno_cpf: cpfText(8000 + n * 10), aluno_nascimento: "15/06/2020", turma: klass, pessoa_nome: `Paula Sistema Rocha ${n}`, pessoa_cpf: cpfText(8001 + n * 10), pessoa_email: `paula.rocha${n}@exemplo.com`, pessoa_whatsapp: `(19) 90000-8${n}01`, relacao: "mãe", financeiro: "sim", academico: "sim", legal: "sim", pode_buscar: "sim", recebe_comunicados: "sim", emergencia: "sim" }),
    row({ matricula: `2026${n}802`, aluno_nome: `Davi Sistema Rocha ${n}`, aluno_cpf: cpfText(8002 + n * 10), aluno_nascimento: "20/09/2018", turma: klass, pessoa_nome: `Paula Sistema Rocha ${n}`, pessoa_cpf: cpfText(8001 + n * 10), relacao: "mãe", financeiro: "sim", academico: "sim", legal: "sim", pode_buscar: "sim", recebe_comunicados: "sim", emergencia: "sim" }),
  ];
}

// ---------- dados fictícios e migração ----------

const STREETS = ["Rua das Acácias", "Rua dos Ipês", "Avenida das Palmeiras", "Rua do Jatobá", "Rua das Hortênsias", "Travessa do Sabiá"];
const DISTRICTS = ["Jardim Primavera", "Vila Nova", "Centro", "Parque das Flores"];

/**
 * Monta o cadastro a partir do que já existe: o responsável de cada aluno (guardianName) e as
 * pessoas que a família já contou. Não duplica: mesma pessoa (mesmo nome e contato) em dois
 * irmãos vira uma ficha só. CPFs claramente fictícios (000.000.NNN-DV).
 */
export function seedRegistry(db: DB) {
  db.contacts = [];
  db.studentLinks = [];
  db.importRuns = [];
  const fromFamily = registrySourceRows(db);
  const byKey = new Map<string, Contact>();
  let cpfN = 100;
  const nextCpf = () => cpfText((cpfN += 1));
  const address = (i: number): Address => ({ cep: `1300${i % 10}${String(100 + i).slice(-3)}`, street: STREETS[i % STREETS.length]!, number: String(20 + i * 7), district: DISTRICTS[i % DISTRICTS.length]!, city: "Campinas", state: "SP" });
  const accountOf = (studentId: string, name: string) => db.people.find((p) => p.name === name && p.children.some((c) => c.studentId === studentId));

  db.students.forEach((st, i) => {
    st.enrollment = st.enrollment ?? `2026${String(i + 1).padStart(4, "0")}`;
    // cadastros incompletos de propósito: a cada 9 alunos, um sem CPF; a cada 11, um sem endereço
    if (i % 9 !== 4) st.cpf = st.cpf ?? cpfText(500 + i);
    if (i % 11 !== 6) st.address = st.address ?? address(i);
    if (i % 5 === 0) st.phone = st.phone ?? `199000${String(1000 + i)}`;

    const rows = fromFamily.filter((r) => r.studentId === st.id);
    const legalCount = rows.filter((r) => r.legal).length;
    let legalSeen = 0;
    const people = rows.length
      ? rows.map((r) => {
          const nth = r.legal ? (legalSeen += 1) : 0;
          // com dois responsáveis legais, um cuida da parte financeira e o outro da acadêmica em parte das famílias
          const split = legalCount > 1 && i % 2 === 1;
          return {
            name: r.name, relation: r.relation, whatsapp: onlyDigits(r.whatsapp), email: r.email ?? "",
            financial: r.legal && (split ? nth === 2 : nth === 1), academic: r.legal && (split ? nth === 1 : true), legal: r.legal,
            canPickUp: r.canPickUp, receivesCommunications: r.receivesCommunications, emergency: r.legal ? nth === 1 : !rows.some((x) => x.legal),
          };
        })
      : [{ name: st.guardianName, relation: "responsável", whatsapp: `199001${String(1000 + i)}`, email: "", financial: true, academic: true, legal: true, canPickUp: true, receivesCommunications: true, emergency: true }];

    people.forEach((p, j) => {
      const key = rows.length ? `${p.name}|${p.whatsapp}` : `${st.id}|${p.name}`;
      let contact = byKey.get(key);
      if (!contact) {
        const n = db.contacts.length + 1;
        const account = accountOf(st.id, p.name);
        const guardian = p.financial || p.academic || p.legal;
        contact = {
          id: `ct-${n}`,
          name: p.name,
          ...(guardian && n % 7 !== 3 ? { cpf: nextCpf() } : {}),
          ...(account ? { email: account.email } : p.email ? { email: p.email } : guardian && n % 4 !== 0 ? { email: `responsavel${n}@exemplo.com` } : {}),
          ...(p.whatsapp ? { whatsapp: p.whatsapp } : {}),
          ...(guardian && st.address && n % 3 !== 0 ? { address: st.address } : {}),
        };
        db.contacts.push(contact);
        byKey.set(key, contact);
      }
      attachRegistryPerson(db, st.id, p.name, contact.id);
      const blocked = pickupBlocked(db, st.id, { name: p.name, relation: p.relation });
      db.studentLinks.push({
        id: `lk-${db.studentLinks.length + 1}`, studentId: st.id, contactId: contact.id, relation: p.relation,
        financial: p.financial, academic: p.academic, legal: p.legal, canPickUp: p.canPickUp && !blocked,
        receivesCommunications: p.receivesCommunications, emergency: p.emergency,
        ...(j === 0 && i % 13 === 2 ? { note: "Prefere contato pelo WhatsApp, depois das 18h." } : {}),
      });
    });
  });

  // uma vizinha e uma avó que só buscam: sem CPF nem endereço, porque a escola não precisa
  const extra = (klass: number, pos: number, name: string, relation: string, emergency: boolean) => {
    const st = db.students.filter((s) => s.klassId === db.classes[klass]?.id)[pos];
    if (!st) return;
    const contact: Contact = { id: `ct-${db.contacts.length + 1}`, name, whatsapp: `19900${String(20000 + db.contacts.length)}` };
    db.contacts.push(contact);
    db.studentLinks.push({ id: `lk-${db.studentLinks.length + 1}`, studentId: st.id, contactId: contact.id, relation, financial: false, academic: false, legal: false, canPickUp: true, receivesCommunications: false, emergency, note: relation === "vizinha" ? "Busca às quartas, quando a família avisa." : "Busca quando a mãe trabalha até mais tarde." });
  };
  extra(0, 4, "Dona Zilda Moreira", "vizinha", false);
  extra(3, 5, "Odete Aparecida Lima", "avó", true);

  // tudo isto conta como "veio do sistema da escola": o que for alterado aqui fica marcado
  db.students.forEach((s) => {
    s.systemData = snapshot(s as unknown as Entity, STUDENT_KEYS);
    syncGuardian(db, s.id);
    s.systemData["name"] = s.name;
  });
  db.contacts.forEach((c) => { c.systemData = snapshot(c as unknown as Entity, CONTACT_KEYS); });
  db.studentLinks.forEach((l) => { l.systemData = snapshot(l as unknown as Entity, LINK_KEYS); });
}

/** Estado salvo antes do cadastro: ganha as fichas sem perder nada do que a pessoa lançou. */
export function withRegistryDefaults(db: DB): DB {
  if (!db.contacts || !db.studentLinks) seedRegistry(db);
  db.importRuns = db.importRuns ?? [];
  return db;
}
