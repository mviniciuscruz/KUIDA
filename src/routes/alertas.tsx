import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bell, Info } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { canCloseAlerts, closeAlert, currentUserName, useAppState, visibleAlerts } from "@/data/store";
import type { AlertRule } from "@/data/types";

export const Route = createFileRoute("/alertas")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Alertas — Kuida" },
      {
        name: "description",
        content:
          "Alertas gerados por regras simples e visíveis: choro na chegada, ausência de registros e famílias que não abrem os resumos.",
      },
      { property: "og:title", content: "Alertas — Kuida" },
      {
        property: "og:description",
        content: "Cada alerta explica o motivo e só é encerrado com uma providência registrada.",
      },
    ],
  }),
  component: AlertasPage,
});

const RULE_LABEL: Record<AlertRule, string> = {
  choro_chegada: "3 registros de choro na chegada em 7 dias",
  sem_registro: "Aluno há 3 semanas sem registro",
  familia_sem_leitura: "Família não abriu os 3 últimos resumos",
  conflito_repetido: "Conflitos repetidos na mesma semana",
  preocupacao_familia_sem_resposta: "Preocupação da família sem resposta há mais de 2 dias úteis",
  recado_encaminhado_direcao: "Recado do dia encaminhado à direção pelo Guardião",
  crise_saude: "Registro menciona uma possível crise de saúde",
  passou_mal: "Criança passou mal no integral",
};

function AlertasPage() {
  const state = useAppState();
  const user = currentUserName(state);
  const alerts = useMemo(() => visibleAlerts(state), [state]);
  const open = alerts.filter((a) => a.status === "aberto");
  const closed = alerts.filter((a) => a.status === "encerrado");
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div>
      <PageHeader
        title="Alertas"
        description="Todo alerta mostra o motivo e sugere uma ação. A decisão é sempre de uma pessoa."
      />

      <div className="card-calm mb-5 flex items-start gap-3 bg-surface p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          Regras ativas: {Object.values(RULE_LABEL).join(" · ")}. Nenhum alerta sugere diagnóstico
          ou rótulo.
        </p>
      </div>

      {open.length === 0 ? (
        <EmptyState
          title="Nenhum alerta aberto"
          description="Quando uma regra for acionada, o alerta aparece aqui com o motivo e a ação sugerida."
          icon={<Bell className="size-6" aria-hidden />}
        />
      ) : (
        <ul className="space-y-4">
          {open.map((a) => {
            const st = state.db.students.find((s) => s.id === a.studentId)!;
            const klass = state.db.classes.find((k) => k.id === st.klassId);
            return (
              <li key={a.id} className="card-calm p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      to="/alunos/$id"
                      params={{ id: st.id }}
                      className="focus-calm font-semibold text-primary"
                    >
                      {st.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{klass?.name}</p>
                  </div>
                  <Badge className="bg-attention-soft text-attention-foreground">
                    {RULE_LABEL[a.rule]}
                  </Badge>
                </div>

                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Motivo
                    </dt>
                    <dd>{a.reason}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Ação sugerida
                    </dt>
                    <dd>{a.suggestedAction}</dd>
                  </div>
                </dl>

                {canCloseAlerts(state) && <div className="mt-4">
                  <label className="mb-1.5 block text-sm font-medium" htmlFor={`prov-${a.id}`}>
                    Providência tomada (obrigatória para encerrar)
                  </label>
                  <Textarea
                    id={`prov-${a.id}`}
                    rows={2}
                    value={notes[a.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [a.id]: e.target.value }))}
                    placeholder="Ex.: Liguei para a família e combinamos uma despedida curta na portaria."
                  />
                  <Button
                    className="mt-2"
                    size="sm"
                    disabled={!(notes[a.id] ?? "").trim()}
                    onClick={() => {
                      closeAlert(a.id, notes[a.id], user);
                      toast.success(`Alerta encerrado por ${user}`);
                    }}
                  >
                    Encerrar alerta
                  </Button>
                </div>}
              </li>
            );
          })}
        </ul>
      )}

      {closed.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Alertas encerrados</h2>
          <ul className="card-calm divide-y divide-border">
            {closed.map((a) => {
              const st = state.db.students.find((s) => s.id === a.studentId)!;
              return (
                <li key={a.id} className="p-4 text-sm">
                  <p className="font-semibold">{st.name}</p>
                  <p className="text-muted-foreground">{a.reason}</p>
                  <p className="mt-1.5">
                    <span className="font-medium">Providência:</span> {a.resolution?.note}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Encerrado por {a.resolution?.by}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
