import { describe, expect, it } from "vitest";
import {
  DEMO_EMAILS,
  DEMO_PASSWORD,
  PEOPLE_MSG as MSG,
  acceptInvite,
  authenticate,
  canOpenPath,
  chooseRole,
  editPersonRoles,
  gateFor,
  invitePerson,
  peopleRows,
  principalRole,
  setPersonActive,
  startSession,
  type PeopleActor,
  type PersonInput,
} from "@/data/pessoas";
import { legalGuardianAt } from "@/data/familia";
import { buildSeed } from "@/data/seed";
import { visibleStudents } from "@/data/store";
import type { DB, Person } from "@/data/types";

const AT = new Date(2026, 9, 10, 9, 0);
const fresh = () => buildSeed();
const byEmail = (db: DB, email: string): Person => db.people.find((p) => p.email === email)!;
const direction = (db: DB): PeopleActor => ({ personId: byEmail(db, "direcao@demo.kuida").id, role: "direcao" });
const coordination = (db: DB): PeopleActor => ({ personId: byEmail(db, "coordenacao@demo.kuida").id, role: "coordenacao" });
const input = (db: DB, patch: Partial<PersonInput> = {}): PersonInput => ({
  name: "Joana Teste",
  email: "joana@exemplo.com",
  whatsapp: "19912345678",
  roles: ["responsavel"],
  klassIds: [],
  children: [{ studentId: db.students[0]!.id, relation: "mãe" }],
  ...patch,
});

describe("contas de demonstração", () => {
  const db = fresh();

  it("existem as 7 contas, cada uma com os perfis pedidos", () => {
    const roles = Object.fromEntries(DEMO_EMAILS.map((e) => [e, byEmail(db, e).roles]));
    expect(roles).toEqual({
      "direcao@demo.kuida": ["direcao"],
      "coordenacao@demo.kuida": ["coordenacao"],
      "professora@demo.kuida": ["professora"],
      "psicologa@demo.kuida": ["psicologa"],
      "familia@demo.kuida": ["responsavel"],
      "familia2@demo.kuida": ["responsavel"],
      "todos@demo.kuida": ["direcao", "coordenacao", "professora", "responsavel"],
    });
  });

  it("a família de 1 aluno é do Infantil 4 e o nome bate com um responsável legal da Família da criança", () => {
    const p = byEmail(db, "familia@demo.kuida");
    expect(p.children).toHaveLength(1);
    const st = db.students.find((s) => s.id === p.children[0]!.studentId)!;
    expect(db.classes.find((k) => k.id === st.klassId)!.name).toBe("Infantil 4");
    expect(legalGuardianAt(db, st.id, 0)?.name).toBe(p.name);
    expect(db.meetings.some((m) => m.studentId === st.id)).toBe(true);
    expect(db.attendance.some((m) => m.studentId === st.id)).toBe(true);
  });

  it("a família de 2 irmãos tem filhos em turmas diferentes e está na Família da criança dos dois", () => {
    const p = byEmail(db, "familia2@demo.kuida");
    const kids = p.children.map((c) => db.students.find((s) => s.id === c.studentId)!);
    expect(kids).toHaveLength(2);
    expect(kids[0]!.klassId).not.toBe(kids[1]!.klassId);
    kids.forEach((k) => expect(legalGuardianAt(db, k.id, 0)?.name).toBe(p.name));
  });

  it("quem tem todos os perfis dá aula em uma turma e é mãe de um aluno de outra; o principal é Direção", () => {
    const p = byEmail(db, "todos@demo.kuida");
    expect(p.klassIds).toHaveLength(1);
    const child = db.students.find((s) => s.id === p.children[0]!.studentId)!;
    expect(p.klassIds).not.toContain(child.klassId);
    expect(principalRole(p)).toBe("direcao");
    expect(p.roles).not.toContain("psicologa");
  });
});

describe("login", () => {
  const db = fresh();

  it("senha errada não entra, e a mensagem não diz qual dos dois errou", () => {
    expect(() => authenticate(db, "direcao@demo.kuida", "errada")).toThrow(MSG.login);
    expect(() => authenticate(db, "ninguem@demo.kuida", DEMO_PASSWORD)).toThrow(MSG.login);
    expect(() => authenticate(db, "direcao@demo.kuida", "")).toThrow(MSG.login);
  });

  it("e-mail e senha certos entram; com um perfil só, entra direto", () => {
    const p = authenticate(db, " Direcao@Demo.Kuida ", DEMO_PASSWORD);
    expect(startSession(p)).toEqual({ personId: p.id, role: "direcao" });
  });

  it("conta com vários perfis precisa escolher, e pode escolher qualquer um dos dela", () => {
    const d = fresh();
    const p = authenticate(d, "todos@demo.kuida", DEMO_PASSWORD);
    expect(startSession(p).role).toBeNull();
    expect(gateFor(startSession(p), "/")).toBe("/login");
    p.roles.forEach((r) => expect(chooseRole(d, p.id, r, AT)).toEqual({ personId: p.id, role: r }));
  });

  it("sem login, qualquer rota leva para /login", () => {
    ["/", "/alunos", "/pessoas", "/familia", "/radar"].forEach((path) => expect(gateFor(null, path)).toBe("/login"));
    expect(gateFor(null, "/login")).toBeNull();
  });

  it("pessoa desativada não entra mais", () => {
    const d = fresh();
    setPersonActive(d, direction(d), byEmail(d, "professora@demo.kuida").id, false, AT);
    expect(() => authenticate(d, "professora@demo.kuida", DEMO_PASSWORD)).toThrow(MSG.login);
  });
});

describe("perfil em uso", () => {
  it("a pessoa só troca para os próprios perfis", () => {
    const db = fresh();
    const prof = byEmail(db, "professora@demo.kuida");
    expect(() => chooseRole(db, prof.id, "direcao", AT)).toThrow(MSG.notYourRole);
    expect(() => chooseRole(db, prof.id, "responsavel", AT)).toThrow(MSG.notYourRole);
    const all = byEmail(db, "todos@demo.kuida");
    expect(() => chooseRole(db, all.id, "psicologa", AT)).toThrow(MSG.notYourRole);
  });

  it("a troca de perfil vai para o histórico de acessos", () => {
    const db = fresh();
    const all = byEmail(db, "todos@demo.kuida");
    chooseRole(db, all.id, "responsavel", AT, "direcao");
    expect(db.accessLog[0]).toMatchObject({ by: all.name, role: "responsavel" });
    expect(db.accessLog[0]!.what).toContain("Trocou de perfil");
  });

  it("com o perfil Responsável não acessa telas da escola, mesmo sendo também da direção", () => {
    const db = fresh();
    const all = byEmail(db, "todos@demo.kuida");
    const session = chooseRole(db, all.id, "responsavel", AT);
    ["/", "/alunos", "/alunos/al-1", "/pessoas", "/radar", "/configuracoes", "/reunioes"].forEach((path) => {
      expect(canOpenPath("responsavel", path)).toBe(false);
      expect(gateFor(session, path)).toBe("/familia");
    });
    expect(gateFor(session, "/familia")).toBeNull();
    // nem os dados: com esse perfil, a camada de dados não devolve nenhum aluno da escola
    expect(visibleStudents({ db, role: "responsavel", currentTeacherId: all.id, session })).toEqual([]);
    expect(() => peopleRows(db, { personId: all.id, role: "responsavel" })).toThrow(MSG.noAccess);
  });

  it("os perfis da escola não abrem o Portal da Família", () => {
    expect(canOpenPath("direcao", "/familia")).toBe(false);
    expect(gateFor({ personId: "dir-1", role: "direcao" }, "/familia")).toBe("/");
    expect(gateFor({ personId: "dir-1", role: "direcao" }, "/alunos")).toBeNull();
  });
});

describe("Pessoas da escola — convites", () => {
  it("coordenação não convida Direção, Coordenação nem Psicóloga", () => {
    const db = fresh();
    (["direcao", "coordenacao", "psicologa"] as const).forEach((r) =>
      expect(() => invitePerson(db, coordination(db), input(db, { roles: [r], crp: "06/123456" }), AT)).toThrow(MSG.onlyDirectionRole),
    );
    expect(() => invitePerson(db, coordination(db), input(db, { roles: ["responsavel", "direcao"] }), AT)).toThrow(MSG.onlyDirectionRole);
    expect(db.invites).toHaveLength(0);
  });

  it("coordenação convida Professora e Responsável; direção convida qualquer perfil", () => {
    const db = fresh();
    const r = invitePerson(db, coordination(db), input(db, { roles: ["professora", "responsavel"], klassIds: ["turma-3"] }), AT);
    expect(r).toMatchObject({ outcome: "convite", message: MSG.sent });
    expect(db.invites[0]).toMatchObject({ status: "pendente", expiresAt: "2026-10-17T09:00" });
    invitePerson(db, direction(db), input(db, { email: "psi@exemplo.com", roles: ["psicologa", "direcao", "coordenacao"], crp: "06/123456" }), AT);
    expect(db.invites).toHaveLength(2);
  });

  it("professora, psicóloga e responsável não convidam ninguém", () => {
    const db = fresh();
    (["professora", "psicologa", "responsavel"] as const).forEach((role) =>
      expect(() => invitePerson(db, { personId: "prof-2", role }, input(db), AT)).toThrow(MSG.noAccess),
    );
  });

  it("convite sem perfil é recusado", () => {
    const db = fresh();
    expect(() => invitePerson(db, direction(db), input(db, { roles: [] }), AT)).toThrow(MSG.noRole);
  });

  it("cada perfil pede o seu dado: turma, aluno com parentesco, CRP; WhatsApp só com números", () => {
    const db = fresh();
    const d = direction(db);
    expect(() => invitePerson(db, d, input(db, { roles: ["professora"] }), AT)).toThrow(MSG.klass);
    expect(() => invitePerson(db, d, input(db, { children: [] }), AT)).toThrow(MSG.children);
    expect(() => invitePerson(db, d, input(db, { children: [{ studentId: db.students[0]!.id, relation: "" }] }), AT)).toThrow(MSG.relation);
    expect(() => invitePerson(db, d, input(db, { roles: ["psicologa"] }), AT)).toThrow(MSG.crp);
    expect(() => invitePerson(db, d, input(db, { whatsapp: "(19) 91234-5678" }), AT)).toThrow(MSG.whatsapp);
  });

  it("e-mail que já existe acrescenta os perfis à mesma pessoa em vez de duplicar", () => {
    const db = fresh();
    const before = db.people.length;
    const prof = byEmail(db, "professora@demo.kuida");
    const r = invitePerson(db, coordination(db), input(db, { email: "PROFESSORA@demo.kuida", name: "Outro Nome" }), AT);
    expect(r).toMatchObject({ outcome: "perfis_acrescentados", message: MSG.added, id: prof.id });
    expect(db.people).toHaveLength(before);
    expect(db.invites).toHaveLength(0);
    const after = byEmail(db, "professora@demo.kuida");
    expect(after.roles).toEqual(["professora", "responsavel"]);
    expect(after.name).toBe(prof.name);
    expect(after.children).toEqual([{ studentId: db.students[0]!.id, relation: "mãe" }]);
  });

  it("simular aceite cria a pessoa, que passa a entrar; o convite deixa de estar pendente", () => {
    const db = fresh();
    const r = invitePerson(db, direction(db), input(db), AT);
    expect(peopleRows(db, direction(db)).find((x) => x.id === r.id)?.status).toBe("convite_pendente");
    expect(() => authenticate(db, "joana@exemplo.com", DEMO_PASSWORD)).toThrow(MSG.login);
    acceptInvite(db, direction(db), r.id, AT);
    expect(authenticate(db, "joana@exemplo.com", DEMO_PASSWORD).roles).toEqual(["responsavel"]);
    expect(() => acceptInvite(db, direction(db), r.id, AT)).toThrow(MSG.inviteGone);
  });

  it("convite vencido (7 dias) não é aceito", () => {
    const db = fresh();
    const r = invitePerson(db, direction(db), input(db), AT);
    expect(() => acceptInvite(db, direction(db), r.id, new Date(2026, 9, 18, 9, 0))).toThrow(MSG.inviteExpired);
  });
});

describe("Pessoas da escola — editar perfis e desativar", () => {
  it("ninguém edita os próprios perfis", () => {
    const db = fresh();
    const d = direction(db);
    expect(() => editPersonRoles(db, d, d.personId, { roles: ["direcao", "coordenacao"], klassIds: [], children: [] }, AT)).toThrow(MSG.self);
    // nem pelo convite com o próprio e-mail
    expect(() => invitePerson(db, coordination(db), input(db, { email: "coordenacao@demo.kuida" }), AT)).toThrow(MSG.self);
    const me = peopleRows(db, d).find((r) => r.id === d.personId)!;
    expect(me).toMatchObject({ isSelf: true, canEditRoles: false, canDeactivate: false });
  });

  it("só a direção edita os perfis de quem já existe", () => {
    const db = fresh();
    const prof = byEmail(db, "professora@demo.kuida");
    expect(() => editPersonRoles(db, coordination(db), prof.id, { roles: ["professora"], klassIds: prof.klassIds, children: [] }, AT)).toThrow(MSG.onlyDirection);
    expect(peopleRows(db, coordination(db)).every((r) => !r.canEditRoles && !r.canDeactivate)).toBe(true);
    editPersonRoles(db, direction(db), prof.id, { roles: ["professora", "coordenacao"], klassIds: prof.klassIds, children: [] }, AT);
    expect(byEmail(db, "professora@demo.kuida").roles).toEqual(["coordenacao", "professora"]);
  });

  it("não remove a última Direção", () => {
    const db = fresh();
    const all = byEmail(db, "todos@demo.kuida");
    const d = direction(db);
    const allAsDirection: PeopleActor = { personId: all.id, role: "direcao" };
    // há duas pessoas na direção: uma pode sair
    editPersonRoles(db, d, all.id, { roles: ["coordenacao", "professora"], klassIds: all.klassIds, children: [] }, AT);
    // agora só resta uma: nem editar perfis nem desativar tiram a última
    const other = byEmail(db, "coordenacao@demo.kuida");
    editPersonRoles(db, d, other.id, { roles: ["direcao", "coordenacao"], klassIds: [], children: [] }, AT);
    const otherAsDirection: PeopleActor = { personId: other.id, role: "direcao" };
    setPersonActive(db, d, other.id, false, AT);
    expect(() => editPersonRoles(db, allAsDirection, d.personId, { roles: ["coordenacao"], klassIds: [], children: [] }, AT)).toThrow(MSG.lastDirection);
    expect(() => setPersonActive(db, otherAsDirection, d.personId, false, AT)).toThrow(MSG.lastDirection);
    expect(byEmail(db, "direcao@demo.kuida")).toMatchObject({ active: true, roles: ["direcao"] });
  });

  it("perfis editados não podem ficar vazios", () => {
    const db = fresh();
    expect(() => editPersonRoles(db, direction(db), "prof-1", { roles: [], klassIds: [], children: [] }, AT)).toThrow(MSG.noRole);
  });

  it("só a direção desativa, e ninguém se desativa", () => {
    const db = fresh();
    const d = direction(db);
    expect(() => setPersonActive(db, coordination(db), "prof-1", false, AT)).toThrow(MSG.onlyDirection);
    expect(() => setPersonActive(db, d, d.personId, false, AT)).toThrow(MSG.selfDeactivate);
  });

  it("convites, edições e desativações vão para o histórico de acessos", () => {
    const db = fresh();
    const d = direction(db);
    const start = db.accessLog.length;
    const r = invitePerson(db, d, input(db), AT);
    acceptInvite(db, d, r.id, AT);
    setPersonActive(db, d, "prof-1", false, AT);
    editPersonRoles(db, d, "prof-3", { roles: ["professora", "coordenacao"], klassIds: ["turma-3"], children: [] }, AT);
    expect(db.accessLog.length - start).toBe(4);
  });

  it("só direção e coordenação veem a lista; busca por nome e filtro por perfil funcionam", () => {
    const db = fresh();
    (["professora", "psicologa"] as const).forEach((role) => expect(() => peopleRows(db, { personId: "prof-2", role })).toThrow(MSG.noAccess));
    const d = direction(db);
    expect(peopleRows(db, d, { role: "responsavel" }).map((r) => r.email).sort()).toEqual(["familia2@demo.kuida", "familia@demo.kuida", "todos@demo.kuida"]);
    expect(peopleRows(db, d, { search: "regina" }).map((r) => r.email)).toEqual(["direcao@demo.kuida"]);
  });
});
