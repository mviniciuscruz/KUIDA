import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CheckCheck, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { PendingRecordsQueue } from "@/components/classaudio/RecordCare";
import { PedagogyQueue } from "@/components/pedagogy/Pedagogy";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  currentUserName,
  decideSummary,
  sanitizeForFamily,
  updateSummaryText,
  useAppState,
  visibleStudents,
  canApproveSummaries,
} from "@/data/store";
import { MONTH_LABEL } from "@/data/types";

export const Route = createFileRoute("/aprovacoes")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Aprovações — Kuida" },
      {
        name: "description",
        content:
          "Fila de resumos mensais para as famílias: aprovar, editar ou rejeitar, individualmente ou em lote. Nada vai para a família sem aprovação.",
      },
      { property: "og:title", content: "Aprovações — Kuida" },
      {
        property: "og:description",
        content: "Revise e aprove os resumos antes de qualquer envio às famílias.",
      },
    ],
  }),
  component: AprovacoesPage,
});

function AprovacoesPage() {
  const state = useAppState();
  const user = currentUserName(state);
  const canApprove = canApproveSummaries(state);
  const ids = useMemo(() => new Set(visibleStudents(state).map((s) => s.id)), [state]);
  const queue = state.db.summaries.filter((s) => s.status === "aguardando" && ids.has(s.studentId));
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  if (!queue.length) {
    return (
      <div>
        <PageHeader title="Aprovações" description="Fila de registros e de resumos para as famílias." />
        <PendingRecordsQueue />
      <PedagogyQueue />
        <PedagogyQueue />
        <EmptyState
          title="Nenhum resumo aguardando"
          description="Tudo revisado. Novos resumos aparecem aqui ao final de cada mês, sempre antes de ir para as famílias."
          icon={<CheckCheck className="size-6" aria-hidden />}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Aprovações"
        description="Nada vai para a família sem a aprovação de uma pessoa."
      />

      <PendingRecordsQueue />
      <PedagogyQueue />
      <h2 className="mb-3 text-lg font-semibold">Resumos do mês ({queue.length})</h2>

      {!canApprove && (
        <p className="card-calm mb-5 p-4 text-sm text-muted-foreground">
          Seu perfil pode ler os resumos, mas não aprovar, editar nem rejeitar. Quem define isso é a direção.
        </p>
      )}
      {canApprove && <div className="card-calm mb-5 flex flex-wrap items-center gap-3 p-4">
        <Checkbox
          id="todos"
          checked={selected.length === queue.length}
          onCheckedChange={(v) => setSelected(v ? queue.map((q) => q.id) : [])}
        />
        <label htmlFor="todos" className="text-sm font-medium">
          Selecionar todos ({queue.length})
        </label>
        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            disabled={!selected.length}
            onClick={() => {
              decideSummary(selected, "rejeitado", user);
              toast.success(`${selected.length} resumo(s) rejeitado(s)`);
              setSelected([]);
            }}
          >
            <X className="size-4" aria-hidden />
            Rejeitar em lote
          </Button>
          <Button
            disabled={!selected.length}
            onClick={() => {
              decideSummary(selected, "aprovado", user);
              toast.success(`${selected.length} resumo(s) aprovado(s) por ${user}`);
              setSelected([]);
            }}
          >
            <CheckCheck className="size-4" aria-hidden />
            Aprovar em lote
          </Button>
        </div>
      </div>}

      <ul className="space-y-4">
        {queue.map((s) => {
          const student = state.db.students.find((x) => x.id === s.studentId)!;
          const klass = state.db.classes.find((k) => k.id === student.klassId);
          return (
            <li key={s.id} className="card-calm p-5">
              <div className="flex flex-wrap items-start gap-3">
                {canApprove && <Checkbox
                  checked={selected.includes(s.id)}
                  onCheckedChange={() => toggle(s.id)}
                  aria-label={`Selecionar resumo de ${student.name}`}
                />}
                <div className="min-w-[180px] flex-1">
                  <p className="font-semibold">{student.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {klass?.name} · Resumo de {MONTH_LABEL[s.month]} · para {student.guardianName}
                  </p>
                </div>
              </div>

              {editing === s.id ? (
                <div className="mt-3">
                  <Textarea
                    rows={5}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={`Editar resumo de ${student.name}`}
                  />
                  <div className="mt-2 flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        updateSummaryText(s.id, draft);
                        setEditing(null);
                        toast.success("Texto atualizado");
                      }}
                    >
                      Salvar texto
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-surface p-3 text-sm text-muted-foreground">
                  {sanitizeForFamily(state, s.text, s.studentId)}
                </p>
              )}

              {canApprove && <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    decideSummary([s.id], "aprovado", user);
                    toast.success(`Resumo aprovado por ${user}`);
                  }}
                >
                  Aprovar
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditing(s.id);
                    setDraft(s.text);
                  }}
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    decideSummary([s.id], "rejeitado", user);
                    toast.success("Resumo rejeitado e devolvido à professora");
                  }}
                >
                  Rejeitar
                </Button>
              </div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
