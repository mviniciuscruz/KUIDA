// Convites em lote — regras puras. Reaproveita invitePerson (pessoas.ts): as mesmas regras de
// quem convida quem valem aqui, linha por linha. O envio é simulado na demonstração.
// Banco real: função `convidar_em_lote(linhas)` que chama `convidar_pessoa` para cada uma.
import { canManageRegistry, plainText } from "./cadastro";
import { isValidEmail, onlyDigits } from "./cpf";
import { invitableRoles, invitePerson, normalizeEmail, PEOPLE_MSG, type PeopleActor } from "./pessoas";
import type { DB, Role } from "./types";

export type BatchStatus = "enviado" | "ja_tem_acesso" | "ja_convidado" | "falta_email" | "erro";
export const BATCH_STATUS_LABEL: Record<BatchStatus, string> = {
  enviado: "Enviado",
  ja_tem_acesso: "Já tem acesso",
  ja_convidado: "Já convidado",
  falta_email: "Falta o e-mail",
  erro: "Não enviado",
};
export const BATCH_MSG = {
  noAccess: "Os convites em lote são só para a direção e a coordenação.",
  noEnrollment: "Matrícula não encontrada.",
  email: "E-mail inválido.",
  role: "Perfil não reconhecido. Use Professora, Coordenação, Direção ou Psicóloga.",
  empty: "Não há linhas para enviar.",
  simulated: "Envio simulado",
} as const;

export interface FamilyBatchRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  relation: string;
  /** caminho "lista": a matrícula do aluno; caminho "turma": já vem com os alunos */
  enrollment?: string;
  studentIds?: string[];
  /** para mostrar na conferência */
  children?: string;
}

export interface TeamBatchRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  /** turma em que dá aula, quando o perfil é Professora */
  klassId?: string;
  /** número fictício de demonstração, para o perfil Psicóloga */
  crp?: string;
}

export interface BatchResult {
  id: string;
  name: string;
  email: string;
  status: BatchStatus;
  detail?: string;
}

function guard(a: PeopleActor) {
  if (!canManageRegistry(a.role)) throw new Error(BATCH_MSG.noAccess);
}

const hasFamilyAccess = (db: DB, email: string, studentIds: string[]) => {
  const p = db.people.find((x) => x.email === email && x.active && x.roles.includes("responsavel"));
  return !!p && studentIds.every((id) => p.children.some((c) => c.studentId === id));
};
const pendingInvite = (db: DB, email: string) => db.invites.some((i) => i.email === email && i.status === "pendente");

/**
 * Responsáveis já cadastrados de uma turma: financeiro, acadêmico ou legal, ainda sem acesso.
 * Uma linha por pessoa, com todos os filhos dela — quem tem dois filhos recebe um convite só.
 */
export function classGuardianRows(db: DB, a: PeopleActor, klassId: string): FamilyBatchRow[] {
  guard(a);
  const inClass = new Set(db.students.filter((s) => s.klassId === klassId).map((s) => s.id));
  const guardian = db.studentLinks.filter((l) => !l.endedAt && (l.financial || l.academic || l.legal));
  const contactIds = [...new Set(guardian.filter((l) => inClass.has(l.studentId)).map((l) => l.contactId))];
  return contactIds.flatMap((id): FamilyBatchRow[] => {
    const c = db.contacts.find((x) => x.id === id);
    if (!c) return [];
    const links = guardian.filter((l) => l.contactId === id);
    const studentIds = links.map((l) => l.studentId);
    const email = normalizeEmail(c.email ?? "");
    if (!email || hasFamilyAccess(db, email, studentIds)) return [];
    return [{
      id: `t-${id}`,
      name: c.name,
      email,
      phone: c.whatsapp ?? c.phone ?? "",
      relation: links[0]?.relation ?? "responsável",
      studentIds,
      children: studentIds.map((sid) => db.students.find((s) => s.id === sid)?.name ?? "").filter(Boolean).join(", "),
    }];
  }).sort((x, y) => x.name.localeCompare(y.name, "pt-BR"));
}

const cells = (text: string) =>
  text.split(/\r?\n/).map((l) => l.split(/\t|;|,/).map((c) => c.trim())).filter((r) => r.some((c) => c));
const isHeader = (r: string[]) => plainText(r[0] ?? "") === "nome";

/** Lista colada ou enviada: nome, e-mail, telefone, matrícula, relação. */
export function parseFamilyList(text: string): FamilyBatchRow[] {
  return cells(text).filter((r) => !isHeader(r)).map((r, i) => ({ id: `f-${i + 1}`, name: r[0] ?? "", email: (r[1] ?? "").toLowerCase(), phone: onlyDigits(r[2]), enrollment: r[3] ?? "", relation: r[4] || "responsável" }));
}

/** Lista da equipe: nome, e-mail, telefone, perfil. */
export function parseTeamList(text: string): TeamBatchRow[] {
  return cells(text).filter((r) => !isHeader(r)).map((r, i) => ({ id: `e-${i + 1}`, name: r[0] ?? "", email: (r[1] ?? "").toLowerCase(), phone: onlyDigits(r[2]), role: r[3] || "Professora" }));
}

const ROLE_WORDS: [string, Role][] = [["prof", "professora"], ["coord", "coordenacao"], ["dire", "direcao"], ["psic", "psicologa"]];
export const roleFromText = (text: string): Role | null => ROLE_WORDS.find(([w]) => plainText(text).startsWith(w))?.[1] ?? null;

const message = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível enviar.");
const phoneOf = (v: string) => (/^\d{10,11}$/.test(onlyDigits(v)) ? { whatsapp: onlyDigits(v) } : {});

/** Envia os convites da família. Linhas com o mesmo e-mail viram um convite só, com todos os filhos. */
export function sendFamilyBatch(db: DB, a: PeopleActor, rows: FamilyBatchRow[], at: Date): BatchResult[] {
  guard(a);
  if (!rows.length) throw new Error(BATCH_MSG.empty);
  const out = new Map<string, BatchResult>();
  const set = (r: FamilyBatchRow, status: BatchStatus, detail?: string) => out.set(r.id, { id: r.id, name: r.name, email: r.email, status, ...(detail ? { detail } : {}) });
  const groups = new Map<string, { rows: FamilyBatchRow[]; children: { studentId: string; relation: string }[] }>();

  rows.forEach((r) => {
    const email = normalizeEmail(r.email);
    if (!email) { set(r, "falta_email"); return; }
    if (!isValidEmail(email)) { set(r, "erro", BATCH_MSG.email); return; }
    const ids = r.studentIds ?? db.students.filter((s) => !!r.enrollment && s.enrollment === r.enrollment.trim()).map((s) => s.id);
    if (!ids.length) { set(r, "erro", BATCH_MSG.noEnrollment); return; }
    const g = groups.get(email) ?? { rows: [], children: [] };
    g.rows.push(r);
    ids.forEach((studentId) => {
      if (!g.children.some((c) => c.studentId === studentId)) g.children.push({ studentId, relation: (r.relation || "responsável").slice(0, 30) });
    });
    groups.set(email, g);
  });

  groups.forEach((g, email) => {
    const first = g.rows[0]!;
    const all = (status: BatchStatus, detail?: string) => g.rows.forEach((r, i) => set(r, status, i > 0 && status === "enviado" ? "No mesmo convite da linha acima" : detail));
    if (hasFamilyAccess(db, email, g.children.map((c) => c.studentId))) { all("ja_tem_acesso"); return; }
    if (pendingInvite(db, email)) { all("ja_convidado"); return; }
    try {
      const res = invitePerson(db, a, { name: first.name, email, ...phoneOf(first.phone), roles: ["responsavel"], klassIds: [], children: g.children }, at);
      all("enviado", res.outcome === "perfis_acrescentados" ? "A pessoa já tinha conta: o acesso aos filhos foi acrescentado" : g.children.length > 1 ? `Um convite só, com ${g.children.length} filhos` : undefined);
    } catch (e) {
      all("erro", message(e));
    }
  });
  return rows.map((r) => out.get(r.id)!);
}

/** Envia os convites da equipe. A coordenação só convida professoras. */
export function sendTeamBatch(db: DB, a: PeopleActor, rows: TeamBatchRow[], at: Date): BatchResult[] {
  guard(a);
  if (!rows.length) throw new Error(BATCH_MSG.empty);
  const allowed = invitableRoles(a.role);
  return rows.map((r): BatchResult => {
    const base = { id: r.id, name: r.name, email: r.email };
    const email = normalizeEmail(r.email);
    if (!email) return { ...base, status: "falta_email" };
    const role = roleFromText(r.role);
    if (!role) return { ...base, status: "erro", detail: BATCH_MSG.role };
    if (!allowed.includes(role) || (a.role === "coordenacao" && role !== "professora")) return { ...base, status: "erro", detail: PEOPLE_MSG.onlyDirectionRole };
    const existing = db.people.find((p) => p.email === email);
    if (existing?.active && existing.roles.includes(role)) return { ...base, status: "ja_tem_acesso" };
    if (pendingInvite(db, email)) return { ...base, status: "ja_convidado" };
    try {
      invitePerson(db, a, { name: r.name, email, ...phoneOf(r.phone), roles: [role], klassIds: r.klassId ? [r.klassId] : [], children: [], ...(role === "psicologa" ? { crp: r.crp?.trim() || "06/000000" } : {}) }, at);
      return { ...base, status: "enviado" };
    } catch (e) {
      return { ...base, status: "erro", detail: message(e) };
    }
  });
}

export const batchTally = (results: BatchResult[]) =>
  (Object.keys(BATCH_STATUS_LABEL) as BatchStatus[]).map((s) => ({ status: s, label: BATCH_STATUS_LABEL[s], count: results.filter((r) => r.status === s).length })).filter((x) => x.count > 0);
