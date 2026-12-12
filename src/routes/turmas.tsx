import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, NotebookPen } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { CommemorativeDatesCard } from "@/components/family/FamilyCircleSection";
import { SituationBadge } from "@/components/SituationBadge";
import { Progress } from "@/components/ui/progress";
import { canOpen, coverage, getDiaryBoard, useAppState, visibleClasses } from "@/data/store";
import { MONTHS, MONTH_LABEL } from "@/data/types";

export const Route = createFileRoute("/turmas")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Turmas — Kuida" },
      {
        name: "description",
        content:
          "Lista de turmas da escola com professora responsável, número de alunos, cobertura de registros e evolução mês a mês.",
      },
      { property: "og:title", content: "Turmas — Kuida" },
      {
        property: "og:description",
        content: "Professora, alunos, cobertura de registros e evolução mensal de cada turma.",
      },
    ],
  }),
  component: TurmasPage,
});

function TurmasPage() {
  const state = useAppState();
  const classes = visibleClasses(state);
  const current = MONTHS[MONTHS.length - 1];
  const previous = MONTHS[MONTHS.length - 2];

  return (
    <div>
      <PageHeader
        title="Turmas"
        description="Comparações acontecem apenas entre turmas. Professoras e crianças nunca são ranqueadas."
      />

      <CommemorativeDatesCard />

      {classes.length === 0 ? (
        <EmptyState
          title="Nenhuma turma atribuída"
          description="Este perfil ainda não tem turmas vinculadas. A coordenação pode vincular em Configurações."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((k) => {
            const teacher = state.db.teachers.find((t) => t.id === k.teacherId);
            const students = state.db.students.filter((s) => s.klassId === k.id);
            const cov = coverage(state, k.id, current);
            const prev = coverage(state, k.id, previous);
            const delta = cov - prev;
            return (
              <article key={k.id} className="card-calm flex flex-col gap-4 p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-semibold">{k.name}</h2>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                      {k.ageRange}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {teacher?.name} · {students.length} alunos
                  </p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Cobertura de registros em {MONTH_LABEL[current]}
                    </span>
                    <span className="font-semibold">{cov}%</span>
                  </div>
                  <Progress value={cov} className="h-2" />
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <SituationBadge
                      size="sm"
                      situation={delta > 2 ? "avancou" : delta < -5 ? "atencao" : "estavel"}
                    />
                    <span>
                      {delta >= 0 ? "+" : ""}
                      {delta} p.p. vs {MONTH_LABEL[previous]}
                    </span>
                  </div>
                  <Link
                    to="/alunos"
                    search={{ turma: k.id }}
                    className="focus-calm inline-flex items-center gap-1 text-sm font-semibold text-primary"
                  >
                    Ver alunos
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>

                {canOpen("/diario", state) && getDiaryBoard(k.id, state).length > 0 && (
                  <Link to="/diario" search={{ turma: k.id }} className="focus-calm inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-primary">
                    <NotebookPen className="size-4" aria-hidden />
                    Diário do integral
                  </Link>
                )}

                <div className="flex gap-1.5">
                  {MONTHS.map((m) => {
                    const c = coverage(state, k.id, m);
                    return (
                      <div key={m} className="flex-1 text-center">
                        <div
                          className="mx-auto flex h-16 w-full items-end rounded-md bg-secondary"
                          role="img"
                          aria-label={`${MONTH_LABEL[m]}: ${c}% de cobertura`}
                        >
                          <div
                            className="w-full rounded-md bg-primary/80"
                            style={{ height: `${Math.max(c, 4)}%` }}
                          />
                        </div>
                        <span className="mt-1 block text-[11px] text-muted-foreground">
                          {MONTH_LABEL[m].slice(0, 3)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
