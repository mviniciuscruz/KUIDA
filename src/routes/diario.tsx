import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, NotebookPen } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { DiaryStudentPanel, EnableClassDiary } from "@/components/diary/Diary";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DIARY_PERIODS, DIARY_PERIOD_LABEL, diaryItemDef } from "@/data/diario";
import { getDiaryBoard, useAppState, visibleClasses } from "@/data/store";

interface DiarySearch {
  turma?: string;
  aluno?: string;
  periodo?: string;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/diario")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): DiarySearch => {
    const turma = str(search["turma"]);
    const aluno = str(search["aluno"]);
    const periodo = str(search["periodo"]);
    return { ...(turma ? { turma } : {}), ...(aluno ? { aluno } : {}), ...(periodo ? { periodo } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Diário do dia — Kuida" },
      { name: "description", content: "Sono, refeição, banheiro e cuidados do dia, no integral e no horário normal, lançados com um toque pela professora e pela auxiliar." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Diário do dia — Kuida" },
      { property: "og:description", content: "O dia das crianças, com um toque por item." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiarioPage,
});

function DiarioPage() {
  const state = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const classes = visibleClasses(state);
  const klassId = classes.some((k) => k.id === search.turma) ? search.turma : undefined;
  const period = DIARY_PERIODS.find((p) => p === search.periodo);
  const current = getDiaryBoard(klassId, state).find((r) => r.studentId === search.aluno);
  const board = getDiaryBoard(klassId, state, period);

  if (current) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link to="/diario" search={klassId ? { turma: klassId } : {}} className="focus-calm mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Diário do dia
        </Link>
        <PageHeader title={current.name} description={`${current.klassName} · toque em um item para lançar agora`} />
        <DiaryStudentPanel row={current} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Diário do dia" description="Para o integral e para o horário normal. Aparecem só as crianças com o diário ligado. Toque em uma criança para lançar os itens do dia." />

      {classes.length > 1 && (
        <div className="mb-4">
          <label htmlFor="diario-turma" className="mb-1 block text-sm font-medium">Turma</label>
          <Select value={klassId ?? "todas"} onValueChange={(v) => void navigate({ to: ".", search: v === "todas" ? {} : { turma: v }, replace: true })}>
            <SelectTrigger id="diario-turma" className="min-h-11 w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as minhas turmas</SelectItem>
              {classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar por período">
        {([undefined, ...DIARY_PERIODS] as const).map((p) => (
          <Button
            key={p ?? "todos"}
            variant={period === p ? "default" : "outline"}
            aria-pressed={period === p}
            className="min-h-11"
            onClick={() => void navigate({ to: ".", search: (prev) => ({ ...(prev.turma ? { turma: prev.turma } : {}), ...(p ? { periodo: p } : {}) }), replace: true })}
          >
            {p ? DIARY_PERIOD_LABEL[p] : "Todos"}
          </Button>
        ))}
      </div>

      {klassId && <EnableClassDiary klassId={klassId} />}

      {board.length === 0 ? (
        <EmptyState
          title="Nenhuma criança com o diário ligado"
          description="A direção ou a coordenação liga o Diário do dia na ficha do aluno ou para a turma toda."
          icon={<NotebookPen className="size-6" aria-hidden />}
        />
      ) : (
        <ul className="space-y-3">
          {board.map((r) => {
            const total = r.day.timeline.length;
            return (
              <li key={r.studentId}>
                <Link
                  to="/diario"
                  search={{ ...(klassId ? { turma: klassId } : {}), aluno: r.studentId }}
                  className="focus-calm card-calm grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 truncate text-base font-semibold">{r.name}</span>
                      <span className="rounded-full border border-border px-2 py-0.5 text-xs font-semibold">{DIARY_PERIOD_LABEL[r.period]}</span>
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {r.klassName} · {total === 0 ? "nada lançado hoje" : total === 1 ? "1 item hoje" : `${total} itens hoje`}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1.5 text-sm">
                      {r.items.filter((i) => r.day.counts[i] > 0).map((i) => (
                        <span key={i} className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
                          <span aria-hidden>{diaryItemDef(i).emoji}</span> {r.day.counts[i]}
                        </span>
                      ))}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
