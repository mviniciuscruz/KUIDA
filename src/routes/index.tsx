import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Bell, CheckCheck, HeartHandshake, NotebookPen, Users, ArrowUpRight, Mic, Radar, Settings, GraduationCap, AudioLines, Lock, ClipboardList, MessageCircle, NotebookTabs, FileSignature } from "lucide-react";
import { QuestionsForYou } from "@/components/classaudio/ClassAudio";
import { WatchCard } from "@/components/watch/DeOlhoHoje";
import { NewReportDialog } from "@/components/NewReportDialog";
import { DailyNotesCard } from "@/components/notes/DailyNotes";
import { NewTestimonialsShortcut } from "@/components/family/NewTestimonialsShortcut";
import { ROLE_LABEL, type Role } from "@/data/types";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { canOpen, getOpenRestrictedCount, getPendingRecords, canSeeRetention, coverage, overview, useAppState, visibleClasses } from "@/data/store";
import { MONTHS, MONTH_LABEL } from "@/data/types";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Kuida — a memória da escola sobre cada aluno" },
      {
        name: "description",
        content:
          "Kuida organiza os relatos da professora por aluno, divide em trilhas, passa pela aprovação da coordenação e gera documentos prontos para as famílias.",
      },
      { property: "og:title", content: "Kuida — a memória da escola sobre cada aluno" },
      {
        property: "og:description",
        content:
          "Kuida organiza os relatos da professora por aluno, divide em trilhas, passa pela aprovação da coordenação e gera documentos prontos para as famílias.",
      },
    ],
  }),
  component: Index,
});

const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-chart-6)",
];

function Index() {
  const state = useAppState();
  const classes = visibleClasses(state);
  const [stage, setStage] = useState("todas");
  const [age, setAge] = useState("todas");
  const [klassId, setKlassId] = useState("todas");

  const filtered = useMemo(
    () =>
      classes.filter(
        (k) =>
          (stage === "todas" || k.stage === stage) &&
          (age === "todas" || k.ageRange === age) &&
          (klassId === "todas" || k.id === klassId),
      ),
    [classes, stage, age, klassId],
  );

  const ov = overview(state);

  const series = useMemo(
    () =>
      MONTHS.map((m) => {
        const row: Record<string, string | number> = { mes: MONTH_LABEL[m] };
        filtered.forEach((k) => {
          row[k.name] = coverage(state, k.id, m);
        });
        return row;
      }),
    [filtered, state],
  );

  const ages = Array.from(new Set(classes.map((k) => k.ageRange)));

  return (
    <div>
      <PageHeader
        title="Visão geral"
        description={`Como está o acompanhamento das crianças em ${MONTH_LABEL["2026-10"]} de 2026.`}
      />

      {state.role === "professora" && classes.map((k) => <WatchCard key={k.id} klassId={k.id} />)}

      {state.role === "professora" && <DailyNotesCard />}

      <QuestionsForYou />

      <RoleShortcuts role={state.role} counts={{ restricted: getOpenRestrictedCount(state), alerts: ov.openAlerts, pending: ov.pending + getPendingRecords(state).length, evaluations: state.db.assessments.filter((a) => a.status !== "concluida").length }} />

      {state.role === "coordenacao" && <DailyNotesCard />}

      <section aria-label="Ações do dia" className="grid grid-cols-2 gap-3 lg:gap-5">
        <Button asChild variant="priorityHoney" className="h-auto min-h-44 flex-col items-stretch justify-between gap-5 whitespace-normal rounded-lg p-4 text-left lg:p-6">
          <Link to="/alertas">
            <span className="flex items-center justify-between"><Bell className="size-5" aria-hidden /><ArrowUpRight className="size-4" aria-hidden /></span>
            <span><span className="block font-display text-4xl font-semibold">{ov.openAlerts}</span><span className="mt-1 block text-sm font-semibold">Alertas abertos</span></span>
            <span className="text-sm font-semibold underline underline-offset-4">Ver alertas</span>
          </Link>
        </Button>
        <Button asChild variant="priorityPeach" className="h-auto min-h-44 flex-col items-stretch justify-between gap-5 whitespace-normal rounded-lg p-4 text-left lg:p-6">
          <Link to="/aprovacoes">
            <span className="flex items-center justify-between"><CheckCheck className="size-5" aria-hidden /><ArrowUpRight className="size-4" aria-hidden /></span>
            <span><span className="block font-display text-4xl font-semibold">{ov.pending}</span><span className="mt-1 block text-sm font-semibold">Resumos para aprovar</span></span>
            <span className="text-sm font-semibold underline underline-offset-4">Revisar resumos</span>
          </Link>
        </Button>
      </section>

      <section aria-label="Acompanhamento do mês" className="mt-6 bg-gradient-calm px-5 py-6 lg:px-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
          <div>
            <Button asChild variant="link" className="h-auto justify-start p-0 text-base"><Link to="/alunos"><Users className="size-4" aria-hidden />Alunos acompanhados<ArrowUpRight className="size-4" aria-hidden /></Link></Button>
            <p className="mt-3 font-display text-5xl font-semibold text-mint-foreground">{ov.followed}<span className="ml-2 text-2xl text-muted-foreground">de {ov.total}</span></p>
            <Progress value={ov.total ? ov.followed / ov.total * 100 : 0} className="mt-4 h-2.5" aria-label="Alunos com registro no mês" />
            <p className="mt-3 text-sm text-muted-foreground">Com pelo menos um registro em outubro.</p>
          </div>
          <div className="grid grid-cols-2 gap-4 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div><NotebookPen className="size-4 text-primary" aria-hidden /><p className="mt-2 font-display text-3xl font-semibold">{ov.avgCoverage}%</p><Button asChild variant="link" className="h-auto justify-start whitespace-normal p-0 text-left"><Link to="/turmas">Cobertura de registros</Link></Button></div>
            {ov.familiesAttention !== null ? <div><HeartHandshake className="size-4 text-primary" aria-hidden /><p className="mt-2 font-display text-3xl font-semibold">{ov.familiesAttention}</p><Button asChild variant="link" className="h-auto justify-start whitespace-normal p-0 text-left"><Link to="/radar">Famílias em atenção</Link></Button></div> : <div><Users className="size-4 text-primary" aria-hidden /><p className="mt-2 font-display text-3xl font-semibold">{classes.length}</p><p className="text-sm">Turmas acompanhadas</p></div>}
          </div>
        </div>
      </section>

      <section className="mt-8 border-t border-border pt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Cobertura mês a mês</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Percentual de alunos da turma com registro no mês. Comparamos turmas, nunca crianças
              entre si.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={klassId} onValueChange={setKlassId}>
              <SelectTrigger className="w-[150px] bg-card" aria-label="Filtrar por turma">
                <SelectValue placeholder="Turma" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as turmas</SelectItem>
                {classes.map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger className="w-[180px] bg-card" aria-label="Filtrar por série">
                <SelectValue placeholder="Série" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as séries</SelectItem>
                <SelectItem value="Educação Infantil">Educação Infantil</SelectItem>
                <SelectItem value="Ensino Fundamental">Ensino Fundamental</SelectItem>
              </SelectContent>
            </Select>
            <Select value={age} onValueChange={setAge}>
              <SelectTrigger className="w-[150px] bg-card" aria-label="Filtrar por faixa de idade">
                <SelectValue placeholder="Faixa de idade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as idades</SelectItem>
                {ages.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-6 h-[320px] w-full">
          {filtered.length === 0 ? (
            <EmptyState
              title="Nenhuma turma com esses filtros"
              description="Ajuste os filtros de turma, série ou faixa de idade para ver a comparação mensal."
            />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                <XAxis dataKey="mes" stroke="var(--color-muted-foreground)" fontSize={12} />
                <YAxis
                  stroke="var(--color-muted-foreground)"
                  fontSize={12}
                  unit="%"
                  domain={[0, 100]}
                />
                <Tooltip
                  formatter={(v: number) => `${v}%`}
                  contentStyle={{
                    background: "var(--color-card)",
                    border: "1px solid var(--color-border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {filtered.map((k, i) => (
                  <Bar
                    key={k.id}
                    dataKey={k.name}
                    fill={CHART_COLORS[i % CHART_COLORS.length]}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="border-t border-border pt-5">
          <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Turmas</h2><Button asChild variant="link"><Link to="/turmas">Ver todas<ArrowUpRight className="size-4" aria-hidden /></Link></Button></div>
          <ul className="mt-3 divide-y divide-border">
            {filtered.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  <span className="font-medium">{k.name}</span>{" "}
                  <span className="text-muted-foreground">
                    · {state.db.teachers.find((t) => t.id === k.teacherId)?.name}
                  </span>
                </span>
                <span className="font-semibold">{coverage(state, k.id, "2026-10")}%</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-border pt-5">
          <h2 className="text-lg font-semibold">Como lemos esses números</h2>
          <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
            <li>Crianças nunca são comparadas entre si — cada uma é comparada consigo mesma.</li>
            <li>Professoras não são ranqueadas: cobertura serve para apoiar, não para avaliar.</li>
            <li>Os registros trazem apenas fatos observados, sem rótulos ou diagnósticos.</li>
            <li>
              {canSeeRetention(state)
                ? "O radar de rematrícula usa apenas sinais de relacionamento, nunca dados financeiros."
                : "O radar de rematrícula é restrito à Direção e Coordenação."}
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}

type Shortcut = { to: "/alertas" | "/aprovacoes" | "/radar" | "/turmas" | "/configuracoes" | "/avaliacoes" | "/conversas" | "/alunos" | "/ficha-familia" | "/registros" | "/audio-turma" | "/casos-restritos"; label: string; hint: string; icon: typeof Bell; count?: number };

function RoleShortcuts({ role, counts }: { role: Role; counts: { alerts: number; pending: number; evaluations: number; restricted: number } }) {
  const map: Record<Role, Shortcut[]> = {
    responsavel: [],
    aluno: [],
    direcao: [
      { to: "/casos-restritos", label: "Casos restritos", hint: "Registros que só a direção conduz", icon: Lock, count: counts.restricted },
      { to: "/radar", label: "Radar de rematrícula", hint: "Famílias em atenção e sinais", icon: Radar },
      { to: "/turmas", label: "Cobertura das turmas", hint: "Evolução mês a mês", icon: GraduationCap },
      { to: "/ficha-familia", label: "Ficha da família", hint: "Respostas do mês", icon: NotebookTabs },
      { to: "/configuracoes", label: "Configurações", hint: "Escola, turmas e horários", icon: Settings },
    ],
    coordenacao: [
      { to: "/aprovacoes", label: "Aprovar registros e resumos", hint: "Nada vai à família sem você", icon: CheckCheck, count: counts.pending },
      { to: "/alertas", label: "Tratar alertas", hint: "Registre a providência", icon: Bell, count: counts.alerts },
      { to: "/avaliacoes", label: "Solicitar avaliação", hint: "Descreva fatos observados", icon: ClipboardList },
      { to: "/conversas", label: "Conversas com famílias", hint: "Pedidos encaminhados", icon: MessageCircle },
    ],
    professora: [
      { to: "/audio-turma", label: "Áudio da turma", hint: "Um áudio só para várias crianças", icon: AudioLines },
      { to: "/alunos", label: "Meus alunos", hint: "Linha do tempo e trilhas", icon: Users },
      { to: "/turmas", label: "Minhas turmas", hint: "Cobertura do mês", icon: GraduationCap },
      { to: "/registros", label: "Pareceres e registros", hint: "Relatos já salvos", icon: FileSignature },
    ],
    psicologa: [
      { to: "/avaliacoes", label: "Caderno de avaliações", hint: "Pedidos e avaliações em curso", icon: ClipboardList, count: counts.evaluations },
      { to: "/ficha-familia", label: "Ficha da família", hint: "Sinais para uma conversa", icon: NotebookTabs },
      { to: "/alunos", label: "Recomendações", hint: "Abra o aluno, aba Apoio", icon: HeartHandshake },
    ],
  };
  const tile = "focus-calm flex min-h-24 flex-col justify-between gap-2 rounded-lg border border-border bg-card p-4 text-left transition-colors hover:bg-surface";
  return (
    <section aria-label={`Atalhos de ${ROLE_LABEL[role]}`} className="mb-6">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Atalhos de {ROLE_LABEL[role]}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {role === "professora" && (
          <NewReportDialog trigger={
            <button type="button" className={`${tile} border-primary bg-mint text-mint-foreground`}>
              <Mic className="size-5" aria-hidden />
              <span><span className="block font-semibold">Novo relato</span><span className="text-xs">Escreva ou grave um áudio</span></span>
            </button>
          } />
        )}
        {map[role].filter((s) => canOpen(s.to)).map((s) => (
          <Link key={s.label} to={s.to} className={tile}>
            <span className="flex items-center justify-between"><s.icon className="size-5 text-primary" aria-hidden />{s.count ? <span className="rounded-full bg-honey px-2 text-xs font-semibold text-honey-foreground">{s.count}</span> : <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden />}</span>
            <span><span className="block font-semibold">{s.label}</span><span className="text-xs text-muted-foreground">{s.hint}</span></span>
          </Link>
        ))}
        {(role === "direcao" || role === "coordenacao") && <NewTestimonialsShortcut className={tile} />}
      </div>
    </section>
  );
}
