import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Mic } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { NewReportDialog } from "@/components/NewReportDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAppState,
  visibleClasses,
  visibleStudents,
} from "@/data/store";
import { ROLE_LABEL, trackLabel } from "@/data/types";

export const Route = createFileRoute("/registros")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Registros — Kuida" },
      {
        name: "description",
        content:
          "Caixa de entrada dos relatos das professoras: o texto do áudio é dividido em um registro por aluno, com trilha sugerida e confirmação antes de salvar.",
      },
      { property: "og:title", content: "Registros — Kuida" },
      {
        property: "og:description",
        content: "Relatos das professoras organizados por aluno, com confirmação humana.",
      },
    ],
  }),
  component: RegistrosPage,
});

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function RegistrosPage() {
  const state = useAppState();
  const classes = visibleClasses(state);
  const [klassFilter, setKlassFilter] = useState("todas");
  const studentIds = useMemo(() => new Set(visibleStudents(state).map((s) => s.id)), [state]);

  const records = useMemo(
    () =>
      state.db.records
        .filter((r) => studentIds.has(r.studentId))
        .filter((r) => (klassFilter === "todas" ? true : r.klassId === klassFilter))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 60),
    [state, studentIds, klassFilter],
  );

  return (
    <div>
      <PageHeader
        title="Registros"
        description="Tudo que as professoras relataram, já separado por aluno e por trilha."
        action={<NewReportDialog />}
      />

      <div className="card-calm mb-5 flex flex-wrap items-center gap-3 p-4">
        <Select value={klassFilter} onValueChange={setKlassFilter}>
          <SelectTrigger className="w-[190px]" aria-label="Filtrar por turma">
            <SelectValue />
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
        <p className="text-sm text-muted-foreground">
          Mostrando os {records.length} registros mais recentes.
        </p>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="Nenhum relato por aqui ainda"
          description="Use o botão Novo relato para escrever ou gravar um áudio."
          icon={<Mic className="size-6" aria-hidden />}
        />
      ) : (
        <ul className="card-calm divide-y divide-border">
          {records.map((r) => {
            const student = state.db.students.find((s) => s.id === r.studentId);
            const klass = state.db.classes.find((k) => k.id === r.klassId);
            return (
              <li key={r.id} className="flex flex-wrap items-start gap-3 p-4">
                <div className="w-full sm:w-56">
                  <p className="text-sm font-semibold">{student?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {klass?.name} · {formatDate(r.date)}
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  {trackLabel(r.track)}
                  {r.discipline ? ` · ${r.discipline}` : ""}
                </span>
                <p className="min-w-[200px] flex-1 text-sm">
                  {r.text}
                  {(r.authorName || r.audio) && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {r.audio ? "Relato em áudio" : "Relato escrito"}
                      {r.authorName ? ` · por ${r.authorName}` : ""}
                      {r.authorRole ? ` (${ROLE_LABEL[r.authorRole]})` : ""}
                    </span>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

