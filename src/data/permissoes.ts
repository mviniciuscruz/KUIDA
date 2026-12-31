// Permissões por perfil (Configurações > Permissões).
// Funções puras: recebem as diferenças guardadas no banco e devolvem o que cada perfil pode.
// A matriz decide menu, telas e botões; as regras de sigilo de cada módulo (turma da
// professora, textos mascarados, quem escreveu não libera o próprio registro…) continuam
// valendo por baixo dela. Banco real: `perfil_permissoes` + função `pode(modulo, acao)` usada
// nas políticas de acesso (RLS); as travas ficam escritas nas políticas, fora da tabela.
import {
  ROLE_LABEL,
  type DB,
  type PermissionAction,
  type PermissionAuditKind,
  type PermissionChange,
  type PermissionModule,
  type PermissionOverride,
  type Role,
} from "./types";

export const PERMISSION_ACTIONS: PermissionAction[] = ["ver", "criar", "editar", "aprovar", "excluir", "compartilhar"];

export const ACTION_LABEL: Record<PermissionAction, string> = {
  ver: "Ver",
  criar: "Criar",
  editar: "Editar",
  aprovar: "Aprovar",
  excluir: "Excluir",
  compartilhar: "Compartilhar com a família",
};

export const PERMISSION_ROLES: Role[] = ["direcao", "coordenacao", "professora", "psicologa", "responsavel"];

const D: Role = "direcao";
const C: Role = "coordenacao";
const P: Role = "professora";
const PSI: Role = "psicologa";
const R: Role = "responsavel";
const SCHOOL: Role[] = [D, C, P, PSI];

export const PERMISSION_MSG = {
  onlyDirection: "Somente a direção pode alterar as permissões.",
  notApplicable: "Esta ação não existe neste módulo.",
  lockNotebook: "Trava: o Caderno da psicóloga é só da psicóloga escolar.",
  lockFamily: "Trava: a família só vê o Portal da Família, e nele só o que a escola aprovou e liberou.",
  lockPortal: "Trava: o Portal da Família é só para responsáveis; a restrição judicial é sempre respeitada.",
  lockMatrix: "Trava: somente a direção altera as permissões.",
  lockHome: "Trava: é a tela inicial de quem trabalha na escola.",
  lockDirection: "Trava: a direção não pode ficar sem acesso às configurações.",
  lockSuggestions: "Trava: as sugestões da semana são só da direção e da coordenação.",
  lockPanels: "Trava: os painéis são só da direção e da coordenação.",
  lockPsy: "Trava: as avaliações e o acompanhamento psicológico são só da psicóloga, da coordenação e da direção.",
  lockRestricted: "Trava: registro com suspeita de violência fica só com a direção.",
  lockVoo: "Trava: o Pouso é confidencial. Só a psicóloga, a coordenação e a direção recebem, cada uma o que lhe cabe.",
  lockScope: "Regra de sigilo deste módulo: o acesso pode ser reduzido, mas não ampliado para este perfil.",
} as const;

interface ActionRule {
  /** perfis que têm a permissão no padrão (igual às regras de antes da matriz) */
  roles: Role[];
  /** perfis a quem a direção pode liberar além do padrão */
  grantable?: Role[];
  /** o que a ação quer dizer neste módulo */
  hint?: string;
}

export interface ModuleDef {
  id: PermissionModule;
  label: string;
  hint: string;
  /** rota da tela; a permissão "ver" abre ou fecha essa rota e o item do menu */
  path?: string;
  actions: Partial<Record<PermissionAction, ActionRule>>;
}

export const PERMISSION_MODULES: ModuleDef[] = [
  { id: "visao_geral", label: "Visão geral", hint: "Tela inicial da escola", path: "/", actions: { ver: { roles: SCHOOL } } },
  { id: "turmas", label: "Turmas", hint: "Cobertura de registros por turma", path: "/turmas", actions: { ver: { roles: SCHOOL } } },
  { id: "alunos", label: "Alunos", hint: "Lista e ficha do aluno (a professora só vê as próprias turmas)", path: "/alunos", actions: { ver: { roles: SCHOOL } } },
  {
    id: "registros", label: "Registros e relatos", hint: "Relatos escritos ou em áudio sobre os alunos", path: "/registros",
    actions: {
      ver: { roles: SCHOOL },
      criar: { roles: SCHOOL, hint: "Botão Novo relato / Gravar relato" },
      compartilhar: { roles: [D, C], hint: "Liberar para a família um registro já confirmado" },
    },
  },
  { id: "rodada", label: "Rodada de áudios", hint: "Perguntas de recorrência respondidas em áudio", path: "/rodada", actions: { ver: { roles: [D, C, P] } } },
  {
    id: "audio_turma", label: "Áudio da turma", hint: "Um áudio só que fala de várias crianças; o Kuida separa por criança e pergunta quando tem dúvida", path: "/audio-turma",
    actions: { ver: { roles: [D, C, P] }, criar: { roles: [D, C, P], hint: "Enviar o áudio e responder às perguntas do Kuida" } },
  },
  {
    id: "pedagogico", label: "Parecer, mini-histórias e mapa da turma", hint: "Campos de experiência, parecer com origem, mini-histórias e portfólio", path: "/mapa-turma",
    actions: {
      ver: { roles: [D, C, P] },
      criar: { roles: [D, C, P], hint: "Montar parecer, escrever mini-história e confirmar os campos" },
      aprovar: { roles: [D, C], hint: "Aprovar ou devolver com comentário (quem escreveu não aprova)" },
      compartilhar: { roles: [D, C], hint: "Liberar para a família o parecer ou a mini-história aprovados" },
    },
  },
  { id: "reunioes", label: "Reuniões com a família", hint: "Agenda, gravação e ata", path: "/reunioes", actions: { ver: { roles: [D, C, P] } } },
  {
    id: "aprovacoes", label: "Aprovações", hint: "Resumos do mês e registros do áudio da turma antes de seguirem", path: "/aprovacoes",
    actions: { ver: { roles: SCHOOL }, aprovar: { roles: SCHOOL, hint: "Aprovar, editar ou rejeitar o resumo; registros só a coordenação e a direção aprovam" } },
  },
  {
    id: "alertas", label: "Alertas", hint: "Pontos de atenção dos alunos", path: "/alertas",
    actions: { ver: { roles: SCHOOL }, editar: { roles: SCHOOL, hint: "Registrar a providência e encerrar o alerta" } },
  },
  {
    id: "ficha_familia", label: "Ficha da família", hint: "Respostas mensais das famílias", path: "/ficha-familia",
    actions: { ver: { roles: SCHOOL }, editar: { roles: [D, C], hint: "Montar o modelo e o envio da ficha" } },
  },
  {
    id: "avaliacoes", label: "Avaliações", hint: "Pedidos de avaliação e a situação de cada um (sem o conteúdo)", path: "/avaliacoes",
    actions: { ver: { roles: SCHOOL }, criar: { roles: [C], grantable: [D, P], hint: "Solicitar avaliação" } },
  },
  {
    id: "caderno", label: "Caderno da psicóloga", hint: "Conteúdo sigiloso das avaliações",
    actions: { ver: { roles: [PSI] }, criar: { roles: [PSI] }, editar: { roles: [PSI] } },
  },
  { id: "radar", label: "Radar de rematrícula", hint: "Famílias em atenção", path: "/radar", actions: { ver: { roles: [D, C], grantable: [P, PSI] } } },
  { id: "deslocamento", label: "Deslocamento", hint: "Painel só com números agrupados, sem nomes", path: "/deslocamento", actions: { ver: { roles: [D], grantable: [C, P, PSI] } } },
  { id: "conversas", label: "Conversas", hint: "Pedidos das famílias encaminhados", path: "/conversas", actions: { ver: { roles: SCHOOL } } },
  {
    id: "inclusao", label: "Inclusão na escola", hint: "Painel da coordenação e gestão dos planos", path: "/inclusao",
    actions: {
      ver: { roles: [D, C] },
      editar: { roles: [D, C], hint: "Editar planos, cuidados de saúde e o checklist legal" },
      compartilhar: { roles: [D, C], hint: "Liberar para a família a versão do PEI/PAEE (só metas e combinados)" },
    },
  },
  {
    id: "sugestoes", label: "Sugestões da semana", hint: "Propostas do Kuida para a coordenação decidir; a família não vê", path: "/sugestoes",
    actions: { ver: { roles: [D, C] }, editar: { roles: [D, C], hint: "Aceitar, ajustar ou descartar uma sugestão" } },
  },
  {
    id: "paineis", label: "Painéis", hint: "Números de turmas, uso da ferramenta, famílias e aluno; sem ranking", path: "/paineis",
    actions: { ver: { roles: [D, C] } },
  },
  {
    id: "diario", label: "Diário do dia", hint: "Sono, refeição, banheiro e cuidados do dia, no integral e no horário normal", path: "/diario",
    actions: {
      ver: { roles: [D, C, P] },
      criar: { roles: [D, C, P], hint: "Lançar e desfazer itens do dia" },
      editar: { roles: [D, C], hint: "Ligar o diário e escolher os itens na ficha do aluno" },
    },
  },
  {
    id: "acompanhamento", label: "Acompanhamento psicológico", hint: "Avaliações resumidas da psicóloga e sugestões de acompanhamento; a família e a professora não veem", path: "/acompanhamento",
    actions: {
      ver: { roles: [D, C, PSI] },
      criar: { roles: [PSI], hint: "Registrar avaliação na ficha" },
      editar: { roles: [D, C, PSI], hint: "Aceitar ou descartar uma sugestão de acompanhamento" },
    },
  },
  {
    id: "casos_restritos", label: "Casos restritos", hint: "Registros com suspeita de violência: só a direção conduz; quem relatou vê apenas o próprio relato", path: "/casos-restritos",
    actions: { ver: { roles: [D] }, editar: { roles: [D], hint: "Anotar a providência e encerrar o caso" } },
  },
  {
    id: "voo", label: "Kuida Voo", hint: "Ensino médio: Fila do Pouso, casos e Revoada. A professora só vê o pedido de conversa feito a ela; a família nunca vê o conteúdo", path: "/voo-equipe",
    actions: { ver: { roles: [D, C, PSI] }, editar: { roles: [D, C, PSI], hint: "Responder ao aluno e registrar nos casos, conforme o nível" } },
  },
  { id: "notas", label: "Notas e faltas", hint: "Dados do sistema acadêmico, só leitura", actions: { ver: { roles: [D, C] } } },
  {
    id: "pessoas", label: "Pessoas", hint: "Cadastro de quem tem acesso e convites", path: "/pessoas",
    actions: {
      ver: { roles: [D, C] },
      criar: { roles: [D, C], hint: "Convidar pessoa" },
      editar: { roles: [D], hint: "Editar os perfis de quem já tem acesso" },
      excluir: { roles: [D], hint: "Desativar o acesso de uma pessoa" },
    },
  },
  {
    id: "configuracoes", label: "Configurações", hint: "Dados da escola, turmas e importação", path: "/configuracoes",
    actions: { ver: { roles: SCHOOL }, editar: { roles: [D, C], grantable: [P, PSI] } },
  },
  {
    id: "permissoes", label: "Permissões", hint: "Esta matriz", path: "/configuracoes/permissoes",
    actions: { ver: { roles: [D], grantable: [C, P, PSI], hint: "Consultar a matriz, sem alterar" }, editar: { roles: [D] } },
  },
  {
    id: "portal_familia", label: "Portal da Família", hint: "O que os responsáveis veem dos próprios filhos", path: "/familia",
    actions: { ver: { roles: [R], hint: "Só registros aprovados e liberados pela escola" }, criar: { roles: [R], hint: "Enviar recado e depoimento" } },
  },
];

const MODULE_BY_ID = new Map(PERMISSION_MODULES.map((m) => [m.id, m]));

export const moduleDef = (id: PermissionModule) => MODULE_BY_ID.get(id)!;

export interface CellState {
  /** a ação existe neste módulo? */
  applies: boolean;
  /** valor padrão (as regras de antes da matriz) */
  byDefault: boolean;
  /** motivo da trava, ou null quando a direção pode mudar a célula */
  lock: string | null;
  hint?: string;
}

/** Padrão e trava de uma célula. As travas não dependem do que está guardado. */
export function cellState(role: Role, module: PermissionModule, action: PermissionAction): CellState {
  const rule = moduleDef(module).actions[action];
  if (!rule) return { applies: false, byDefault: false, lock: PERMISSION_MSG.notApplicable };
  const byDefault = rule.roles.includes(role);
  const base = { applies: true, byDefault, ...(rule.hint ? { hint: rule.hint } : {}) };
  let lock: string | null = null;
  if (module === "caderno") lock = PERMISSION_MSG.lockNotebook;
  else if (module === "portal_familia") lock = PERMISSION_MSG.lockPortal;
  else if (role === "responsavel") lock = PERMISSION_MSG.lockFamily;
  else if (module === "sugestoes") lock = PERMISSION_MSG.lockSuggestions;
  else if (module === "paineis") lock = PERMISSION_MSG.lockPanels;
  else if (module === "acompanhamento") lock = PERMISSION_MSG.lockPsy;
  else if (module === "casos_restritos") lock = PERMISSION_MSG.lockRestricted;
  else if (module === "voo") lock = PERMISSION_MSG.lockVoo;
  else if (module === "permissoes" && action === "editar") lock = PERMISSION_MSG.lockMatrix;
  else if (module === "visao_geral") lock = PERMISSION_MSG.lockHome;
  else if (role === "direcao" && action === "ver" && (module === "configuracoes" || module === "permissoes")) lock = PERMISSION_MSG.lockDirection;
  else if (!byDefault && !(rule.grantable ?? []).includes(role)) lock = PERMISSION_MSG.lockScope;
  return { ...base, lock };
}

type Overrides = readonly PermissionOverride[] | undefined;

const findOverride = (overrides: Overrides, role: Role, module: PermissionModule, action: PermissionAction) =>
  (overrides ?? []).find((o) => o.role === role && o.module === module && o.action === action);

/** Um perfil pode? Uma célula travada ignora o que estiver guardado. */
export function roleAllows(overrides: Overrides, role: Role, module: PermissionModule, action: PermissionAction): boolean {
  const cell = cellState(role, module, action);
  if (!cell.applies) return false;
  if (cell.lock) return cell.byDefault;
  return findOverride(overrides, role, module, action)?.allowed ?? cell.byDefault;
}

/** A mesma pessoa pode ter vários perfis: vale a soma do que cada um pode. */
export function allows(overrides: Overrides, roles: readonly Role[], module: PermissionModule, action: PermissionAction): boolean {
  return roles.some((r) => roleAllows(overrides, r, module, action));
}

/** Entre os perfis da pessoa, com qual ela age neste módulo (o primeiro da lista que pode). */
export function roleThatAllows(overrides: Overrides, roles: readonly Role[], module: PermissionModule, action: PermissionAction): Role | null {
  return roles.find((r) => roleAllows(overrides, r, module, action)) ?? null;
}

/** Tela (módulo) de um caminho; null quando o caminho não é controlado pela matriz. */
export function moduleForPath(pathname: string): PermissionModule | null {
  if (pathname === "/") return "visao_geral";
  const match = PERMISSION_MODULES.filter((m) => m.path && m.path !== "/" && (pathname === m.path || pathname.startsWith(`${m.path}/`)))
    .sort((a, b) => b.path!.length - a.path!.length)[0];
  return match?.id ?? null;
}

export function pathAllowed(overrides: Overrides, roles: readonly Role[], pathname: string): boolean {
  const module = moduleForPath(pathname);
  return !module || allows(overrides, roles, module, "ver");
}

export interface PermissionActor {
  /** perfis da pessoa que valem agora (o em uso e os outros perfis dela na escola) */
  roles: readonly Role[];
  name: string;
}

export const canEditPermissions = (a: Pick<PermissionActor, "roles">) => allows(undefined, a.roles, "permissoes", "editar");

type PermDb = Pick<DB, "permissionOverrides" | "permissionLog">;

function pushAudit(db: PermDb, at: Date, entry: Pick<PermissionChange, "by" | "what" | "role" | "kind">): PermissionChange {
  const full: PermissionChange = { id: `perm-${at.getTime()}-${db.permissionLog.length}`, at: at.toISOString(), ...entry };
  db.permissionLog.unshift(full);
  return full;
}

function pushChange(db: PermDb, a: PermissionActor, at: Date, what: string): PermissionChange {
  const role = roleThatAllows(undefined, a.roles, "permissoes", "editar");
  return pushAudit(db, at, { by: a.name, what, kind: "matriz", ...(role ? { role } : {}) });
}

/**
 * Registro de auditoria: a escola liberou ou recolheu a versão do PEI/PAEE para a família.
 * Quem pode fazer isso é decidido antes (matriz + regra da inclusão); aqui só fica o registro.
 * Banco real: gatilho em `inclusao_planos.liberacao_familia` grava em `permissoes_auditoria`.
 */
export function recordPeiFamilyAudit(db: PermDb, by: { name: string; role: Role }, at: Date, what: string): PermissionChange {
  return pushAudit(db, at, { by: by.name, role: by.role, what, kind: "pei" });
}

export const AUDIT_KIND_LABEL: Record<PermissionAuditKind, string> = {
  matriz: "Matriz de permissões",
  pei: "Liberação do PEI para a família",
};

export interface PermissionAuditEntry {
  id: string;
  at: string;
  by: string;
  role: Role | null;
  kind: PermissionAuditKind;
  what: string;
}

/**
 * Registro de auditoria que a tela mostra, do mais novo para o mais antigo. As entradas do PEI
 * citam a criança, então só aparecem para quem pode ver a Inclusão (sigilo do módulo).
 * Banco real: view `permissoes_auditoria_visivel`.
 */
export function permissionAudit(
  log: readonly PermissionChange[] | undefined,
  opts: { canSeeInclusion: boolean; kind?: PermissionAuditKind | undefined },
): PermissionAuditEntry[] {
  return (log ?? [])
    .map((c) => ({ id: c.id, at: c.at, by: c.by, role: c.role ?? null, kind: c.kind ?? ("matriz" as const), what: c.what }))
    .filter((c) => (c.kind !== "pei" || opts.canSeeInclusion) && (!opts.kind || c.kind === opts.kind))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * Muda uma célula da matriz. Só a direção; célula travada recusa. Guarda só a diferença em
 * relação ao padrão e registra quem mudou. Banco real: `definir_permissao(perfil, modulo, acao, permitido)`.
 */
export function setPermission(db: PermDb, a: PermissionActor, role: Role, module: PermissionModule, action: PermissionAction, allowed: boolean, at: Date) {
  if (!canEditPermissions(a)) throw new Error(PERMISSION_MSG.onlyDirection);
  const cell = cellState(role, module, action);
  if (!cell.applies) throw new Error(PERMISSION_MSG.notApplicable);
  if (cell.lock) throw new Error(cell.lock);
  if (roleAllows(db.permissionOverrides, role, module, action) === allowed) return null;
  db.permissionOverrides = db.permissionOverrides.filter((o) => !(o.role === role && o.module === module && o.action === action));
  if (allowed !== cell.byDefault) db.permissionOverrides.push({ role, module, action, allowed });
  const what = `${allowed ? "Liberou" : "Retirou"} “${moduleDef(module).label} — ${ACTION_LABEL[action]}” ${allowed ? "para" : "de"} ${ROLE_LABEL[role]}`;
  return pushChange(db, a, at, what);
}

/** Volta a matriz inteira ao padrão. Banco real: `restaurar_permissoes_padrao()`. */
export function restoreDefaultPermissions(db: PermDb, a: PermissionActor, at: Date) {
  if (!canEditPermissions(a)) throw new Error(PERMISSION_MSG.onlyDirection);
  const count = changedCells(db.permissionOverrides).length;
  db.permissionOverrides = [];
  return pushChange(db, a, at, `Restaurou as permissões padrão (${count} ${count === 1 ? "alteração desfeita" : "alterações desfeitas"})`);
}

/** Diferenças que de fato valem (ignora o que estiver guardado numa célula travada). */
export function changedCells(overrides: Overrides): PermissionOverride[] {
  return (overrides ?? []).filter((o) => {
    const cell = cellState(o.role, o.module, o.action);
    return cell.applies && !cell.lock && o.allowed !== cell.byDefault;
  });
}

export interface MatrixCell extends CellState {
  action: PermissionAction;
  allowed: boolean;
  changed: boolean;
}

export interface MatrixRow {
  module: PermissionModule;
  label: string;
  hint: string;
  cells: MatrixCell[];
}

/** A matriz de um perfil, pronta para a tela. */
export function permissionMatrix(overrides: Overrides, role: Role): MatrixRow[] {
  return PERMISSION_MODULES.map((m) => ({
    module: m.id,
    label: m.label,
    hint: m.hint,
    cells: PERMISSION_ACTIONS.map((action) => {
      const cell = cellState(role, m.id, action);
      const allowed = roleAllows(overrides, role, m.id, action);
      return { ...cell, action, allowed, changed: cell.applies && allowed !== cell.byDefault };
    }),
  }));
}

/** Dados salvos antes da matriz existir ganham a matriz padrão (nenhuma diferença). */
export function withPermissionDefaults(db: DB): DB {
  return { ...db, permissionOverrides: db.permissionOverrides ?? [], permissionLog: db.permissionLog ?? [] };
}
