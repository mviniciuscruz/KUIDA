import { describe, expect, it } from "vitest";
import { registerCourtRestriction } from "@/data/familia";
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  PERMISSION_MSG as MSG,
  PERMISSION_ROLES,
  allows,
  cellState,
  changedCells,
  moduleForPath,
  permissionAudit,
  recordPeiFamilyAudit,
  permissionMatrix,
  restoreDefaultPermissions,
  roleAllows,
  setPermission,
  type PermissionActor,
} from "@/data/permissoes";
import { accessNotice, canOpenPath, gateFor } from "@/data/pessoas";
import { familyChildren, familyPanel } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import {
  activeRoles,
  can,
  canApproveSummaries,
  canChangePermissions,
  canCloseAlerts,
  canEditSettings,
  canManageInclusion,
  canOpen,
  canSeeCommute,
  canSeeRetention,
  canSharePeiWithFamily,
  canShareWithFamily,
  canWriteReports,
  gateAccess,
} from "@/data/store";
import type { DB, PermissionOverride, Role } from "@/data/types";

const NOW = new Date(2026, 9, 10, 8, 30);
const DIRECAO: PermissionActor = { roles: ["direcao"], name: "Diretora" };
const COORD: PermissionActor = { roles: ["coordenacao"], name: "Coordenadora" };
const byEmail = (db: DB, email: string) => db.people.find((p) => p.email === email)!;
const as = (db: DB, role: Role) => ({ db, role, currentTeacherId: "prof-2" });

/** Uma matriz adulterada: tudo marcado como liberado, para todo perfil, módulo e ação. */
const everythingAllowed = (): PermissionOverride[] =>
  PERMISSION_ROLES.flatMap((role) => PERMISSION_MODULES.flatMap((m) => PERMISSION_ACTIONS.map((action) => ({ role, module: m.id, action, allowed: true }))));
/** O contrário: tudo marcado como retirado. */
const everythingDenied = (): PermissionOverride[] => everythingAllowed().map((o) => ({ ...o, allowed: false }));

describe("matriz padrão = regras de antes", () => {
  it("cada perfil abre as mesmas telas de antes", () => {
    const open = (role: Role, path: string) => canOpenPath(role, path);
    // radar: direção e coordenação; deslocamento: só direção; pessoas e inclusão: direção e coordenação
    expect(["direcao", "coordenacao", "professora", "psicologa"].map((r) => open(r as Role, "/radar"))).toEqual([true, true, false, false]);
    expect(["direcao", "coordenacao", "professora", "psicologa"].map((r) => open(r as Role, "/deslocamento"))).toEqual([true, false, false, false]);
    expect(["direcao", "coordenacao", "professora", "psicologa"].map((r) => open(r as Role, "/pessoas"))).toEqual([true, true, false, false]);
    expect(["direcao", "coordenacao", "professora", "psicologa"].map((r) => open(r as Role, "/inclusao"))).toEqual([true, true, false, false]);
    // rodada e reuniões: a psicóloga não participa
    expect(open("psicologa", "/rodada")).toBe(false);
    expect(open("psicologa", "/reunioes")).toBe(false);
    expect(open("professora", "/rodada")).toBe(true);
    // telas comuns da escola
    ["/", "/turmas", "/alunos", "/registros", "/aprovacoes", "/alertas", "/ficha-familia", "/avaliacoes", "/conversas", "/configuracoes"].forEach((p) =>
      (["direcao", "coordenacao", "professora", "psicologa"] as Role[]).forEach((r) => expect(open(r, p)).toBe(true)),
    );
  });

  it("aprovar resumos e encerrar alertas continuam com todos os perfis da escola; liberar para a família, só coordenação e direção", () => {
    const db = buildSeed();
    (["direcao", "coordenacao", "professora", "psicologa"] as Role[]).forEach((r) => {
      expect(canApproveSummaries(as(db, r))).toBe(true);
      expect(canCloseAlerts(as(db, r))).toBe(true);
      expect(canWriteReports(as(db, r))).toBe(true);
    });
    expect(canShareWithFamily(as(db, "coordenacao"))).toBe(true);
    expect(canShareWithFamily(as(db, "direcao"))).toBe(true);
    expect(canShareWithFamily(as(db, "professora"))).toBe(false);
    expect(canShareWithFamily(as(db, "psicologa"))).toBe(false);
    expect(canEditSettings(as(db, "coordenacao"))).toBe(true);
    expect(canEditSettings(as(db, "professora"))).toBe(false);
  });

  it("sem alterações, nenhuma célula aparece como alterada", () => {
    const db = buildSeed();
    expect(db.permissionOverrides).toEqual([]);
    PERMISSION_ROLES.forEach((r) => permissionMatrix(db.permissionOverrides, r).forEach((row) => row.cells.forEach((c) => expect(c.changed).toBe(false))));
  });

  it("as telas de Configurações seguem o módulo certo", () => {
    expect(moduleForPath("/configuracoes")).toBe("configuracoes");
    expect(moduleForPath("/configuracoes/escola")).toBe("configuracoes");
    expect(moduleForPath("/configuracoes/permissoes")).toBe("permissoes");
    expect(canOpenPath("professora", "/configuracoes/escola")).toBe(true);
    expect(canOpenPath("professora", "/configuracoes/permissoes")).toBe(false);
    expect(canOpenPath("coordenacao", "/configuracoes/permissoes")).toBe(false);
    expect(canOpenPath("direcao", "/configuracoes/permissoes")).toBe(true);
  });
});

describe("alterar a matriz", () => {
  it("somente a direção altera e restaura", () => {
    const db = buildSeed();
    expect(() => setPermission(db, COORD, "professora", "aprovacoes", "aprovar", false, NOW)).toThrow(MSG.onlyDirection);
    expect(() => restoreDefaultPermissions(db, COORD, NOW)).toThrow(MSG.onlyDirection);
    expect(db.permissionOverrides).toEqual([]);
    expect(db.permissionLog).toEqual([]);
    expect(canChangePermissions(as(db, "direcao"))).toBe(true);
    (["coordenacao", "professora", "psicologa", "responsavel"] as Role[]).forEach((r) => expect(canChangePermissions(as(db, r))).toBe(false));
  });

  it("retirar uma permissão passa a valer nos botões e fica no histórico com quem, o quê e quando", () => {
    const db = buildSeed();
    setPermission(db, DIRECAO, "professora", "aprovacoes", "aprovar", false, NOW);
    setPermission(db, DIRECAO, "professora", "alertas", "editar", false, NOW);
    setPermission(db, DIRECAO, "professora", "registros", "criar", false, NOW);
    setPermission(db, DIRECAO, "coordenacao", "registros", "compartilhar", false, NOW);
    expect(canApproveSummaries(as(db, "professora"))).toBe(false);
    expect(canCloseAlerts(as(db, "professora"))).toBe(false);
    expect(canWriteReports(as(db, "professora"))).toBe(false);
    expect(canShareWithFamily(as(db, "coordenacao"))).toBe(false);
    // os outros perfis não mudam
    expect(canApproveSummaries(as(db, "coordenacao"))).toBe(true);
    expect(canShareWithFamily(as(db, "direcao"))).toBe(true);
    expect(db.permissionLog).toHaveLength(4);
    expect(db.permissionLog[0]).toMatchObject({ by: "Diretora", at: NOW.toISOString() });
    expect(db.permissionLog.at(-1)!.what).toBe("Retirou “Aprovações — Aprovar” de Professora");
    expect(changedCells(db.permissionOverrides)).toHaveLength(4);
  });

  it("liberar o PEI para a família segue a matriz, separado da liberação de registros", () => {
    const db = buildSeed();
    // padrão: coordenação e direção
    expect(canSharePeiWithFamily(as(db, "direcao"))).toBe(true);
    expect(canSharePeiWithFamily(as(db, "coordenacao"))).toBe(true);
    expect(canSharePeiWithFamily(as(db, "professora"))).toBe(false);
    expect(canSharePeiWithFamily(as(db, "psicologa"))).toBe(false);
    setPermission(db, DIRECAO, "coordenacao", "inclusao", "compartilhar", false, NOW);
    expect(canSharePeiWithFamily(as(db, "coordenacao"))).toBe(false);
    // registros e edição do plano não mudam; a direção também não
    expect(canShareWithFamily(as(db, "coordenacao"))).toBe(true);
    expect(canManageInclusion(as(db, "coordenacao"))).toBe(true);
    expect(canSharePeiWithFamily(as(db, "direcao"))).toBe(true);
    // não pode ser ampliado para quem não gere a inclusão
    expect(() => setPermission(db, DIRECAO, "professora", "inclusao", "compartilhar", true, NOW)).toThrow(MSG.lockScope);
    expect(canSharePeiWithFamily({ db: { ...db, permissionOverrides: everythingAllowed() }, role: "professora" })).toBe(false);
  });

  it("retirar o acesso a uma tela fecha o menu e a rota; liberar abre", () => {
    const db = buildSeed();
    setPermission(db, DIRECAO, "professora", "aprovacoes", "ver", false, NOW);
    setPermission(db, DIRECAO, "professora", "radar", "ver", true, NOW);
    setPermission(db, DIRECAO, "coordenacao", "deslocamento", "ver", true, NOW);
    expect(canOpen("/aprovacoes", as(db, "professora"))).toBe(false);
    expect(canOpen("/radar", as(db, "professora"))).toBe(true);
    expect(canSeeRetention(as(db, "professora"))).toBe(true);
    expect(canSeeCommute(as(db, "coordenacao"))).toBe(true);
    expect(canOpen("/aprovacoes", as(db, "coordenacao"))).toBe(true);
  });

  it("marcar de novo o valor padrão não deixa diferença guardada", () => {
    const db = buildSeed();
    setPermission(db, DIRECAO, "psicologa", "alertas", "ver", false, NOW);
    setPermission(db, DIRECAO, "psicologa", "alertas", "ver", true, NOW);
    expect(db.permissionOverrides).toEqual([]);
    expect(db.permissionLog).toHaveLength(2);
    // repetir o mesmo valor não registra nada
    expect(setPermission(db, DIRECAO, "psicologa", "alertas", "ver", true, NOW)).toBeNull();
    expect(db.permissionLog).toHaveLength(2);
  });

  it("restaurar padrão desfaz tudo e registra", () => {
    const db = buildSeed();
    setPermission(db, DIRECAO, "professora", "aprovacoes", "aprovar", false, NOW);
    setPermission(db, DIRECAO, "professora", "radar", "ver", true, NOW);
    restoreDefaultPermissions(db, DIRECAO, NOW);
    expect(db.permissionOverrides).toEqual([]);
    expect(canApproveSummaries(as(db, "professora"))).toBe(true);
    expect(canSeeRetention(as(db, "professora"))).toBe(false);
    expect(db.permissionLog[0]!.what).toBe("Restaurou as permissões padrão (2 alterações desfeitas)");
  });

  it("ampliar além do padrão só nos módulos previstos", () => {
    const db = buildSeed();
    // previstos: radar, deslocamento, pedido de avaliação, edição de Configurações e consulta da matriz
    expect(() => setPermission(db, DIRECAO, "psicologa", "radar", "ver", true, NOW)).not.toThrow();
    expect(() => setPermission(db, DIRECAO, "professora", "deslocamento", "ver", true, NOW)).not.toThrow();
    expect(() => setPermission(db, DIRECAO, "professora", "avaliacoes", "criar", true, NOW)).not.toThrow();
    expect(() => setPermission(db, DIRECAO, "professora", "configuracoes", "editar", true, NOW)).not.toThrow();
    expect(() => setPermission(db, DIRECAO, "coordenacao", "permissoes", "ver", true, NOW)).not.toThrow();
    // nos demais, só reduzir
    expect(() => setPermission(db, DIRECAO, "professora", "pessoas", "ver", true, NOW)).toThrow(MSG.lockScope);
    expect(() => setPermission(db, DIRECAO, "professora", "registros", "compartilhar", true, NOW)).toThrow(MSG.lockScope);
    expect(() => setPermission(db, DIRECAO, "professora", "notas", "ver", true, NOW)).toThrow(MSG.lockScope);
    expect(() => setPermission(db, DIRECAO, "psicologa", "rodada", "ver", true, NOW)).toThrow(MSG.lockScope);
    expect(() => setPermission(db, DIRECAO, "professora", "inclusao", "editar", true, NOW)).toThrow(MSG.lockScope);
    // ação que não existe no módulo
    expect(() => setPermission(db, DIRECAO, "professora", "turmas", "excluir", true, NOW)).toThrow(MSG.notApplicable);
  });
});

describe("registro de auditoria", () => {
  it("mostra quem alterou a matriz, com qual perfil e quando, do mais novo para o mais antigo", () => {
    const db = buildSeed();
    const later = new Date(NOW.getTime() + 60_000);
    setPermission(db, DIRECAO, "professora", "aprovacoes", "aprovar", false, NOW);
    setPermission(db, DIRECAO, "coordenacao", "inclusao", "compartilhar", false, later);
    const audit = permissionAudit(db.permissionLog, { canSeeInclusion: false });
    expect(audit).toHaveLength(2);
    expect(audit[0]).toMatchObject({
      by: "Diretora", role: "direcao", kind: "matriz", at: later.toISOString(),
      what: "Retirou “Inclusão na escola — Compartilhar com a família” de Coordenação",
    });
    expect(audit[1]!.at).toBe(NOW.toISOString());
  });

  it("registra liberar e recolher o PEI para a família, visível só para quem vê a Inclusão", () => {
    const db = buildSeed();
    setPermission(db, DIRECAO, "professora", "aprovacoes", "aprovar", false, NOW);
    recordPeiFamilyAudit(db, { name: "Coordenadora", role: "coordenacao" }, new Date(NOW.getTime() + 1000), "Liberou para a família a versão 1 do PEI de Fulana");
    recordPeiFamilyAudit(db, { name: "Coordenadora", role: "coordenacao" }, new Date(NOW.getTime() + 2000), "Recolheu a versão para a família do plano de inclusão de Fulana");
    const full = permissionAudit(db.permissionLog, { canSeeInclusion: true });
    expect(full.map((e) => e.kind)).toEqual(["pei", "pei", "matriz"]);
    expect(full[0]).toMatchObject({ by: "Coordenadora", role: "coordenacao", what: "Recolheu a versão para a família do plano de inclusão de Fulana" });
    expect(permissionAudit(db.permissionLog, { canSeeInclusion: true, kind: "pei" })).toHaveLength(2);
    // quem não vê a Inclusão não lê o nome da criança no registro
    const limited = permissionAudit(db.permissionLog, { canSeeInclusion: false });
    expect(limited.map((e) => e.kind)).toEqual(["matriz"]);
    expect(JSON.stringify(limited)).not.toContain("Fulana");
    expect(permissionAudit(db.permissionLog, { canSeeInclusion: false, kind: "pei" })).toEqual([]);
  });

  it("entradas antigas, sem tipo nem perfil, continuam aparecendo como mudança da matriz", () => {
    const audit = permissionAudit([{ id: "x", at: NOW.toISOString(), by: "Diretora", what: "Restaurou as permissões padrão (1 alteração desfeita)" }], { canSeeInclusion: false });
    expect(audit).toEqual([{ id: "x", at: NOW.toISOString(), by: "Diretora", role: null, kind: "matriz", what: "Restaurou as permissões padrão (1 alteração desfeita)" }]);
  });
});

describe("vários perfis: vale a soma", () => {
  it("a pessoa com Direção e Professora mantém o que a direção pode, mesmo com Professora em uso", () => {
    const db = buildSeed();
    const person = byEmail(db, "todos@demo.kuida");
    const state = { db, role: "professora" as Role, currentTeacherId: person.id, session: { personId: person.id, role: "professora" as Role } };
    expect(activeRoles(state)).toEqual(["professora", "direcao", "coordenacao"]);
    expect(canOpen("/radar", state)).toBe(true);
    expect(canOpen("/configuracoes/permissoes", state)).toBe(true);
    expect(allows(undefined, ["professora"], "radar", "ver")).toBe(false);
    // retirar da Professora não tira o que os outros perfis dela dão
    setPermission(db, DIRECAO, "professora", "aprovacoes", "aprovar", false, NOW);
    expect(canApproveSummaries(state)).toBe(true);
  });

  it("com o perfil Responsável em uso não soma nada da escola", () => {
    const db = buildSeed();
    const person = byEmail(db, "todos@demo.kuida");
    const state = { db, role: "responsavel" as Role, currentTeacherId: person.id, session: { personId: person.id, role: "responsavel" as Role } };
    expect(activeRoles(state)).toEqual(["responsavel"]);
    ["/", "/alunos", "/radar", "/configuracoes/permissoes"].forEach((p) => expect(canOpen(p, state)).toBe(false));
    expect(canWriteReports(state)).toBe(false);
    expect(canApproveSummaries(state)).toBe(false);
    expect(canChangePermissions(state)).toBe(false);
  });
});

describe("travas que a matriz não libera", () => {
  it("Caderno da psicóloga: só a psicóloga, mesmo com a matriz adulterada", () => {
    const db = buildSeed();
    (["direcao", "coordenacao", "professora"] as Role[]).forEach((r) =>
      expect(() => setPermission(db, DIRECAO, r, "caderno", "ver", true, NOW)).toThrow(MSG.lockNotebook),
    );
    expect(() => setPermission(db, DIRECAO, "psicologa", "caderno", "ver", false, NOW)).toThrow(MSG.lockNotebook);
    db.permissionOverrides = everythingAllowed();
    (["direcao", "coordenacao", "professora", "responsavel"] as Role[]).forEach((r) =>
      (["ver", "criar", "editar"] as const).forEach((a) => expect(can("caderno", a, as(db, r))).toBe(false)),
    );
    db.permissionOverrides = everythingDenied();
    expect(can("caderno", "ver", as(db, "psicologa"))).toBe(true);
  });

  it("família: nunca abre tela da escola e nunca vê registro não liberado, mesmo com a matriz adulterada", () => {
    const db = buildSeed();
    PERMISSION_MODULES.filter((m) => m.id !== "portal_familia").forEach((m) =>
      expect(() => setPermission(db, DIRECAO, "responsavel", m.id, "ver", true, NOW)).toThrow(),
    );
    db.permissionOverrides = everythingAllowed();
    const person = byEmail(db, "familia@demo.kuida");
    const session = { personId: person.id, role: "responsavel" as Role };
    ["/", "/alunos", "/registros", "/aprovacoes", "/alertas", "/radar", "/configuracoes", "/configuracoes/permissoes"].forEach((p) => {
      expect(gateFor(session, p, gateAccess({ db, role: "responsavel", session }))).toBe("/familia");
      expect(roleAllows(db.permissionOverrides, "responsavel", moduleForPath(p)!, "ver")).toBe(false);
    });
    // o painel continua trazendo só o que a escola liberou, e nunca o texto interno
    const child = person.children[0]!.studentId;
    const internal = db.records.find((r) => r.studentId === child && !r.familyRelease)!;
    internal.text = "TEXTO-INTERNO-NAO-LIBERADO";
    const released = new Set(db.records.filter((r) => r.studentId === child && r.familyRelease).map((r) => r.id));
    const panel = familyPanel(db, { personId: person.id }, child, NOW);
    expect(panel.news.length).toBeGreaterThan(0);
    panel.news.forEach((n) => expect(released.has(n.id)).toBe(true));
    expect(JSON.stringify(panel)).not.toContain("TEXTO-INTERNO-NAO-LIBERADO");
  });

  it("restrição judicial continua bloqueando o portal, qualquer que seja a matriz", () => {
    const db = buildSeed();
    db.permissionOverrides = everythingAllowed();
    const person = byEmail(db, "familia2@demo.kuida");
    const first = person.children[0]!.studentId;
    registerCourtRestriction(db, { role: "direcao", userId: "dir-1" }, first, { person: person.name, description: "Não pode retirar a criança.", documentRef: "Processo 0001" }, NOW);
    expect(familyChildren(db, { personId: person.id }).find((c) => c.studentId === first)).toMatchObject({ blocked: true });
    expect(() => familyPanel(db, { personId: person.id }, first, NOW)).toThrow("Procure a secretaria da escola");
  });

  it("Portal da Família é só dos responsáveis e não pode ser fechado para eles", () => {
    const db = buildSeed();
    expect(() => setPermission(db, DIRECAO, "direcao", "portal_familia", "ver", true, NOW)).toThrow(MSG.lockPortal);
    expect(() => setPermission(db, DIRECAO, "responsavel", "portal_familia", "ver", false, NOW)).toThrow(MSG.lockPortal);
    db.permissionOverrides = everythingAllowed();
    (["direcao", "coordenacao", "professora", "psicologa"] as Role[]).forEach((r) => expect(can("portal_familia", "ver", as(db, r))).toBe(false));
    db.permissionOverrides = everythingDenied();
    expect(can("portal_familia", "ver", as(db, "responsavel"))).toBe(true);
  });

  it("só a direção altera a matriz, e a direção nunca fica sem Configurações nem sem a tela inicial", () => {
    const db = buildSeed();
    expect(() => setPermission(db, DIRECAO, "coordenacao", "permissoes", "editar", true, NOW)).toThrow(MSG.lockMatrix);
    expect(() => setPermission(db, DIRECAO, "direcao", "permissoes", "editar", false, NOW)).toThrow(MSG.lockMatrix);
    expect(() => setPermission(db, DIRECAO, "direcao", "configuracoes", "ver", false, NOW)).toThrow(MSG.lockDirection);
    expect(() => setPermission(db, DIRECAO, "direcao", "permissoes", "ver", false, NOW)).toThrow(MSG.lockDirection);
    expect(() => setPermission(db, DIRECAO, "professora", "visao_geral", "ver", false, NOW)).toThrow(MSG.lockHome);
    db.permissionOverrides = everythingDenied();
    expect(canChangePermissions(as(db, "direcao"))).toBe(true);
    expect(canOpen("/configuracoes/permissoes", as(db, "direcao"))).toBe(true);
    (["direcao", "coordenacao", "professora", "psicologa"] as Role[]).forEach((r) => expect(canOpen("/", as(db, r))).toBe(true));
    db.permissionOverrides = everythingAllowed();
    (["coordenacao", "professora", "psicologa", "responsavel"] as Role[]).forEach((r) => expect(canChangePermissions(as(db, r))).toBe(false));
  });

  it("toda célula travada mostra uma explicação e ignora o que estiver guardado", () => {
    const allowed = everythingAllowed();
    const denied = everythingDenied();
    PERMISSION_ROLES.forEach((role) =>
      PERMISSION_MODULES.forEach((m) =>
        PERMISSION_ACTIONS.forEach((action) => {
          const cell = cellState(role, m.id, action);
          if (!cell.lock) return;
          expect(cell.lock.length).toBeGreaterThan(10);
          expect(roleAllows(allowed, role, m.id, action)).toBe(cell.applies && cell.byDefault);
          expect(roleAllows(denied, role, m.id, action)).toBe(cell.applies && cell.byDefault);
        }),
      ),
    );
    expect(changedCells(allowed).every((o) => !cellState(o.role, o.module, o.action).lock)).toBe(true);
  });

  it("as regras de sigilo de cada módulo continuam por baixo da matriz", () => {
    const db = buildSeed();
    db.permissionOverrides = everythingAllowed();
    // gestão da inclusão e liberar para a família seguem só com coordenação e direção
    expect(canManageInclusion(as(db, "professora"))).toBe(false);
    expect(canShareWithFamily(as(db, "professora"))).toBe(false);
    expect(canOpen("/pessoas", as(db, "professora"))).toBe(false);
    expect(canOpen("/rodada", as(db, "psicologa"))).toBe(false);
  });
});

describe("aviso de acesso", () => {
  it("quem trabalha na escola fica na tela e recebe o aviso, em vez de ser levado à tela inicial", () => {
    const prof = { personId: "prof-2", role: "professora" as Role };
    const psi = { personId: "psi-1", role: "psicologa" as Role };
    expect(gateFor(prof, "/radar")).toBeNull();
    expect(accessNotice(prof, "/radar")).toEqual({ module: "radar" });
    expect(accessNotice(prof, "/pessoas")).toEqual({ module: "pessoas" });
    expect(accessNotice(prof, "/configuracoes/permissoes")).toEqual({ module: "permissoes" });
    expect(accessNotice(psi, "/rodada")).toEqual({ module: "rodada" });
    expect(accessNotice(psi, "/reunioes/abc")).toEqual({ module: "reunioes" });
    expect(accessNotice(prof, "/alunos")).toBeNull();
    expect(accessNotice({ personId: "dir-1", role: "direcao" }, "/configuracoes/permissoes")).toBeNull();
  });

  it("o aviso some quando a direção libera a tela, e aparece quando retira", () => {
    const db = buildSeed();
    const prof = { personId: "prof-2", role: "professora" as Role };
    setPermission(db, DIRECAO, "professora", "radar", "ver", true, NOW);
    setPermission(db, DIRECAO, "professora", "alertas", "ver", false, NOW);
    const access = { overrides: db.permissionOverrides, roles: ["professora"] as Role[] };
    expect(accessNotice(prof, "/radar", access)).toBeNull();
    expect(accessNotice(prof, "/alertas", access)).toEqual({ module: "alertas" });
  });

  it("sem login vai para o login; responsável vai para o portal; ninguém da escola abre o portal", () => {
    expect(gateFor(null, "/radar")).toBe("/login");
    expect(accessNotice(null, "/radar")).toBeNull();
    expect(gateFor({ personId: "x", role: "responsavel" }, "/radar")).toBe("/familia");
    expect(accessNotice({ personId: "x", role: "responsavel" }, "/radar")).toBeNull();
    expect(gateFor({ personId: "dir-1", role: "direcao" }, "/familia")).toBe("/");
  });
});
