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
import { Bell, CheckCheck, HeartHandshake, NotebookPen, Users } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { canSeeRetention, coverage, overview, useAppState, visibleClasses } from "@/data/store";
import { MONTHS, MONTH_LABEL } from "@/data/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Visão geral — Kuida" },
      {
        name: "description",
        content:
          "Indicadores da escola: alunos acompanhados no mês, cobertura de registros por turma, alertas abertos e resumos aguardando aprovação.",
      },
      { property: "og:title", content: "Visão geral — Kuida" },
      {
        property: "og:description",
        content: "Acompanhe cobertura de registros, alertas e aprovações da sua escola.",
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

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  to,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint: string;
  to?: string;
}) {
  const body = (
    <div className="card-calm h-full p-5">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" aria-hidden />
        <span className="text-sm font-medium">{label}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
  return to ? (
    <Link to={to} className="focus-calm block">
      {body}
    </Link>
  ) : (
    body
  );
}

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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi
          icon={Users}
          label="Alunos acompanhados no mês"
          value={`${ov.followed} de ${ov.total}`}
          hint="Alunos com pelo menos um registro em outubro"
          to="/alunos"
        />
        <Kpi
          icon={NotebookPen}
          label="Cobertura de registros"
          value={`${ov.avgCoverage}%`}
          hint="Média das turmas visíveis para o seu perfil"
          to="/turmas"
        />
        <Kpi
          icon={Bell}
          label="Alertas abertos"
          value={String(ov.openAlerts)}
          hint="Cada alerta mostra o motivo e espera uma providência"
          to="/alertas"
        />
        <Kpi
          icon={CheckCheck}
          label="Resumos aguardando aprovação"
          value={String(ov.pending)}
          hint="Nada vai para a família sem aprovação"
          to="/aprovacoes"
        />
        {ov.familiesAttention !== null ? (
          <Kpi
            icon={HeartHandshake}
            label="Famílias em atenção"
            value={String(ov.familiesAttention)}
            hint="Sinais de distanciamento, sem nenhum dado financeiro"
            to="/radar"
          />
        ) : (
          <div className="card-calm p-5 text-sm text-muted-foreground">
            O radar de famílias em atenção fica disponível para Direção e Coordenação.
          </div>
        )}
      </div>

      <section className="card-calm mt-6 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Cobertura de registros mês a mês, por turma</h2>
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
                    borderRadius: 12,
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
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="card-calm p-5">
          <h2 className="text-lg font-semibold">Turmas com esses filtros</h2>
          <ul className="mt-3 divide-y divide-border">
            {filtered.map((k) => (
              <li key={k.id} className="flex items-center justify-between py-2.5 text-sm">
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
        <div className="card-calm p-5">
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
