import { TrajectoryPortalLinks } from "@/components/trajectory/Trajectory";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, BookImage, CalendarClock, CalendarDays, CheckCircle2, Download, FileText, GitCompareArrows, GraduationCap, HeartHandshake, Home, MessageCircleHeart, MessageSquare, Minus, Send, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { FamilyDayCard } from "@/components/diary/Diary";
import { tipAgeLabel, type FamilyTip } from "@/data/dicas";
import { toast } from "sonner";
import { GradesMatrix } from "@/components/academic/GradesMatrix";
import { SituationBadge } from "@/components/SituationBadge";
import { FamilyPeiCard } from "@/components/inclusion/FamilyPeiCard";
import { initialsOf } from "@/components/people/roles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PortfolioTimeline } from "@/components/pedagogy/PortfolioTimeline";
import { Textarea } from "@/components/ui/textarea";
import {
  COMPARISON_MAX_DAYS,
  TESTIMONIAL_MAX,
  customPeriodId,
  familyAttendanceWarning,
  formatPortalDay,
  formatPortalMoment,
  type ComparisonMetric,
  type FamilyComparison,
  type FamilyPanel,
  type PortalChild,
  type PortalDocument,
  type PortalMeeting,
  type PortalNote,
} from "@/data/portal";
import { FAMILY_SITUATION_LABEL, type FamilyMonthIndicator } from "@/data/evolucao";
import { NOTE_TEXT_MAX } from "@/data/recados";
import {
  currentPerson,
  familyAnswerConsent,
  familyOpenSummary,
  familySendNote,
  familySendTestimonial,
  getFamilyChildren,
  getFamilyComparison,
  getFamilyPanel,
  logFamilyPortalView,
  useAppState,
} from "@/data/store";
import { DAILY_NOTE_REASONS, DAILY_NOTE_REASON_LABEL, type DailyNoteReason, type Situation } from "@/data/types";

export const PORTAL_TABS = [
  { id: "inicio", label: "Início", icon: Home },
  { id: "comparativo", label: "Comparativo", icon: GitCompareArrows },
  { id: "evolucao", label: "Evolução", icon: TrendingUp },
  { id: "dicas", label: "Como ajudar em casa", icon: HeartHandshake },
  { id: "notas", label: "Notas e faltas", icon: GraduationCap },
  { id: "portfolio", label: "Portfólio", icon: BookImage },
  { id: "documentos", label: "Documentos", icon: FileText },
  { id: "recados", label: "Recados", icon: MessageSquare },
  { id: "reunioes", label: "Reuniões", icon: CalendarDays },
] as const;
export type PortalTab = (typeof PORTAL_TABS)[number]["id"];

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir. Tente de novo.");

/** O portal lê só o que as funções da família devolvem — nunca os dados da escola. */
export function useFamilyChildren(): PortalChild[] {
  const state = useAppState();
  try {
    return getFamilyChildren(state);
  } catch {
    return [];
  }
}

export function useFamilyPanel(studentId: string | undefined): FamilyPanel | null {
  const state = useAppState();
  if (!studentId) return null;
  try {
    return getFamilyPanel(studentId, state);
  } catch {
    return null;
  }
}

/** Grava "Família visualizou" uma vez a cada criança aberta. */
export function useLogFamilyView(studentId: string | undefined, what: string) {
  useEffect(() => {
    if (!studentId) return;
    try {
      logFamilyPortalView(studentId, what);
    } catch {
      // sem acesso: nada a registrar
    }
  }, [studentId, what]);
}

export function FamilyPortal({
  childId,
  tab,
  period,
  compare,
  onChild,
  onTab,
  onCompare,
}: {
  childId?: string;
  tab?: string;
  /** período escolhido no comparativo; sem escolha, o mês atual */
  period?: string;
  /** período anterior escolhido; sem escolha, o imediatamente anterior */
  compare?: string;
  onChild: (id: string) => void;
  onTab: (tab: PortalTab) => void;
  onCompare: (period?: string, compare?: string) => void;
}) {
  const state = useAppState();
  const person = currentPerson(state);
  const children = useFamilyChildren();
  const child = children.find((c) => c.studentId === childId) ?? children[0];
  const panel = useFamilyPanel(child && !child.blocked ? child.studentId : undefined);
  const active: PortalTab = PORTAL_TABS.some((t) => t.id === tab) ? (tab as PortalTab) : "inicio";
  useLogFamilyView(panel?.child.studentId, "o portal");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold text-primary sm:text-3xl">Portal da Família</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {person ? `Olá, ${person.name.split(" ")[0]}. ` : ""}Aqui está o que a escola compartilhou com você.
        </p>
      </div>

      <TrajectoryPortalLinks {...(child && !child.blocked ? {studentId:child.studentId} : {})} />
      {children.length === 0 && (
        <p role="status" className="card-calm p-5 text-sm text-muted-foreground">
          Nenhuma criança disponível nesta conta no momento. Procure a secretaria da escola.
        </p>
      )}

      {children.length > 1 && (
        <div role="group" aria-label="Escolha a criança" className="flex gap-2 overflow-x-auto pb-1">
          {children.map((c) => {
            const on = c.studentId === child?.studentId;
            return (
              <button
                key={c.studentId}
                type="button"
                aria-pressed={on}
                onClick={() => onChild(c.studentId)}
                className={`focus-calm flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}
              >
                <span aria-hidden className={`flex size-8 items-center justify-center rounded-full text-xs ${on ? "bg-primary-foreground/20" : "bg-primary/10 text-primary"}`}>
                  {initialsOf(c.name)}
                </span>
                {c.firstName}
              </button>
            );
          })}
        </div>
      )}

      {child?.blocked && (
        <div role="status" className="card-calm p-5">
          <p className="text-base font-semibold">{child.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{child.message}.</p>
        </div>
      )}

      {panel && (
        <>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-gradient-calm p-4">
            <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-card text-sm font-semibold text-primary">
              {initialsOf(panel.child.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{panel.child.name}</p>
              <p className="text-sm text-muted-foreground">
                {panel.child.klassName}
                {panel.child.teacherName ? ` · Professora ${panel.child.teacherName}` : ""}
              </p>
            </div>
          </div>

          <Tabs value={active} onValueChange={(v) => onTab(v as PortalTab)}>
            <TabsList aria-label="Menu do portal" className="grid h-auto w-full grid-cols-4 gap-1.5 bg-transparent p-0 sm:flex sm:flex-wrap sm:justify-start">
              {PORTAL_TABS.map((t) => (
                <TabsTrigger
                  key={t.id}
                  value={t.id}
                  className="min-h-14 flex-col gap-1 whitespace-normal rounded-xl border border-border bg-card px-1.5 py-2 text-center text-[11px] leading-tight text-muted-foreground data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-raised sm:min-h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm"
                >
                  <t.icon className="size-5 shrink-0 sm:size-4" aria-hidden />
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="inicio">
              <HomeTab panel={panel} onTab={onTab} />
            </TabsContent>
            <TabsContent value="comparativo">
              <ComparisonTab panel={panel} {...(period ? { period } : {})} {...(compare ? { compare } : {})} onCompare={onCompare} />
            </TabsContent>
            <TabsContent value="evolucao">
              <EvolutionTab panel={panel} {...(period ? { period } : {})} {...(compare ? { compare } : {})} onCompare={onCompare} onTab={onTab} />
            </TabsContent>
            <TabsContent value="dicas">
              <TipsTab panel={panel} />
            </TabsContent>
            <TabsContent value="notas">
              <GradesTab panel={panel} />
            </TabsContent>
            <TabsContent value="portfolio">
              <PortfolioTab panel={panel} />
            </TabsContent>
            <TabsContent value="documentos">
              <DocumentsTab panel={panel} />
            </TabsContent>
            <TabsContent value="recados">
              <MessagesTab panel={panel} />
            </TabsContent>
            <TabsContent value="reunioes">
              <MeetingsTab panel={panel} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="card-calm p-4 sm:p-5">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;

function SoftWarning({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-3 flex gap-2 rounded-xl bg-honey/30 p-3 text-sm">
      <HeartHandshake className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

// ---------- Início ----------

function HomeTab({ panel, onTab }: { panel: FamilyPanel; onTab: (t: PortalTab) => void }) {
  const { home } = panel;
  const more = (tab: PortalTab, label: string) => (
    <button type="button" onClick={() => onTab(tab)} className="focus-calm min-h-11 px-1 text-sm font-semibold text-primary">
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      {panel.diary && (
        <section className="card-calm border-primary/40 p-4 sm:p-5" aria-labelledby="como-foi-o-dia">
          <h2 id="como-foi-o-dia" className="mb-3 text-lg font-semibold text-primary">Como foi o dia</h2>
          <FamilyDayCard days={panel.diary} firstName={panel.child.firstName} />
        </section>
      )}

      <section className="rounded-2xl bg-gradient-calm p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Últimos 30 dias</p>
        <p className="mt-1 text-lg font-semibold leading-snug">{home.headline}.</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ["Presenças", home.presences],
              ["Faltas", home.absences],
              ["Novidades", home.news],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-xl bg-card p-3">
              <dd className="text-2xl font-semibold text-primary">{n}</dd>
              <dt className="text-xs text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <button
        type="button"
        onClick={() => onTab("comparativo")}
        className="focus-calm min-h-12 rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm font-semibold text-primary"
      >
        Comparar este mês com o mês anterior
      </button>

      <Card title="Próxima reunião" action={more("reunioes", "Ver reuniões")}>
        {home.nextMeeting ? <MeetingCard meeting={home.nextMeeting} compact /> : <Empty>Nenhuma reunião marcada por enquanto.</Empty>}
      </Card>

      <Card title="Seu último recado" action={more("recados", "Enviar recado")}>
        {home.lastNote ? <NoteItem note={home.lastNote} /> : <Empty>Você ainda não enviou recados pelo portal.</Empty>}
      </Card>
    </div>
  );
}

// ---------- Como ajudar em casa ----------

function TipItem({ tip, showAge = false }: { tip: FamilyTip; showAge?: boolean }) {
  return (
    <li>
      <p className="text-sm font-semibold">{tip.title}{showAge && <span className="font-normal text-muted-foreground"> · {tipAgeLabel(tip)}</span>}</p>
      <p className="text-sm leading-relaxed">{tip.how}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Fonte:{" "}
        <a href={tip.url} target="_blank" rel="noopener noreferrer" className="focus-calm font-medium text-primary underline underline-offset-2">
          {tip.source}
        </a>
      </p>
    </li>
  );
}

function TipsTab({ panel }: { panel: FamilyPanel }) {
  const { tips, child } = panel;
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl bg-gradient-calm p-5">
        <h2 className="text-lg font-semibold">Como ajudar em casa</h2>
        <p className="mt-1 text-sm leading-relaxed">
          Ideias simples para o dia a dia de {child.firstName}, escolhidas para {tips.age === 1 ? "1 ano" : `${tips.age} anos`}. Cada uma traz a fonte, para quem quiser ler mais. Use o que fizer sentido para a sua família.
        </p>
      </section>
      {tips.areas.map((g) => (
        <Card key={g.area} title={g.label}>
          <ul className="flex flex-col gap-4">
            {g.tips.map((t) => <TipItem key={t.id} tip={t} showAge />)}
          </ul>
        </Card>
      ))}
    </div>
  );
}

// ---------- Comparativo ----------

function useFamilyComparison(studentId: string, period?: string, compare?: string): FamilyComparison | null {
  const state = useAppState();
  try {
    return getFamilyComparison(studentId, { ...(period ? { period } : {}), ...(compare ? { compare } : {}) }, state);
  } catch {
    return null;
  }
}

const selectClass = "focus-calm mt-1 min-h-12 w-full rounded-xl border border-border bg-card px-3 text-sm";
const CUSTOM = "datas";

function deltaText(m: ComparisonMetric) {
  if (m.delta === null) return m.previous === null ? "sem dado anterior" : "sem chamada";
  if (m.delta === 0) return "igual";
  const n = Math.abs(m.delta);
  if (m.unit === "%") return `${n} ${n === 1 ? "ponto" : "pontos"} ${m.delta > 0 ? "a mais" : "a menos"}`;
  return `${n} ${m.delta > 0 ? "a mais" : "a menos"}`;
}

function MetricCard({ m }: { m: ComparisonMetric }) {
  const show = (n: number | null) => (n === null ? "—" : `${n}${m.unit}`);
  const good = m.delta !== null && m.delta !== 0 && ((m.sense === "mais" && m.delta > 0) || (m.sense === "menos" && m.delta < 0));
  const care = m.delta !== null && m.delta !== 0 && m.sense !== "neutro" && !good;
  const Icon = m.delta === null || m.delta === 0 ? Minus : m.delta > 0 ? ArrowUp : ArrowDown;
  return (
    <li className="rounded-xl border border-border bg-surface p-3">
      <p className="text-xs font-semibold text-muted-foreground">{m.label}</p>
      <p className="mt-1 text-2xl font-semibold text-primary">{show(m.current)}</p>
      <p className="text-xs text-muted-foreground">antes: {show(m.previous)}</p>
      <p className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${good ? "bg-primary/10 text-primary" : care ? "bg-honey/40 text-foreground" : "bg-muted text-muted-foreground"}`}>
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {deltaText(m)}
      </p>
    </li>
  );
}

/** Seletor de período e do período anterior. O Comparativo e a Evolução usam o mesmo, com a mesma escolha. */
function PeriodPicker({
  id,
  data,
  period,
  onCompare,
}: {
  id: string;
  data: FamilyComparison;
  period?: string;
  onCompare: (period?: string, compare?: string) => void;
}) {
  const [pickDates, setPickDates] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const custom = pickDates || data.custom;
  const applyDates = () => {
    if (!from || !to || from > to) return toast.error("Escolha a data de início e a data de fim.");
    const days = Math.round((new Date(`${to}T00:00`).getTime() - new Date(`${from}T00:00`).getTime()) / 86_400_000);
    if (days >= COMPARISON_MAX_DAYS) return toast.error(`Escolha um período de até ${COMPARISON_MAX_DAYS} dias.`);
    onCompare(customPeriodId(from, to));
    return undefined;
  };
  return (
    <>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${id}-periodo`}>Período</Label>
            <select
              id={`${id}-periodo`}
              className={selectClass}
              value={custom ? CUSTOM : data.period.id}
              onChange={(e) => {
                if (e.target.value === CUSTOM) return setPickDates(true);
                setPickDates(false);
                // o mês atual é o padrão: não precisa ficar no endereço
                return onCompare(e.target.value === data.periods[0]?.id ? undefined : e.target.value);
              }}
            >
              {data.periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value={CUSTOM}>Escolher datas…</option>
            </select>
          </div>
          <div>
            <Label htmlFor={`${id}-anterior`}>Comparar com</Label>
            <select
              id={`${id}-anterior`}
              className={selectClass}
              disabled={data.compareOptions.length < 2}
              value={data.previous?.id ?? ""}
              onChange={(e) => onCompare(period, e.target.value === data.compareOptions[0]?.id ? undefined : e.target.value)}
            >
              {data.compareOptions.length === 0 && <option value="">Sem período anterior</option>}
              {data.compareOptions.map((p, i) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                  {i === 0 && data.compareOptions.length > 1 ? " — mês anterior" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {custom && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <Label htmlFor={`${id}-de`}>De</Label>
              <Input id={`${id}-de`} type="date" className="mt-1 min-h-12" value={from || (data.custom ? data.period.from : "")} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label htmlFor={`${id}-ate`}>Até</Label>
              <Input id={`${id}-ate`} type="date" className="mt-1 min-h-12" value={to || (data.custom ? data.period.to : "")} onChange={(e) => setTo(e.target.value)} />
            </div>
            <Button className="col-span-2 min-h-12 sm:col-span-1" onClick={applyDates}>
              Comparar
            </Button>
          </div>
        )}

    </>
  );
}

function ComparisonTab({
  panel,
  period,
  compare,
  onCompare,
}: {
  panel: FamilyPanel;
  period?: string;
  compare?: string;
  onCompare: (period?: string, compare?: string) => void;
}) {
  const data = useFamilyComparison(panel.child.studentId, period, compare);
  if (!data) return <Empty>Não foi possível montar o comparativo agora.</Empty>;

  const height = (b: { present: number; total: number }) => (b.total ? Math.max(6, (b.present / b.total) * 100) : 0);
  const bar = (b: { present: number; total: number }) => (b.total ? `${b.present} de ${b.total}` : "—");

  return (
    <div className="flex flex-col gap-4">
      <Card title="Comparar períodos">
        <PeriodPicker id="comparativo" data={data} {...(period ? { period } : {})} onCompare={onCompare} />

        <p className="mt-4 rounded-xl bg-gradient-calm p-3 text-sm font-semibold leading-snug" aria-live="polite">
          {data.headline}
        </p>
        {data.warning && <SoftWarning>{data.warning}.</SoftWarning>}
      </Card>

      <Card title={data.previous ? `${data.period.label} × ${data.previous.label}` : data.period.label}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {data.metrics.map((m) => (
            <MetricCard key={m.key} m={m} />
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Os números são só de {panel.child.firstName}. Não há comparação com outras crianças.</p>
      </Card>

      <Card title="Presença lado a lado">
        {data.buckets.length === 0 ? (
          <Empty>Ainda não há chamada registrada nestes períodos.</Empty>
        ) : (
          <>
            <ul className="flex items-end gap-3 overflow-x-auto pb-1" aria-label="Presenças nos dois períodos">
              {data.buckets.map((b) => (
                <li key={b.label} className="flex min-w-16 flex-1 flex-col items-center gap-1 text-center">
                  <span className="sr-only">
                    {b.label}: {bar(b.current)} em {data.period.label}
                    {data.previous ? `; ${bar(b.previous)} em ${data.previous.label}` : ""}
                  </span>
                  <span aria-hidden className="text-[11px] font-semibold leading-tight">
                    {bar(b.current)}
                    {data.previous && <span className="block font-normal text-muted-foreground">{bar(b.previous)}</span>}
                  </span>
                  <span aria-hidden className="flex h-24 w-full items-end justify-center gap-1">
                    <span className="flex h-full w-5 items-end overflow-hidden rounded-md bg-muted">
                      <span className="w-full rounded-md bg-primary" style={{ height: `${height(b.current)}%` }} />
                    </span>
                    {data.previous && (
                      <span className="flex h-full w-5 items-end overflow-hidden rounded-md bg-muted">
                        <span className="w-full rounded-md bg-primary/35" style={{ height: `${height(b.previous)}%` }} />
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] leading-tight text-muted-foreground">{b.label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-3 rounded-sm bg-primary" />
                {data.period.label}
              </span>
              {data.previous && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-3 rounded-sm bg-primary/35" />
                  {data.previous.label}
                </span>
              )}
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

// ---------- Evolução ----------

const TALLY: Situation[] = ["avancou", "estavel", "atencao"];

function MonthBadges({ label, months, many }: { label: string; months: FamilyMonthIndicator[]; many: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      {months.length === 0 ? (
        <p className="mt-1 text-xs text-muted-foreground">Ainda sem resumo liberado</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-1.5">
          {months.map((m) => (
            <li key={m.month}>
              <span className="flex flex-wrap items-center gap-1.5">
                {many && <span className="text-xs text-muted-foreground">{m.label}:</span>}
                <SituationBadge size="sm" situation={m.situation} label={FAMILY_SITUATION_LABEL[m.situation]} />
              </span>
              {m.items.length > 0 && (
                <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                  {m.items.map((i) => (
                    <li key={i.discipline ?? "geral"}>
                      {i.discipline}: {FAMILY_SITUATION_LABEL[i.situation].toLowerCase()}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TrackEvolutionCard({ data, firstName }: { data: FamilyComparison; firstName: string }) {
  const ev = data.evolution;
  const many = ev.tracks.some((t) => t.current.length > 1 || t.previous.length > 1);
  return (
    <Card title="Como foi em cada área">
      {ev.pendingMonths.length > 0 && (
        <p role="status" className="mb-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          A escola ainda está preparando o resumo de {ev.pendingMonths.join(" e ").toLowerCase()}. Assim que a coordenação aprovar, ele aparece aqui.
        </p>
      )}
      {ev.empty ? (
        <Empty>Ainda não há resumo aprovado pela escola neste período. Tente escolher outro mês acima.</Empty>
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
            {TALLY.map((k) => (
              <div key={k} className="rounded-xl bg-surface p-3">
                <dd className="text-2xl font-semibold text-primary">{ev.tally.current[k]}</dd>
                <dt className="text-xs text-muted-foreground">{FAMILY_SITUATION_LABEL[k]}</dt>
                {ev.tally.previous && <p className="mt-0.5 text-[11px] text-muted-foreground">antes: {ev.tally.previous[k]}</p>}
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-3">
            {ev.tracks.map((t) => {
              const news = data.evolution.newsByTrack[t.track] ?? 0;
              const TrendIcon = t.trend === "melhor" ? ArrowUp : t.trend === "apoio" ? HeartHandshake : Minus;
              return (
                <li key={t.track} className="rounded-xl border border-border bg-surface p-3">
                  <h3 className="text-sm font-semibold">{t.label}</h3>
                  <p className="text-xs text-muted-foreground">{t.description}</p>
                  <div className={`mt-3 grid gap-3 ${data.previous ? "grid-cols-2" : ""}`}>
                    <MonthBadges label={data.period.label} months={t.current} many={many} />
                    {data.previous && <MonthBadges label={data.previous.label} months={t.previous} many={many} />}
                  </div>
                  {t.trendText && (
                    <p className={`mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${t.trend === "melhor" ? "bg-primary/10 text-primary" : t.trend === "apoio" ? "bg-honey/40 text-foreground" : "bg-muted text-muted-foreground"}`}>
                      <TrendIcon className="size-3.5 shrink-0" aria-hidden />
                      {t.trendText}
                    </p>
                  )}
                  {news > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {news === 1 ? "1 novidade da escola nesta área" : `${news} novidades da escola nesta área`} neste período (veja abaixo).
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            São as mesmas marcações que a professora faz todo mês, só de {firstName}. “Pede mais apoio” não é nota: é um convite para conversarmos.
          </p>
        </>
      )}
    </Card>
  );
}

function GoalEvolutionCard({ data }: { data: FamilyComparison }) {
  const goals = data.evolution.goals;
  if (goals.length === 0) return null;
  const times = (n: number) => (n === 1 ? "1 vez" : `${n} vezes`);
  return (
    <Card title="Evolução das metas combinadas">
      <ul className="flex flex-col gap-3">
        {goals.map((g) => (
          <li key={g.objective} className="rounded-xl border border-border bg-surface p-3 text-sm">
            <p className="text-xs font-semibold text-primary">{g.area}</p>
            <p className="mt-0.5">{g.objective}</p>
            <p className="mt-2 text-sm font-semibold">
              {g.current.count === 0 ? "Sem anotação da professora neste período" : `A professora acompanhou esta meta ${times(g.current.count)} neste período`}
            </p>
            <p className="text-xs text-muted-foreground">
              {g.previous ? `Antes: ${times(g.previous.count)}. ` : ""}
              {g.current.last ? `Última anotação em ${formatPortalDay(g.current.last)}. ` : ""}
              Vamos rever juntos em {formatPortalDay(g.reviewDate)}.
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">Para saber como foi cada momento, converse com a professora ou peça uma reunião.</p>
    </Card>
  );
}

function EvolutionTab({
  panel,
  period,
  compare,
  onCompare,
  onTab,
}: {
  panel: FamilyPanel;
  period?: string;
  compare?: string;
  onCompare: (period?: string, compare?: string) => void;
  onTab: (t: PortalTab) => void;
}) {
  const { attendance, moods, news, summaries, academic } = panel;
  const data = useFamilyComparison(panel.child.studentId, period, compare);
  const frequency = data?.metrics.filter((m) => m.key === "frequencia" || m.key === "faltas") ?? [];
  return (
    <div className="flex flex-col gap-4">
      {data && (
        <>
          <Card title="Período da evolução">
            <PeriodPicker id="evolucao" data={data} {...(period ? { period } : {})} onCompare={onCompare} />
            <p className="mt-3 text-xs text-muted-foreground">
              Aqui aparece só o que a coordenação já aprovou e compartilhou com a família. Sem escolha, mostramos este mês comparado com o mês anterior.
            </p>
          </Card>

          <TrackEvolutionCard data={data} firstName={panel.child.firstName} />
          <GoalEvolutionCard data={data} />

          <Card title="Presença e faltas no período">
            <ul className="grid grid-cols-2 gap-2">
              {frequency.map((m) => (
                <MetricCard key={m.key} m={m} />
              ))}
            </ul>
            {data.warning && <SoftWarning>{data.warning}.</SoftWarning>}
          </Card>
        </>
      )}

      <Card
        title="Notas e faltas do ano"
        action={
          <button type="button" onClick={() => onTab("notas")} className="focus-calm min-h-11 px-1 text-sm font-semibold text-primary">
            Ver notas
          </button>
        }
      >
        {academic.kind === "infantil" ? (
          <Empty>{academic.message}.</Empty>
        ) : academic.attendance.rate === null ? (
          <Empty>As notas aparecem aqui quando a escola fechar o bimestre.</Empty>
        ) : (
          <>
            <p className="text-sm">
              Frequência no ano: <strong>{Math.round(academic.attendance.rate)}%</strong> ({academic.attendance.absences} faltas em {academic.attendance.classesGiven} aulas).
            </p>
            <p className="mt-1 text-xs text-muted-foreground">As notas são fechadas por bimestre, por isso não mudam com o período escolhido acima.</p>
          </>
        )}
      </Card>

      <Card title="Presença do mês">
        {attendance.weeks.length === 0 ? (
          <Empty>Ainda não há chamada registrada neste período.</Empty>
        ) : (
          <>
            <ul className="grid grid-cols-4 items-end gap-3" aria-label="Presenças por semana">
              {attendance.weeks.map((w) => (
                <li key={w.label} className="flex flex-col items-center gap-1 text-center">
                  <span className="text-xs font-semibold">
                    {w.present} de {w.total}
                  </span>
                  <span aria-hidden className="flex h-24 w-full max-w-12 items-end overflow-hidden rounded-lg bg-muted">
                    <span className="w-full rounded-lg bg-primary" style={{ height: `${w.total ? Math.max(6, (w.present / w.total) * 100) : 0}%` }} />
                  </span>
                  <span className="text-[11px] leading-tight text-muted-foreground">{w.label}</span>
                </li>
              ))}
            </ul>
            {attendance.rate !== null && <p className="mt-3 text-sm text-muted-foreground">Presença nestas semanas: {attendance.rate}%.</p>}
            {attendance.warning && <SoftWarning>{attendance.warning}.</SoftWarning>}
          </>
        )}
      </Card>

      {moods && (
        <Card title="Humor da chegada">
          {moods.length === 0 ? (
            <Empty>Ainda não há chegadas registradas.</Empty>
          ) : (
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {moods.map((m) => (
                <li key={m.date} className="flex shrink-0 flex-col items-center gap-1 rounded-xl bg-surface px-3 py-2">
                  <span className="text-2xl" role="img" aria-label={m.label}>
                    {m.emoji}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {m.date.slice(8, 10)}/{m.date.slice(5, 7)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card title="Novidades da escola">
        {news.length === 0 ? (
          <Empty>Quando a escola liberar uma novidade sobre {panel.child.firstName}, ela aparece aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {news.map((n) => (
              <li key={n.id} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  {formatPortalDay(n.date)} · {n.track}
                </p>
                <p className="mt-1 text-sm leading-relaxed">{n.text}</p>
                {n.tips.length > 0 && (
                  <div className="mt-3 rounded-xl bg-card p-3">
                    <p className="text-sm font-semibold">Como ajudar em casa</p>
                    <ul className="mt-2 flex flex-col gap-3">
                      {n.tips.map((t) => <TipItem key={t.id} tip={t} />)}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Resumos do mês">
        {summaries.length === 0 ? (
          <Empty>Os resumos aprovados pela coordenação aparecem aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {summaries.map((s) => (
              <li key={s.id}>
                <details
                  className="rounded-xl border border-border bg-surface"
                  onToggle={(e) => {
                    if (!e.currentTarget.open || s.readAt) return;
                    try {
                      familyOpenSummary(s.id);
                    } catch (err) {
                      toast.error(errorText(err));
                    }
                  }}
                >
                  <summary className="focus-calm grid min-h-12 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 text-sm font-semibold">
                    <span>{s.monthLabel}</span>
                    {s.readAt ? (
                      <span className="text-xs font-normal text-muted-foreground">Lido em {formatPortalDay(s.readAt)}</span>
                    ) : (
                      <span className="rounded-full bg-honey px-2 py-0.5 text-xs text-honey-foreground">Novo</span>
                    )}
                  </summary>
                  <p className="px-3 pb-3 text-sm leading-relaxed">{s.text}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------- Notas e faltas ----------

export function GradesTable({ panel }: { panel: FamilyPanel }) {
  const view = panel.academic;
  if (view.kind === "infantil") return <Empty>{view.message}.</Empty>;
  if (view.subjects.length === 0) return <Empty>As notas aparecem aqui quando a escola fechar o bimestre.</Empty>;
  return <GradesMatrix view={view} compact />;
}

function GradesTab({ panel }: { panel: FamilyPanel }) {
  const view = panel.academic;
  const warning = familyAttendanceWarning(view);
  return (
    <div className="flex flex-col gap-4">
      <Card title={view.kind === "fundamental" ? `Notas e faltas de ${view.year}` : "Notas e faltas"}>
        <GradesTable panel={panel} />
        {view.kind === "fundamental" && view.attendance.rate !== null && (
          <p className="mt-3 text-sm text-muted-foreground">
            Frequência no ano: {Math.round(view.attendance.rate)}% ({view.attendance.absences} faltas em {view.attendance.classesGiven} aulas).
          </p>
        )}
        {warning && <SoftWarning>{warning}.</SoftWarning>}
      </Card>
      {view.kind === "fundamental" && <p className="px-1 text-xs text-muted-foreground">As notas vêm do sistema acadêmico da escola. Se algo parecer errado, fale com a secretaria.</p>}
    </div>
  );
}

// ---------- Portfólio ----------

function PortfolioTab({ panel }: { panel: FamilyPanel }) {
  const { reports, portfolio } = panel.pedagogy;
  return (
    <div className="flex flex-col gap-4">
      {reports.length > 0 && (
        <Card title="Pareceres descritivos">
          <ul className="flex flex-col gap-2">
            {reports.map((r) => (
              <li key={r.id}>
                <Link
                  to="/familia/parecer"
                  search={{ filho: panel.child.studentId, id: r.id }}
                  className="focus-calm grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left"
                >
                  <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{r.title}</span>
                    <span className="block text-xs text-muted-foreground">{formatPortalDay(r.date)} · Abrir para ler ou imprimir</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title={`Portfólio de ${panel.child.firstName}`}>
        <PortfolioTimeline items={portfolio} />
      </Card>
    </div>
  );
}

// ---------- Documentos ----------

export function DocumentBody({ doc }: { doc: PortalDocument }) {
  if (doc.kind === "parecer") return <p className="text-sm leading-relaxed">{doc.text}</p>;
  const blocks: [string, string[]][] = [
    ["Pauta", doc.agenda],
    ["O que foi conversado", doc.points],
    ["Combinados", doc.agreements],
    ["Próximos passos", doc.nextSteps],
  ];
  return (
    <div className="flex flex-col gap-3 text-sm">
      {blocks.map(([title, items]) =>
        items.length ? (
          <div key={title}>
            <h3 className="font-semibold">{title}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </div>
  );
}

function DocumentsTab({ panel }: { panel: FamilyPanel }) {
  const [open, setOpen] = useState<PortalDocument | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <Card title="Documentos">
        {panel.documents.length === 0 ? (
          <Empty>As atas das reuniões de que você participou e os pareceres assinados aparecem aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {panel.documents.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setOpen(d)}
                  className="focus-calm grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left"
                >
                  <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{d.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatPortalDay(d.date)} · {d.status}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {panel.inclusionPlan && <Card title="Plano de inclusão — metas e combinados"><FamilyPeiCard view={panel.inclusionPlan} /></Card>}

      <Button asChild className="min-h-12 w-full sm:w-auto sm:self-start">
        <Link to="/familia/dossie" search={{ filho: panel.child.studentId }}>
          <Download className="size-4" aria-hidden />
          Baixar dossiê (PDF)
        </Link>
      </Button>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{open?.title}</DialogTitle>
            <DialogDescription>{open ? `${formatPortalDay(open.date)} · ${open.status}` : ""}</DialogDescription>
          </DialogHeader>
          {open && <DocumentBody doc={open} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- Recados ----------

function NoteItem({ note }: { note: PortalNote }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-xs text-muted-foreground">Enviado em {formatPortalMoment(note.sentAt)}</p>
      <p className="mt-1 text-sm font-semibold">{note.reasons.map((r) => DAILY_NOTE_REASON_LABEL[r]).join(" · ")}</p>
      {note.text && <p className="mt-1 text-sm leading-relaxed">{note.text}</p>}
      <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${note.seenAt ? "text-primary" : "text-muted-foreground"}`}>
        {note.seenAt && <CheckCircle2 className="size-4" aria-hidden />}
        {note.status}
      </p>
      {note.reply && (
        <p className="mt-2 rounded-lg bg-card p-2 text-sm">
          <span className="font-semibold">Professora: </span>
          {note.reply}
        </p>
      )}
    </div>
  );
}

function MessagesTab({ panel }: { panel: FamilyPanel }) {
  const studentId = panel.child.studentId;
  const [reasons, setReasons] = useState<DailyNoteReason[]>([]);
  const [text, setText] = useState("");
  const [story, setStory] = useState("");

  const sendNote = () => {
    try {
      familySendNote(studentId, { reasons, ...(text.trim() ? { text } : {}) });
      setReasons([]);
      setText("");
      toast.success("Recado enviado. A professora recebe no início da aula.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const sendStory = () => {
    try {
      familySendTestimonial(studentId, story);
      setStory("");
      toast.success("Mensagem enviada para a escola.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="Recado do dia">
        <p className="mb-3 text-sm text-muted-foreground">Conte como {panel.child.firstName} está hoje. A professora recebe no início da aula.</p>
        <div role="group" aria-label="Motivo do recado" className="flex flex-wrap gap-2">
          {DAILY_NOTE_REASONS.map((r) => {
            const on = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setReasons(on ? reasons.filter((x) => x !== r) : [...reasons, r])}
                className={`focus-calm min-h-11 rounded-full border px-3 text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"}`}
              >
                {DAILY_NOTE_REASON_LABEL[r]}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <Label htmlFor="recado-texto">Quer contar mais? (opcional)</Label>
          <Textarea id="recado-texto" rows={3} maxLength={NOTE_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
          <p className="mt-1 text-right text-xs text-muted-foreground" aria-live="polite">
            {text.length}/{NOTE_TEXT_MAX}
          </p>
        </div>
        <Button className="mt-2 min-h-12 w-full sm:w-auto" disabled={reasons.length === 0} onClick={sendNote}>
          <Send className="size-4" aria-hidden />
          Enviar recado
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">Para urgências, ligue para a escola.</p>
      </Card>

      <Card title="Recados enviados">
        {panel.notes.length === 0 ? (
          <Empty>Os recados que você enviar aparecem aqui, com o aviso de quando a escola viu.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {panel.notes.map((n) => (
              <li key={n.id}>
                <NoteItem note={n} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Contar algo para a escola">
        <p className="mb-3 text-sm text-muted-foreground">Um elogio, uma sugestão, uma preocupação ou algo sobre {panel.child.firstName}. Com as suas palavras.</p>
        <Label htmlFor="depoimento-texto">Sua mensagem</Label>
        <Textarea id="depoimento-texto" rows={4} maxLength={TESTIMONIAL_MAX} value={story} onChange={(e) => setStory(e.target.value)} className="mt-1" />
        <Button className="mt-3 min-h-12 w-full sm:w-auto" variant="outline" disabled={story.trim().length < 5} onClick={sendStory}>
          <MessageCircleHeart className="size-4" aria-hidden />
          Enviar para a escola
        </Button>

        {panel.testimonials.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {panel.testimonials.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted-foreground">Enviado em {formatPortalMoment(t.receivedAt)}</p>
                <p className="mt-1 text-sm leading-relaxed">{t.text}</p>
                <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${t.seenAt ? "text-primary" : "text-muted-foreground"}`}>
                  {t.seenAt && <CheckCircle2 className="size-4" aria-hidden />}
                  {t.seenAt ? `A escola viu em ${formatPortalMoment(t.seenAt)}` : "Recebido pela escola."}
                </p>
                {t.reply && (
                  <p className="mt-2 rounded-lg bg-card p-2 text-sm">
                    <span className="font-semibold">Escola: </span>
                    {t.reply.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------- Reuniões ----------

function MeetingCard({ meeting, compact = false }: { meeting: PortalMeeting; compact?: boolean }) {
  const answer = (accept: boolean) => {
    try {
      familyAnswerConsent(meeting.id, accept);
      toast.success(accept ? "Combinado: você aceita a gravação." : "Combinado: a reunião será sem gravação.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <div className={compact ? "" : "rounded-xl border border-border bg-surface p-3"}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <CalendarClock className="size-4 shrink-0 text-primary" aria-hidden />
        {meeting.subject}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {meeting.when} · {meeting.mode}
      </p>
      {meeting.canAnswer ? (
        <div className="mt-3">
          <p className="text-sm">A escola pediu para gravar a reunião. A gravação só acontece se todos aceitarem.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Button className="min-h-12" onClick={() => answer(true)}>
              Aceito gravar
            </Button>
            <Button className="min-h-12" variant="outline" onClick={() => answer(false)}>
              Prefiro sem gravação
            </Button>
          </div>
        </div>
      ) : (
        meeting.consent !== null && <p className="mt-2 text-xs font-semibold text-primary">{meeting.consent ? "Você aceitou a gravação." : "Você preferiu sem gravação."}</p>
      )}
    </div>
  );
}

function MeetingsTab({ panel }: { panel: FamilyPanel }) {
  return (
    <Card title="Próximas reuniões">
      {panel.meetings.length === 0 ? (
        <Empty>Nenhuma reunião marcada por enquanto. Quando a escola marcar, você vê aqui.</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {panel.meetings.map((m) => (
            <li key={m.id}>
              <MeetingCard meeting={m} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
