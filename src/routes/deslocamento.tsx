import { createFileRoute } from "@tanstack/react-router";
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
import { Info, Lightbulb, Lock, MapPin } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COMMUTE_MSG, WEEKDAYS } from "@/data/commute";
import { canSeeCommute, getCommuteReport, useAppState } from "@/data/store";

export const Route = createFileRoute("/deslocamento")({
  // painel restrito à direção: fica fora do sitemap
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Deslocamento até a escola — Kuida" },
      {
        name: "description",
        content:
          "Mostra à direção se a distância entre a casa e a escola pesa na frequência e na chegada, por faixa de distância, sem endereço e sem nome.",
      },
      { property: "og:title", content: "Deslocamento até a escola — Kuida" },
      {
        property: "og:description",
        content: "Frequência, atrasos e chegada por faixa de distância, para planejar transporte e horário.",
      },
    ],
  }),
  component: DeslocamentoPage,
});

const CHART_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
];

const pct = (n: number) => `${Math.round(n)}%`;
const brDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

function DeslocamentoPage() {
  const state = useAppState();
  const [days, setDays] = useState<"20" | "40">("40");
  const [klassId, setKlassId] = useState("todas");
  const allowed = canSeeCommute(state);

  const report = useMemo(
    () =>
      allowed
        ? getCommuteReport(
            { days: days === "20" ? 20 : 40, ...(klassId === "todas" ? {} : { klassId }) },
            state,
          )
        : null,
    [allowed, days, klassId, state],
  );

  if (!report) {
    return (
      <EmptyState
        icon={<Lock className="size-6" aria-hidden />}
        title="Área da direção"
        description="O painel de deslocamento até a escola é visível apenas para a Direção."
      />
    );
  }

  const shown = report.bands.filter((b) => b.numbers);
  const series = WEEKDAYS.map((dia, i) => {
    const row: Record<string, string | number> = { dia };
    shown.forEach((b) => {
      row[b.label] = Math.round(b.numbers?.byWeekday[i] ?? 0);
    });
    return row;
  });

  return (
    <div>
      <PageHeader
        title="Deslocamento até a escola"
        description="Mostra se a distância pesa na frequência e na chegada. Agrupamos alunos por faixa de distância e nunca mostramos endereço ou nome."
      />

      <div className="mb-5 grid gap-3 sm:flex sm:items-end">
        <div className="grid gap-1.5">
          <label htmlFor="filtro-periodo" className="text-sm font-medium">
            Período
          </label>
          <Select value={days} onValueChange={(v) => setDays(v === "20" ? "20" : "40")}>
            <SelectTrigger id="filtro-periodo" className="h-11 w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="20">Últimos 20 dias letivos</SelectItem>
              <SelectItem value="40">Últimos 40 dias letivos</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="filtro-turma" className="text-sm font-medium">
            Turma
          </label>
          <Select value={klassId} onValueChange={setKlassId}>
            <SelectTrigger id="filtro-turma" className="h-11 w-full sm:w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as turmas</SelectItem>
              {state.db.classes.map((k) => (
                <SelectItem key={k.id} value={k.id}>
                  {k.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {report.period ? (
          <p className="text-sm text-muted-foreground sm:pb-3">
            Chamadas de {brDate(report.period.from)} a {brDate(report.period.to)}
          </p>
        ) : null}
      </div>

      <section aria-label="Números por faixa de distância" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {report.bands.map((b) => (
          <article key={b.band} className="card-calm p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden />
              {b.label}
            </h2>
            {b.numbers ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <Row label="Alunos" value={String(b.numbers.students)} />
                <Row label="Presença" value={pct(b.numbers.presence)} strong />
                <Row label="Atrasos (entre os presentes)" value={pct(b.numbers.late)} />
                <Row label="Chegadas tristes" value={pct(b.numbers.sad)} />
              </dl>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">{COMMUTE_MSG.fewStudents}</p>
            )}
          </article>
        ))}
      </section>

      {report.school ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Na escola{klassId === "todas" ? "" : " (turma escolhida)"}: {pct(report.school.presence)} de presença,{" "}
          {pct(report.school.late)} de atrasos e {pct(report.school.sad)} de chegadas tristes.
        </p>
      ) : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="card-calm min-w-0 p-5">
          <h2 className="text-lg font-semibold">Presença por dia da semana</h2>
          <p className="mt-1 text-sm text-muted-foreground">Uma barra por faixa de distância.</p>
          <div className="mt-4 h-72">
            {shown.length === 0 ? (
              <p className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                {COMMUTE_MSG.fewStudents}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} barGap={2}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="dia" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis
                    stroke="var(--color-muted-foreground)"
                    fontSize={12}
                    unit="%"
                    domain={[0, 100]}
                    width={44}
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
                  {shown.map((b) => (
                    <Bar
                      key={b.band}
                      dataKey={b.label}
                      fill={CHART_COLORS[report.bands.indexOf(b) % CHART_COLORS.length] ?? "var(--color-chart-1)"}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card-calm p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Lightbulb className="size-4 shrink-0 text-primary" aria-hidden />
            Pontos de atenção
          </h2>
          {report.highlights.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">{COMMUTE_MSG.noDifference}</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {report.highlights.map((h) => (
                <li key={h} className="rounded-lg bg-secondary/60 p-3">
                  {h}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <p className="mt-4 text-sm text-muted-foreground">
        {report.withoutBand === 1
          ? "1 aluno sem CEP informado fica fora do cálculo."
          : `${report.withoutBand} alunos sem CEP informado ficam fora do cálculo.`}
      </p>

      <footer className="mt-8 flex gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <p>
          Isto mostra associação, não causa. Use para planejar transporte e horário, nunca para avaliar ou
          rotular uma criança.
        </p>
      </footer>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
      <dt className="min-w-0 text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-display text-2xl font-semibold" : "font-semibold"}>{value}</dd>
    </div>
  );
}
