import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Mic,
  CheckCheck,
  Bell,
  Radar,
  MessageCircle,
  Settings,
  Sprout,
  ClipboardList,
} from "lucide-react";
import type { ReactNode } from "react";
import { ROLE_LABEL, type Role } from "@/data/types";
import { canSeeRetention, currentUserName, overview, setRole, useAppState } from "@/data/store";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NAV = [
  { to: "/", label: "Visão geral", icon: LayoutDashboard, mobile: true },
  { to: "/turmas", label: "Turmas", icon: GraduationCap, mobile: false },
  { to: "/alunos", label: "Alunos", icon: Users, mobile: true },
  { to: "/registros", label: "Registros", icon: Mic, mobile: true },
  { to: "/aprovacoes", label: "Aprovações", icon: CheckCheck, mobile: false },
  { to: "/alertas", label: "Alertas", icon: Bell, mobile: true },
  { to: "/avaliacoes", label: "Avaliações", icon: ClipboardList, mobile: false },
  { to: "/radar", label: "Radar de rematrícula", icon: Radar, mobile: false, retentionOnly: true },
  { to: "/conversas", label: "Conversas", icon: MessageCircle, mobile: false },
  { to: "/configuracoes", label: "Configurações", icon: Settings, mobile: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ov = overview(state);

  const items = NAV.filter((n) => !("retentionOnly" in n && n.retentionOnly) || canSeeRetention(state));

  const badgeFor = (to: string) =>
    to === "/alertas" ? ov.openAlerts : to === "/aprovacoes" ? ov.pending : 0;

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração com dados fictícios
      </div>

      <div className="flex pt-8">
        {/* Navegação lateral (computador) */}
        <aside className="sticky top-8 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex">
          <Link to="/" className="focus-calm mb-6 flex items-center gap-2.5 px-2">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sprout className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-display text-lg font-semibold leading-none text-sidebar-foreground">
                Trilha
              </span>
              <span className="text-xs text-muted-foreground">{state.db.school.name}</span>
            </span>
          </Link>

          <nav className="flex flex-1 flex-col gap-1" aria-label="Navegação principal">
            {items.map((n) => {
              const count = badgeFor(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                    "focus-calm flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive(n.to)
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
                  )}
                >
                  <n.icon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1">{n.label}</span>
                  {count > 0 && (
                    <span className="rounded-full bg-attention-soft px-1.5 py-0.5 text-[11px] font-semibold text-attention-foreground">
                      {count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <p className="px-3 pt-4 text-xs text-muted-foreground">
            Decisões sobre crianças são sempre de uma pessoa. O sistema só organiza o que foi
            observado.
          </p>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-8 z-40 flex items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur lg:px-8">
            <Link to="/" className="focus-calm flex items-center gap-2 lg:hidden">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Sprout className="size-4" aria-hidden />
              </span>
              <span className="font-display text-base font-semibold">Trilha</span>
            </Link>

            <div className="ml-auto flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold leading-tight">{currentUserName(state)}</p>
                <p className="text-xs text-muted-foreground">{state.db.school.name}</p>
              </div>
              <label className="sr-only" htmlFor="perfil">
                Perfil de acesso
              </label>
              <Select value={state.role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger id="perfil" className="w-[170px] bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["direcao", "coordenacao", "professora", "psicologa"] as Role[]).map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </header>

          <main className="min-w-0 flex-1 px-4 pb-28 pt-6 lg:px-8 lg:pb-12">{children}</main>
        </div>
      </div>

      {/* Navegação inferior (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex border-t border-border bg-card lg:hidden"
        aria-label="Navegação principal"
      >
        {items
          .filter((n) => n.mobile)
          .map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={cn(
                "focus-calm flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                isActive(n.to) ? "text-primary" : "text-muted-foreground",
              )}
            >
              <n.icon className="size-5" aria-hidden />
              {n.label}
            </Link>
          ))}
        <Link
          to="/configuracoes"
          className={cn(
            "focus-calm flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
            isActive("/configuracoes") ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Settings className="size-5" aria-hidden />
          Ajustes
        </Link>
      </nav>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold lg:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
