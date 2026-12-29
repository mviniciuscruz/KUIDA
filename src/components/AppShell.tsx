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
  UserCog,
  HeartPulse,
  ChevronDown,
  Lightbulb,
  BarChart3,
  NotebookPen,
  HandHeart,
  PanelLeftClose,
  PanelLeftOpen,
  Grid3x3,
  LifeBuoy,
  AudioWaveform,
  Lock,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { KuidaLogo } from "@/components/KuidaLogo";
import { NewReportDialog } from "@/components/NewReportDialog";
import { SETTINGS_SECTIONS } from "@/components/settings/sections";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { HelpButton } from "@/components/help/Help";
import { UserMenu } from "@/components/UserMenu";
import { can, canOpen, getOpenRestrictedCount, getPedagogyQueue, getPendingRecords, getNewFollowUpsCount, getNewSuggestionsCount, overview, useAppState } from "@/data/store";
import { cn } from "@/lib/utils";

/** Cada item aparece só para quem a matriz de permissões deixa abrir a tela (canOpen). */
const NAV = [
  { to: "/", label: "Visão geral", icon: LayoutDashboard },
  { to: "/turmas", label: "Turmas", icon: GraduationCap },
  { to: "/alunos", label: "Alunos", icon: Users },
  { to: "/registros", label: "Registros", icon: Mic },
  { to: "/rodada", label: "Rodada de áudios", icon: AudioLines },
  { to: "/audio-turma", label: "Áudio da turma", icon: AudioWaveform },
  { to: "/mapa-turma", label: "Mapa da turma", icon: Grid3x3 },
  { to: "/reunioes", label: "Reuniões com a família", icon: Handshake },
  { to: "/diario", label: "Diário do dia", icon: NotebookPen },
  { to: "/sugestoes", label: "Sugestões da semana", icon: Lightbulb },
  { to: "/paineis", label: "Painéis", icon: BarChart3 },
  { to: "/acompanhamento", label: "Acompanhamento psicológico", icon: HandHeart },
  { to: "/aprovacoes", label: "Aprovações", icon: CheckCheck },
  { to: "/alertas", label: "Alertas", icon: Bell },
  { to: "/casos-restritos", label: "Casos restritos", icon: Lock },
  { to: "/ficha-familia", label: "Ficha da família", icon: NotebookTabs },
  { to: "/avaliacoes", label: "Avaliações", icon: ClipboardList },
  { to: "/radar", label: "Radar de rematrícula", icon: Radar },
  { to: "/deslocamento", label: "Deslocamento", icon: MapPin },
  { to: "/conversas", label: "Conversas", icon: MessageCircle },
  { to: "/inclusao", label: "Inclusão na escola", icon: HeartPulse },
  { to: "/pessoas", label: "Pessoas", icon: UserCog },
  { to: "/ajuda", label: "Central de ajuda", icon: LifeBuoy },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

/** A escolha de recolher o menu lateral fica guardada neste navegador. */
const SIDEBAR_KEY = "kuida-sidebar-recolhido-v1";

function readCollapsed() {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(SIDEBAR_KEY) === "1";
  } catch {
    return false;
  }
}

const itemBase = "focus-calm flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors";
const itemIdle = "text-sidebar-foreground/80 hover:bg-sidebar-accent/60";
const itemActive = "bg-sidebar-accent text-sidebar-accent-foreground";
const itemFeatured = "bg-gradient-calm font-semibold text-primary ring-1 ring-primary/25";

/** Só o ícone, com o nome da tela numa dica ao passar o mouse ou focar. */
function IconTip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>{label}</TooltipContent>
    </Tooltip>
  );
}

function SideLink({
  to,
  label,
  icon: Icon,
  active,
  featured,
  count,
  collapsed,
}: {
  to: (typeof NAV)[number]["to"];
  label: string;
  icon: LucideIcon;
  active: boolean;
  featured: boolean;
  count: number;
  collapsed: boolean;
}) {
  if (collapsed) {
    return (
      <IconTip label={count > 0 ? `${label} (${count})` : label}>
        <Link
          to={to}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          className={cn(itemBase, "relative justify-center px-0", active ? itemActive : itemIdle, featured && itemFeatured)}
        >
          <Icon className="size-5 shrink-0" aria-hidden />
          {(count > 0 || featured) && (
            <span className={cn("absolute right-2 top-2 size-2 rounded-full", featured ? "bg-honey" : "bg-attention")} aria-hidden />
          )}
        </Link>
      </IconTip>
    );
  }
  return (
    <Link to={to} aria-current={active ? "page" : undefined} className={cn(itemBase, active ? itemActive : itemIdle, featured && itemFeatured)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 leading-snug">{label}</span>
      {featured && (
        <span className="shrink-0 rounded-full bg-honey px-1.5 py-0.5 text-[11px] font-semibold text-honey-foreground">Sua vez</span>
      )}
      {count > 0 && (
        <span className="shrink-0 rounded-full bg-attention-soft px-1.5 py-0.5 text-[11px] font-semibold text-attention-foreground">{count}</span>
      )}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const state = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const inSettings = pathname === "/configuracoes" || pathname.startsWith("/configuracoes/");
  const [settingsOpen, setSettingsOpen] = useState(inSettings);
  const ov = overview(state);
  const newSuggestions = getNewSuggestionsCount(state);

  useEffect(() => {
    if (inSettings) setSettingsOpen(true);
  }, [inSettings]);

  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      try {
        window.localStorage.setItem(SIDEBAR_KEY, prev ? "0" : "1");
      } catch {
        // sem armazenamento local, a escolha vale só até recarregar
      }
      return !prev;
    });

  const items = NAV.filter((n) => canOpen(n.to, state));
  const settingsItems = SETTINGS_SECTIONS.filter((x) => can(x.module, "ver", state));
  /** A rodada é a tarefa principal da professora: fica em destaque para ela. */
  const featured = (to: string) => to === "/rodada" && state.role === "professora";
  const mobileThird = featured("/rodada") && items.some((n) => n.to === "/rodada")
    ? ({ to: "/rodada", label: "Rodada", icon: AudioLines } as const)
    : ({ to: "/registros", label: "Registros", icon: Mic } as const);

  const badgeFor = (to: string) =>
    to === "/alertas" ? ov.openAlerts : to === "/aprovacoes" ? ov.pending + getPendingRecords(state).length + getPedagogyQueue(state).length : to === "/casos-restritos" ? getOpenRestrictedCount(state) : to === "/sugestoes" ? newSuggestions : to === "/acompanhamento" ? getNewFollowUpsCount(state) : 0;

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`));

  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent print:hidden px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração com dados fictícios
      </div>

      <div className="flex pt-8 print:pt-0">
        {/* Navegação lateral (computador): fixa na altura da janela, com rolagem própria na lista */}
        <TooltipProvider delayDuration={150}>
          <aside
            data-collapsed={collapsed}
            className={cn(
              "sticky top-8 hidden h-[calc(100dvh-2rem)] shrink-0 flex-col border-r border-sidebar-border bg-sidebar py-4 transition-[width] duration-200 lg:flex print:hidden!",
              collapsed ? "w-[4.5rem] px-2" : "w-64 px-3 xl:w-72",
            )}
          >
            <div className={cn("mb-4 shrink-0", collapsed ? "flex flex-col items-center gap-2" : "px-2")}>
              <div className={cn("flex items-start gap-2", collapsed ? "flex-col items-center" : "justify-between")}>
                <Link to="/" className="focus-calm inline-flex" aria-label="Kuida — Visão geral">
                  <KuidaLogo size={collapsed ? "sm" : "lg"} className={collapsed ? "[&_.kuida-logo-name]:hidden" : undefined} />
                </Link>
                {collapsed ? (
                  <IconTip label="Expandir menu">
                    <Button variant="ghost" size="icon" className="size-10 text-muted-foreground" aria-label="Expandir menu" aria-expanded={false} onClick={toggleCollapsed}>
                      <PanelLeftOpen className="size-5" aria-hidden />
                    </Button>
                  </IconTip>
                ) : (
                  <IconTip label="Recolher menu (só ícones)">
                    <Button variant="ghost" size="icon" className="size-10 shrink-0 text-muted-foreground" aria-label="Recolher menu" aria-expanded onClick={toggleCollapsed}>
                      <PanelLeftClose className="size-5" aria-hidden />
                    </Button>
                  </IconTip>
                )}
              </div>
              {!collapsed && (
                <>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">acolhe o aluno, ajuda a professora, aproxima a família</p>
                  <p className="mt-2 text-xs text-muted-foreground">{state.db.school.name}</p>
                </>
              )}
            </div>

            <div className="mb-4 shrink-0">
              <NewReportDialog
                trigger={
                  collapsed ? (
                    <Button size="icon" className="mx-auto flex size-11" aria-label="Novo relato" title="Novo relato"><Plus className="size-5" aria-hidden /></Button>
                  ) : (
                    <Button className="w-full"><Plus className="size-4" aria-hidden />Novo relato</Button>
                  )
                }
              />
            </div>

            <nav className="-mr-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain pr-1" aria-label="Navegação principal">
              {items.map((n) => {
                if (n.to !== "/configuracoes" || collapsed) {
                  return <SideLink key={n.to} to={n.to} label={n.label} icon={n.icon} active={isActive(n.to)} featured={featured(n.to)} count={badgeFor(n.to)} collapsed={collapsed} />;
                }
                return (
                  <div key={n.to}>
                    <button
                      type="button"
                      aria-expanded={settingsOpen}
                      aria-controls="menu-configuracoes"
                      onClick={() => setSettingsOpen((v) => !v)}
                      className={cn(itemBase, "w-full text-left", inSettings && !settingsOpen ? itemActive : itemIdle)}
                    >
                      <n.icon className="size-4 shrink-0" aria-hidden />
                      <span className="min-w-0 flex-1 leading-snug">{n.label}</span>
                      <ChevronDown className={cn("size-4 shrink-0 transition-transform", settingsOpen && "rotate-180")} aria-hidden />
                    </button>
                    {settingsOpen && (
                      <ul id="menu-configuracoes" className="ml-5 mt-1 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
                        {settingsItems.map((x) => (
                          <li key={x.to}>
                            <Link
                              to={x.to}
                              aria-current={isActive(x.to) ? "page" : undefined}
                              className={cn(itemBase, "min-h-10 gap-2.5 px-2.5 py-1.5", isActive(x.to) ? itemActive : itemIdle)}
                            >
                              <x.icon className="size-4 shrink-0" aria-hidden />
                              <span className="min-w-0 flex-1 leading-snug">{x.label}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>

            {!collapsed && (
              <p className="shrink-0 px-3 pt-3 text-xs text-muted-foreground">
                Decisões sobre crianças são sempre de uma pessoa. O sistema só organiza o que foi observado.
              </p>
            )}
          </aside>
        </TooltipProvider>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-8 z-40 flex print:hidden items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:px-8">
            <Link to="/" className="focus-calm flex items-center gap-2 lg:hidden">
              <KuidaLogo size="sm" />
            </Link>

            <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
              <HelpButton />
              <UserMenu />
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
