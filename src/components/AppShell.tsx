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
  ClipboardList,
  Menu,
  Plus,
  NotebookTabs,
  AudioLines,
  Handshake,
  MapPin,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { KuidaLogo } from "@/components/KuidaLogo";
import { NewReportDialog } from "@/components/NewReportDialog";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { ROLE_LABEL, type Role } from "@/data/types";
import { canSeeCommute, canSeeRetention, currentUserName, overview, setRole, useAppState } from "@/data/store";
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
  { to: "/rodada", label: "Rodada de áudios", icon: AudioLines, mobile: true, roundRoles: true },
  { to: "/reunioes", label: "Reuniões com a família", icon: Handshake, mobile: false, roundRoles: true },
  { to: "/aprovacoes", label: "Aprovações", icon: CheckCheck, mobile: false },
  { to: "/alertas", label: "Alertas", icon: Bell, mobile: true },
  { to: "/ficha-familia", label: "Ficha da família", icon: NotebookTabs, mobile: false },
  { to: "/avaliacoes", label: "Avaliações", icon: ClipboardList, mobile: false },
  { to: "/radar", label: "Radar de rematrícula", icon: Radar, mobile: false, retentionOnly: true },
  { to: "/deslocamento", label: "Deslocamento", icon: MapPin, mobile: false, directionOnly: true },
  { to: "/conversas", label: "Conversas", icon: MessageCircle, mobile: false },
  { to: "/configuracoes", label: "Configurações", icon: Settings, mobile: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const ov = overview(state);

  const items = NAV.filter(
    (n) =>
      (!("retentionOnly" in n && n.retentionOnly) || canSeeRetention(state)) &&
      (!("directionOnly" in n && n.directionOnly) || canSeeCommute(state)) &&
      (!("roundRoles" in n && n.roundRoles) || state.role !== "psicologa"),
  );
  /** A rodada é a tarefa principal da professora: fica em destaque para ela. */
  const featured = (to: string) => to === "/rodada" && state.role === "professora";
  const mobileThird = featured("/rodada")
    ? ({ to: "/rodada", label: "Rodada", icon: AudioLines } as const)
    : ({ to: "/registros", label: "Registros", icon: Mic } as const);

  const badgeFor = (to: string) =>
    to === "/alertas" ? ov.openAlerts : to === "/aprovacoes" ? ov.pending : 0;

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent print:hidden px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração com dados fictícios
      </div>

      <div className="flex pt-8 print:pt-0">
        {/* Navegação lateral (computador) */}
        <aside className="sticky top-8 hidden print:hidden! h-[calc(100vh-2rem)] w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 lg:flex">
          <div className="mb-6 px-2">
            <Link to="/" className="focus-calm inline-flex">
              <KuidaLogo size="lg" />
            </Link>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              acolhe o aluno, ajuda a professora, aproxima a família
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{state.db.school.name}</p>
          </div>

          <NewReportDialog trigger={<Button className="mb-5 w-full"><Plus className="size-4" aria-hidden />Novo relato</Button>} />
          <nav className="flex flex-1 flex-col gap-1" aria-label="Navegação principal">
            {items.map((n) => {
              const count = badgeFor(n.to);
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                     "focus-calm flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive(n.to)
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60",
                    featured(n.to) && "bg-gradient-calm font-semibold text-primary ring-1 ring-primary/25",
                  )}
                >
                  <n.icon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1">{n.label}</span>
                  {featured(n.to) && (
                    <span className="rounded-full bg-honey px-1.5 py-0.5 text-[11px] font-semibold text-honey-foreground">
                      Sua vez
                    </span>
                  )}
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
          <header className="sticky top-8 z-40 flex print:hidden items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:px-8">
            <Link to="/" className="focus-calm flex items-center gap-2 lg:hidden">
              <KuidaLogo size="sm" />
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

          <main className="min-w-0 flex-1 px-5 pb-28 pt-6 lg:px-8 lg:pb-12 print:p-0"><div className="mx-auto max-w-7xl">{children}</div></main>
        </div>
      </div>

      {/* Navegação inferior (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 flex border-t border-border bg-card lg:hidden print:hidden!"
        aria-label="Navegação principal"
      >
        {items
          .filter((n) => n.to === "/" || n.to === "/alunos")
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
              {n.to === "/" ? "Início" : n.label}
            </Link>
          ))}
        <div className="flex flex-1 justify-center">
          <NewReportDialog trigger={<Button size="icon" className="-mt-4 size-12 rounded-full shadow-raised" aria-label="Novo relato" title="Novo relato"><Plus className="size-6" aria-hidden /></Button>} />
        </div>
        <Link
          to={mobileThird.to}
          className={cn(
            "focus-calm flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
            isActive(mobileThird.to) ? "text-primary" : "text-muted-foreground",
          )}
        >
          <mobileThird.icon className="size-5" aria-hidden />
          {mobileThird.label}
        </Link>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" className="h-auto flex-1 flex-col gap-1 rounded-none py-2.5 text-[11px] text-muted-foreground"><Menu className="size-5" aria-hidden />Mais</Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-lg">
            <SheetHeader><SheetTitle>Menu da escola</SheetTitle><SheetDescription>{state.db.school.name}</SheetDescription></SheetHeader>
            <nav className="mt-4 grid grid-cols-2 gap-2" aria-label="Todas as páginas">
              {items.map((n) => <Button asChild variant={isActive(n.to) ? "secondary" : "ghost"} className={cn("h-auto min-h-12 justify-start whitespace-normal text-left", featured(n.to) && "bg-gradient-calm font-semibold text-primary ring-1 ring-primary/25")} key={n.to}><Link to={n.to} onClick={() => setMenuOpen(false)}><n.icon className="size-4 shrink-0" aria-hidden /><span>{n.label}</span>{badgeFor(n.to) > 0 && <span className="ml-auto text-attention-foreground">{badgeFor(n.to)}</span>}</Link></Button>)}
            </nav>
          </SheetContent>
        </Sheet>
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
        <h1 className="text-3xl font-semibold text-primary">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
