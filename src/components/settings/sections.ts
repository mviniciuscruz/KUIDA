import { Building2, GraduationCap, HeartHandshake, type LucideIcon, MessageCircleQuestion, Plug, ShieldCheck, UserCog } from "lucide-react";
import type { PermissionModule } from "@/data/types";

/** Submenus de Configurações: o mesmo conjunto alimenta o menu lateral e a tela de entrada. */
export interface SettingsSection {
  to:
    | "/configuracoes/escola"
    | "/configuracoes/turmas-e-alunos"
    | "/configuracoes/usuarios-e-perfis"
    | "/configuracoes/permissoes"
    | "/configuracoes/perguntas-de-recorrencia"
    | "/configuracoes/integracoes"
    | "/configuracoes/comunicacao-com-familias";
  label: string;
  description: string;
  icon: LucideIcon;
  /** módulo da matriz que abre esta tela */
  module: PermissionModule;
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  { to: "/configuracoes/escola", label: "Escola", description: "Dados da escola, horário das mensagens às professoras e nome do plano individual.", icon: Building2, module: "configuracoes" },
  { to: "/configuracoes/turmas-e-alunos", label: "Turmas e alunos", description: "Turmas, professoras de cada uma e importação de alunos por planilha.", icon: GraduationCap, module: "configuracoes" },
  { to: "/configuracoes/usuarios-e-perfis", label: "Usuários e perfis", description: "O que cada perfil faz e quem tem cada um.", icon: UserCog, module: "configuracoes" },
  { to: "/configuracoes/permissoes", label: "Permissões", description: "O que cada perfil pode ver e fazer em cada tela.", icon: ShieldCheck, module: "permissoes" },
  { to: "/configuracoes/perguntas-de-recorrencia", label: "Perguntas de recorrência", description: "Perguntas da rodada de áudios e de quanto em quanto tempo voltam.", icon: MessageCircleQuestion, module: "configuracoes" },
  { to: "/configuracoes/integracoes", label: "Integrações", description: "Sistema acadêmico da escola: sincronização, importações e pendências.", icon: Plug, module: "configuracoes" },
  { to: "/configuracoes/comunicacao-com-familias", label: "Comunicação com famílias", description: "Envio da ficha da família e o que o portal mostra aos responsáveis.", icon: HeartHandshake, module: "configuracoes" },
];
