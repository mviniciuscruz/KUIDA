// Login de demonstração, perfis por pessoa e Pessoas da escola — regras puras.
// Cada função recebe o DB, quem está agindo e a data; lança um Error em português quando a
// regra não deixa. O store só embrulha com a sessão e a persistência.
//
// Banco real (Supabase, migração 0007):
//   `usuarios`            — um login por pessoa (auth.users + dados da escola)
//   `usuario_perfis`      — os perfis da escola de cada pessoa; o "principal" é o mais forte
//   `responsaveis` e `responsavel_aluno` — a mesma pessoa como família, ligada ao mesmo login
//   `convites` e `convites_familia`      — cadastro só por convite, nunca aberto
// Na demonstração não há autenticação real: a senha é uma só e a sessão fica no estado local.

import { ensureLegalGuardian, legalGuardianAt } from "./familia";
import { moduleForPath, pathAllowed } from "./permissoes";
import type { DB, Invite, Person, PersonChild, PermissionModule, PermissionOverride, Role } from "./types";

export const DEMO_PASSWORD = "kuida-demo";
export const INVITE_DAYS = 7;

/** Do mais forte para o mais fraco. Banco real: função `perfil_principal(usuario)`. */
export const ROLE_ORDER: Role[] = ["direcao", "coordenacao", "professora", "psicologa", "responsavel", "aluno"];

/** Contas que aparecem como atalho na tela de login. */
export const DEMO_EMAILS = [
  "direcao@demo.kuida",
  "coordenacao@demo.kuida",
  "professora@demo.kuida",
  "psicologa@demo.kuida",
  "familia@demo.kuida",
  "familia2@demo.kuida",
  "todos@demo.kuida",
  "aluno@demo.kuida",
  "familia3@demo.kuida",
];

export const PEOPLE_MSG = {
  login: "E-mail ou senha incorretos.",
  notYourRole: "Você só pode usar os seus próprios perfis.",
  noAccess: "Só a direção e a coordenação cuidam das pessoas da escola.",
  onlyDirection: "Só a direção pode fazer isso.",
  onlyDirectionRole: "Só a direção pode dar os perfis de Direção, Coordenação e Psicóloga escolar.",
  self: "Ninguém altera os próprios perfis. Peça a outra pessoa da direção.",
  selfDeactivate: "Ninguém desativa a própria conta.",
  lastDirection: "A escola precisa ter pelo menos uma pessoa na Direção.",
  noRole: "Marque pelo menos um perfil.",
  name: "Escreva o nome da pessoa.",
  email: "Escreva um e-mail válido.",
  whatsapp: "No WhatsApp, use só números, com DDD (10 ou 11 dígitos).",
  klass: "Escolha pelo menos uma turma para a Professora.",
  children: "Escolha pelo menos um aluno para o Responsável.",
  relation: "Escreva o parentesco de cada aluno (por exemplo: mãe, pai, avó).",
  crp: "Informe o CRP da psicóloga.",
  pendingInvite: "Já existe um convite pendente para este e-mail.",
  inviteGone: "Este convite não está mais pendente.",
  inviteExpired: "Este convite expirou. Envie um novo.",
  added: "Esta pessoa já tem acesso; os novos perfis foram acrescentados.",
  sent: "Convite enviado por e-mail e WhatsApp (simulado)",
  headTeacher: "Na demonstração, a professora titular de uma turma não é trocada por aqui.",
} as const;

export interface PeopleActor {
  personId: string;
  role: Role;
}

export interface Session {
  personId: string;
  /** null = entrou, mas ainda não escolheu o perfil ("Entrar como") */
  role: Role | null;
}

export interface PersonInput {
  name: string;
  email: string;
  whatsapp?: string;
  roles: Role[];
  klassIds: string[];
  children: PersonChild[];
  crp?: string;
}

export type RolesInput = Pick<PersonInput, "roles" | "klassIds" | "children" | "crp">;

function fail(msg: string): never {
  throw new Error(msg);
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** Data e hora local, ISO sem fuso: "2026-10-10T08:30". */
function stamp(d: Date) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

export function formatPeopleDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function sortRoles(roles: Role[]): Role[] {
  return ROLE_ORDER.filter((r) => roles.includes(r));
}

/** Banco real: `usuario_perfis.principal` — direção > coordenação > professora. */
export function principalRole(person: Pick<Person, "roles">): Role | null {
  return sortRoles(person.roles)[0] ?? null;
}

export function personById(db: DB, id: string) {
  return db.people.find((p) => p.id === id);
}

function log(db: DB, a: PeopleActor, at: Date, what: string) {
  db.accessLog.unshift({
    id: `log-pes-${at.getTime()}-${db.accessLog.length}`,
    at: stamp(at).replace("T", " "),
    by: personById(db, a.personId)?.name ?? "Escola",
    role: a.role,
    what,
  });
}

// ---------- login e perfil em uso ----------

/**
 * Confere e-mail e senha. O erro é sempre o mesmo, para não revelar qual dos dois errou
 * nem se a conta existe ou foi desativada. Banco real: Supabase Auth (signInWithPassword).
 */
export function authenticate(db: DB, email: string, password: string): Person {
  const person = db.people.find((p) => p.email === normalizeEmail(email));
  if (!person || !person.active || person.roles.length === 0 || password !== DEMO_PASSWORD) fail(PEOPLE_MSG.login);
  return person;
}

/** Sessão logo depois do login: com um perfil só, entra direto; com vários, escolhe. */
export function startSession(person: Person): Session {
  const roles = sortRoles(person.roles);
  return { personId: person.id, role: roles.length === 1 ? (roles[0] ?? null) : null };
}

/** A pessoa só usa os perfis dela. Banco real: checagem em `usuario_perfis` / `responsaveis`. */
export function chooseRole(db: DB, personId: string, role: Role, at: Date, from: Role | null = null): Session {
  const person = personById(db, personId);
  if (!person || !person.active || !person.roles.includes(role)) fail(PEOPLE_MSG.notYourRole);
  log(db, { personId, role }, at, from && from !== role ? `Trocou de perfil: de ${label(from)} para ${label(role)}` : `Entrou como ${label(role)}`);
  return { personId, role };
}

const LABEL: Record<Role, string> = {
  direcao: "Direção",
  coordenacao: "Coordenação",
  professora: "Professora",
  psicologa: "Psicóloga escolar",
  responsavel: "Responsável (família)",
  aluno: "Aluno (ensino médio)",
};
const label = (r: Role) => LABEL[r];

export function logSignOut(db: DB, session: Session, at: Date) {
  if (session.role) log(db, { personId: session.personId, role: session.role }, at, "Saiu do Kuida");
}

export type GatePath = "/login" | "/" | "/familia" | "/voo";

export const isFamilyPath = (pathname: string) => pathname === "/familia" || pathname.startsWith("/familia/");
/** Pouso: o espaço do aluno do ensino médio (Kuida Voo). As telas da equipe ficam em /voo-equipe. */
export const isStudentPath = (pathname: string) => pathname === "/voo" || pathname.startsWith("/voo/");
export const isLoginPath = (pathname: string) => pathname === "/login" || pathname.startsWith("/login/");

/**
 * O perfil em uso pode abrir esta tela? Com o perfil Responsável, nenhuma tela da escola
 * abre — mesmo que a pessoa também seja da direção: ela precisa trocar de perfil.
 * Banco real: as políticas de acesso (RLS) usam o perfil em uso, não o mais forte.
 */
/** O que a matriz de permissões diz agora; sem isso, vale a matriz padrão do perfil em uso. */
export interface GateAccess {
  overrides?: readonly PermissionOverride[];
  /** perfis da pessoa na escola: vale a soma */
  roles?: readonly Role[];
}

export function canOpenPath(role: Role | null, pathname: string, access: GateAccess = {}): boolean {
  if (isLoginPath(pathname)) return true;
  if (!role) return false;
  // o aluno só abre o Pouso, e ninguém mais abre o Pouso do aluno
  if (role === "aluno") return isStudentPath(pathname);
  if (isStudentPath(pathname)) return false;
  if (role === "responsavel") return isFamilyPath(pathname);
  if (isFamilyPath(pathname)) return false;
  // as demais telas seguem a matriz de permissões (soma dos perfis da pessoa na escola)
  const roles = (access.roles?.length ? access.roles : [role]).filter((r) => r !== "responsavel" && r !== "aluno");
  return pathAllowed(access.overrides, roles, pathname);
}

export const homePath = (role: Role): GatePath => (role === "aluno" ? "/voo" : role === "responsavel" ? "/familia" : "/");

/** Para onde mandar a pessoa, ou null quando ela pode ficar onde está. */
export function gateFor(session: Session | null | undefined, pathname: string, access: GateAccess = {}): GatePath | null {
  if (!session || !session.role) return isLoginPath(pathname) ? null : "/login";
  if (isLoginPath(pathname)) return homePath(session.role);
  // Portal da Família e telas da escola nunca se misturam: aí a pessoa é levada à sua tela inicial.
  if (session.role === "responsavel" || session.role === "aluno" || isFamilyPath(pathname) || isStudentPath(pathname)) return canOpenPath(session.role, pathname, access) ? null : homePath(session.role);
  // Tela da escola fechada pela matriz: a pessoa fica onde está e vê o aviso de acesso (accessNotice).
  return null;
}

export interface AccessNotice {
  module: PermissionModule | null;
}

/** Aviso de "sem acesso" para quem trabalha na escola e abriu uma tela que a matriz fecha; null = pode abrir. */
export function accessNotice(session: Session | null | undefined, pathname: string, access: GateAccess = {}): AccessNotice | null {
  if (!session?.role || session.role === "responsavel" || session.role === "aluno" || isLoginPath(pathname) || isFamilyPath(pathname) || isStudentPath(pathname)) return null;
  return canOpenPath(session.role, pathname, access) ? null : { module: moduleForPath(pathname) };
}

// ---------- quem pode o quê ----------

export const canManagePeople = (role: Role) => role === "direcao" || role === "coordenacao";

/** Direção convida qualquer perfil; coordenação só Professora e Responsável. */
export function invitableRoles(role: Role): Role[] {
  // a conta de aluno nasce da matrícula no ensino médio, nunca de um convite
  if (role === "direcao") return ROLE_ORDER.filter((r) => r !== "aluno");
  if (role === "coordenacao") return ["professora", "responsavel"];
  return [];
}

/** Só a direção edita os perfis de quem já existe, e nunca os próprios. */
export const canEditRolesOf = (a: PeopleActor, personId: string) => a.role === "direcao" && a.personId !== personId;

const activeDirectionCount = (db: DB) => db.people.filter((p) => p.active && p.roles.includes("direcao")).length;

function cleanInput(db: DB, input: RolesInput): Required<Pick<RolesInput, "roles" | "klassIds" | "children">> & { crp?: string } {
  const roles = sortRoles(input.roles);
  if (roles.length === 0) fail(PEOPLE_MSG.noRole);
  const klassIds = roles.includes("professora")
    ? db.classes.filter((k) => input.klassIds.includes(k.id)).map((k) => k.id)
    : [];
  if (roles.includes("professora") && klassIds.length === 0) fail(PEOPLE_MSG.klass);
  const children = roles.includes("responsavel")
    ? input.children
        .filter((c, i, all) => all.findIndex((x) => x.studentId === c.studentId) === i)
        .filter((c) => db.students.some((s) => s.id === c.studentId))
        .map((c) => ({ studentId: c.studentId, relation: c.relation.trim() }))
    : [];
  if (roles.includes("responsavel")) {
    if (children.length === 0) fail(PEOPLE_MSG.children);
    if (children.some((c) => c.relation.length < 2 || c.relation.length > 30)) fail(PEOPLE_MSG.relation);
  }
  const crp = input.crp?.trim();
  if (roles.includes("psicologa") && !crp) fail(PEOPLE_MSG.crp);
  return { roles, klassIds, children, ...(roles.includes("psicologa") && crp ? { crp } : {}) };
}

/**
 * Liga a professora às turmas. A demonstração guarda só titular e auxiliar em cada turma;
 * o banco real usa a tabela `turma_professoras`, sem esse limite.
 */
function applyClasses(db: DB, personId: string, klassIds: string[]) {
  db.classes.forEach((k) => {
    const wanted = klassIds.includes(k.id);
    const has = k.teacherId === personId || k.assistantTeacherId === personId;
    if (wanted && !has) {
      if (k.assistantTeacherId) fail(`A turma ${k.name} já tem professora titular e auxiliar. Na demonstração, cada turma aceita até duas.`);
      k.assistantTeacherId = personId;
    }
    if (!wanted && has) {
      if (k.teacherId === personId) fail(PEOPLE_MSG.headTeacher);
      delete k.assistantTeacherId;
    }
  });
}

function checkClassesFree(db: DB, personId: string | null, klassIds: string[]) {
  db.classes.forEach((k) => {
    const has = personId !== null && (k.teacherId === personId || k.assistantTeacherId === personId);
    if (klassIds.includes(k.id) && !has && k.assistantTeacherId) {
      fail(`A turma ${k.name} já tem professora titular e auxiliar. Na demonstração, cada turma aceita até duas.`);
    }
  });
}

function mergeInto(db: DB, person: Person, add: ReturnType<typeof cleanInput>) {
  person.roles = sortRoles([...person.roles, ...add.roles]);
  if (add.roles.includes("professora")) {
    const all = [...new Set([...person.klassIds, ...add.klassIds])];
    applyClasses(db, person.id, all);
    person.klassIds = all;
  }
  add.children.forEach((c) => {
    if (!person.children.some((x) => x.studentId === c.studentId)) person.children.push(c);
  });
  if (add.crp) person.crp = add.crp;
}

/** Quem dá aula precisa existir na lista da equipe usada pelo resto da demonstração. */
function ensureStaffEntry(db: DB, person: Person) {
  const main = principalRole({ roles: person.roles.filter((r) => r !== "responsavel" && r !== "aluno") });
  if (main && !db.teachers.some((t) => t.id === person.id)) db.teachers.push({ id: person.id, name: person.name, role: main });
}

export interface InviteResult {
  outcome: "convite" | "perfis_acrescentados";
  message: string;
  id: string;
}

/**
 * Convida uma pessoa. Se o e-mail já é de alguém cadastrado, não cria outra pessoa:
 * acrescenta os perfis novos à mesma. Banco real: função `convidar_pessoa(...)`.
 */
export function invitePerson(db: DB, a: PeopleActor, input: PersonInput, at: Date): InviteResult {
  const allowed = invitableRoles(a.role);
  if (allowed.length === 0) fail(PEOPLE_MSG.noAccess);
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 3) fail(PEOPLE_MSG.name);
  const email = normalizeEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(PEOPLE_MSG.email);
  const whatsapp = (input.whatsapp ?? "").trim();
  if (whatsapp && !/^\d{10,11}$/.test(whatsapp)) fail(PEOPLE_MSG.whatsapp);
  if (input.roles.length === 0) fail(PEOPLE_MSG.noRole);
  if (input.roles.some((r) => !allowed.includes(r))) fail(PEOPLE_MSG.onlyDirectionRole);
  const clean = cleanInput(db, input);

  const existing = db.people.find((p) => p.email === email);
  if (existing) {
    if (existing.id === a.personId) fail(PEOPLE_MSG.self);
    mergeInto(db, existing, clean);
    ensureStaffEntry(db, existing);
    log(db, a, at, `Acrescentou perfis a ${existing.name}: ${clean.roles.map(label).join(", ")}`);
    return { outcome: "perfis_acrescentados", message: PEOPLE_MSG.added, id: existing.id };
  }
  if (db.invites.some((i) => i.email === email && i.status === "pendente")) fail(PEOPLE_MSG.pendingInvite);
  checkClassesFree(db, null, clean.klassIds);

  const expires = new Date(at.getTime());
  expires.setDate(expires.getDate() + INVITE_DAYS);
  const invite: Invite = {
    id: `conv-pes-${at.getTime()}-${db.invites.length + 1}`,
    name,
    email,
    ...(whatsapp ? { whatsapp } : {}),
    ...clean,
    createdBy: a.personId,
    createdAt: stamp(at),
    expiresAt: stamp(expires),
    status: "pendente",
  };
  db.invites.unshift(invite);
  log(db, a, at, `Convidou ${name} (${clean.roles.map(label).join(", ")})`);
  return { outcome: "convite", message: PEOPLE_MSG.sent, id: invite.id };
}

/** A pessoa aceitou o convite e criou a senha. Na demonstração, é o botão "Simular aceite". */
export function acceptInvite(db: DB, a: PeopleActor, inviteId: string, at: Date): Person {
  if (!canManagePeople(a.role)) fail(PEOPLE_MSG.noAccess);
  const invite = db.invites.find((i) => i.id === inviteId);
  if (!invite || invite.status !== "pendente") fail(PEOPLE_MSG.inviteGone);
  if (invite.expiresAt < stamp(at)) fail(PEOPLE_MSG.inviteExpired);
  let person = db.people.find((p) => p.email === invite.email);
  if (person) {
    mergeInto(db, person, invite);
  } else {
    person = {
      id: `pes-${at.getTime()}-${db.people.length + 1}`,
      name: invite.name,
      email: invite.email,
      ...(invite.whatsapp ? { whatsapp: invite.whatsapp } : {}),
      roles: sortRoles(invite.roles),
      klassIds: [],
      children: invite.children.map((c) => ({ ...c })),
      ...(invite.crp ? { crp: invite.crp } : {}),
      active: true,
      createdAt: stamp(at),
      createdBy: invite.createdBy,
    };
    applyClasses(db, person.id, invite.klassIds);
    person.klassIds = [...invite.klassIds];
    db.people.push(person);
  }
  ensureStaffEntry(db, person);
  invite.status = "aceito";
  log(db, a, at, `Simulou o aceite do convite de ${invite.name}`);
  return person;
}

export function cancelInvite(db: DB, a: PeopleActor, inviteId: string, at: Date) {
  if (!canManagePeople(a.role)) fail(PEOPLE_MSG.noAccess);
  const invite = db.invites.find((i) => i.id === inviteId);
  if (!invite || invite.status !== "pendente") fail(PEOPLE_MSG.inviteGone);
  if (a.role !== "direcao" && invite.createdBy !== a.personId) fail(PEOPLE_MSG.onlyDirection);
  invite.status = "cancelado";
  log(db, a, at, `Cancelou o convite de ${invite.name}`);
}

/**
 * Editar perfis de quem já existe: só a direção, nunca os próprios, e a escola nunca fica
 * sem Direção. Banco real: função `editar_perfis(usuario, perfis)`.
 */
export function editPersonRoles(db: DB, a: PeopleActor, personId: string, input: RolesInput, at: Date) {
  if (a.role !== "direcao") fail(PEOPLE_MSG.onlyDirection);
  if (a.personId === personId) fail(PEOPLE_MSG.self);
  const person = personById(db, personId);
  if (!person) fail("Pessoa não encontrada.");
  const clean = cleanInput(db, input);
  const losesDirection = person.active && person.roles.includes("direcao") && !clean.roles.includes("direcao");
  if (losesDirection && activeDirectionCount(db) <= 1) fail(PEOPLE_MSG.lastDirection);
  if (clean.roles.includes("professora")) applyClasses(db, person.id, clean.klassIds);
  person.roles = clean.roles;
  person.klassIds = clean.klassIds;
  person.children = clean.children;
  if (clean.crp) person.crp = clean.crp;
  else delete person.crp;
  ensureStaffEntry(db, person);
  log(db, a, at, `Editou os perfis de ${person.name}: ${clean.roles.map(label).join(", ")}`);
}

/** Desativar: a pessoa não entra mais. Só a direção, e ninguém se desativa. */
export function setPersonActive(db: DB, a: PeopleActor, personId: string, active: boolean, at: Date) {
  if (a.role !== "direcao") fail(PEOPLE_MSG.onlyDirection);
  if (a.personId === personId) fail(PEOPLE_MSG.selfDeactivate);
  const person = personById(db, personId);
  if (!person) fail("Pessoa não encontrada.");
  if (!active && person.active && person.roles.includes("direcao") && activeDirectionCount(db) <= 1) fail(PEOPLE_MSG.lastDirection);
  person.active = active;
  log(db, a, at, `${active ? "Reativou" : "Desativou"} a conta de ${person.name}`);
}

// ---------- lista da tela Pessoas ----------

export interface PeopleRow {
  kind: "pessoa" | "convite";
  id: string;
  name: string;
  email: string;
  whatsapp?: string;
  roles: Role[];
  klassIds: string[];
  klassNames: string[];
  children: (PersonChild & { name: string })[];
  crp?: string;
  status: "ativa" | "desativada" | "convite_pendente";
  expiresAt?: string;
  isSelf: boolean;
  canEditRoles: boolean;
  canDeactivate: boolean;
}

export interface PeopleFilters {
  search?: string;
  role?: Role | "todos";
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Banco real: SELECT em `usuarios` + `usuario_perfis` + `convites` (RLS: direção e coordenação). */
export function peopleRows(db: DB, a: PeopleActor, filters: PeopleFilters = {}): PeopleRow[] {
  if (!canManagePeople(a.role)) fail(PEOPLE_MSG.noAccess);
  const klassNames = (ids: string[]) => db.classes.filter((k) => ids.includes(k.id)).map((k) => k.name);
  const kids = (children: PersonChild[]) =>
    children.map((c) => ({ ...c, name: db.students.find((s) => s.id === c.studentId)?.name ?? "Aluno" }));
  const rows: PeopleRow[] = [
    ...db.invites
      .filter((i) => i.status === "pendente")
      .map((i): PeopleRow => ({
        kind: "convite",
        id: i.id,
        name: i.name,
        email: i.email,
        ...(i.whatsapp ? { whatsapp: i.whatsapp } : {}),
        roles: sortRoles(i.roles),
        klassIds: i.klassIds,
        klassNames: klassNames(i.klassIds),
        children: kids(i.children),
        ...(i.crp ? { crp: i.crp } : {}),
        status: "convite_pendente",
        expiresAt: i.expiresAt,
        isSelf: false,
        canEditRoles: false,
        canDeactivate: false,
      })),
    ...db.people.map((p): PeopleRow => ({
      kind: "pessoa",
      id: p.id,
      name: p.name,
      email: p.email,
      ...(p.whatsapp ? { whatsapp: p.whatsapp } : {}),
      roles: sortRoles(p.roles),
      klassIds: p.klassIds,
      klassNames: klassNames(p.klassIds),
      children: kids(p.children),
      ...(p.crp ? { crp: p.crp } : {}),
      status: p.active ? "ativa" : "desativada",
      isSelf: p.id === a.personId,
      canEditRoles: canEditRolesOf(a, p.id),
      canDeactivate: a.role === "direcao" && p.id !== a.personId,
    })),
  ];
  const q = plain(filters.search?.trim() ?? "");
  const role = filters.role && filters.role !== "todos" ? filters.role : null;
  return rows.filter((r) => (!q || plain(r.name).includes(q)) && (!role || r.roles.includes(role)));
}

/** Contas de demonstração, na ordem da tela de login. */
export function demoAccounts(db: DB): Person[] {
  return DEMO_EMAILS.flatMap((email) => db.people.filter((p) => p.email === email && p.active));
}

// ---------- dados fictícios ----------

const SEED_AT = "2026-07-01T08:00";

/**
 * Reaproveita as pessoas que já existem no seed (equipe e psicóloga) e cria os responsáveis.
 * Alunos escolhidos por turma e posição, porque os nomes do seed mudam a cada sorteio.
 */
export function buildPeopleSeed(db: DB): Person[] {
  const inKlass = (klass: number, pos: number) => db.students.filter((s) => s.klassId === db.classes[klass]?.id)[pos];
  const surname = (name: string) => name.split(" ").slice(-1)[0] ?? "";
  const emailOf = (name: string) => `${plain(name).replace(/[^a-z ]/g, "").trim().replace(/\s+/g, ".")}@demo.kuida`;
  const base = { active: true, createdAt: SEED_AT, createdBy: "dir-1", klassIds: [] as string[], children: [] as PersonChild[] };
  const people: Person[] = [];

  const ALL_ROLES_ID = "prof-6";
  db.teachers.forEach((t) => {
    if (t.role === "psicologa") {
      people.push({ ...base, id: t.id, name: t.name, email: "psicologa@demo.kuida", roles: ["psicologa"], crp: db.psychologist.crp });
      return;
    }
    const klassIds = db.classes.filter((k) => k.teacherId === t.id || k.assistantTeacherId === t.id).map((k) => k.id);
    const email =
      t.role === "direcao" ? "direcao@demo.kuida"
      : t.role === "coordenacao" ? "coordenacao@demo.kuida"
      : t.id === "prof-2" ? "professora@demo.kuida"
      : t.id === ALL_ROLES_ID ? "todos@demo.kuida"
      : emailOf(t.name);
    people.push({
      ...base,
      id: t.id,
      name: t.name,
      email,
      roles: t.id === ALL_ROLES_ID ? ["direcao", "coordenacao", "professora"] : [t.role],
      klassIds: t.role === "professora" ? klassIds : [],
    });
  });

  // responsável de 1 aluno do Infantil 4 (com família, chamada e reunião no seed)
  const only = inKlass(1, 1);
  const onlyGuardian = only && legalGuardianAt(db, only.id, 0);
  if (only && onlyGuardian) {
    people.push({
      ...base,
      id: "pes-familia-1",
      name: onlyGuardian.name,
      email: "familia@demo.kuida",
      whatsapp: "19900000201",
      roles: ["responsavel"],
      children: [{ studentId: only.id, relation: onlyGuardian.relation }],
    });
  }

  // responsável de 2 irmãos em turmas diferentes (1º e 2º ano)
  const older = inKlass(4, 2);
  const younger = inKlass(3, 2);
  if (older && younger) {
    const name = `Cláudia ${surname(older.name)}`;
    [older, younger].forEach((st) => ensureLegalGuardian(db, st.id, { name, relation: "mãe", howChildCalls: "mamãe", whatsapp: "(19) 90000-0202" }));
    people.push({
      ...base,
      id: "pes-familia-2",
      name,
      email: "familia2@demo.kuida",
      whatsapp: "19900000202",
      roles: ["responsavel"],
      children: [younger, older].map((st) => ({ studentId: st.id, relation: "mãe" })),
    });
  }

  // uma pessoa com todos os perfis: dá aula em uma turma e é mãe de um aluno de outra
  const all = people.find((p) => p.id === ALL_ROLES_ID);
  const child = inKlass(2, 3);
  if (all && child) {
    ensureLegalGuardian(db, child.id, { name: all.name, relation: "mãe", howChildCalls: "mamãe", whatsapp: "(19) 90000-0203" });
    all.roles = ["direcao", "coordenacao", "professora", "responsavel"];
    all.children = [{ studentId: child.id, relation: "mãe" }];
    all.whatsapp = "19900000203";
  }
  return people;
}

/** Dados salvos antes deste módulo ganham as pessoas e os convites, sem perder o resto. */
export function withPeopleDefaults(db: DB): DB {
  if (!db.people) db.people = buildPeopleSeed(db);
  if (!db.invites) db.invites = [];
  return db;
}
