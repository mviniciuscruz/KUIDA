import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, NotebookPen } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { DiaryStudentPanel } from "@/components/diary/Diary";
import { EmptyState } from "@/components/EmptyState";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { diaryItemDef } from "@/data/diario";
import { getDiaryBoard, useAppState, visibleClasses } from "@/data/store";

interface DiarySearch {
  turma?: string;
  aluno?: string;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/diario")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): DiarySearch => {
    const turma = str(search["turma"]);
    const aluno = str(search["aluno"]);
    return { ...(turma ? { turma } : {}), ...(aluno ? { aluno } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Diário do integral — Kuida" },
      { name: "description", content: "Sono, refeição, banheiro e cuidados do dia das crianças do integral, lançados com um toque pela professora e pela auxiliar." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Diário do integral — Kuida" },
      { property: "og:description", content: "O dia das crianças do integral, com um toque por item." },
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
  const board = getDiaryBoard(klassId, state);
  const current = board.find((r) => r.studentId === search.aluno);

  if (current) {
    return (
      <div className="mx-auto max-w-2xl">
        <Link to="/diario" search={klassId ? { turma: klassId } : {}} className="focus-calm mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <ArrowLeft className="size-4" aria-hidden />
          Diário do integral
        </Link>
        <PageHeader title={current.name} description={`${current.klassName} · toque em um item para lançar agora`} />
        <DiaryStudentPanel row={current} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Diário do integral" description="Aparecem só as crianças com o diário ligado na ficha. Toque em uma criança para lançar os itens do dia." />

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

      {board.length === 0 ? (
        <EmptyState
          title="Nenhuma criança com o diário ligado"
          description="A direção ou a coordenação liga o Diário do integral na ficha do aluno."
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
                    <span className="block truncate text-base font-semibold">{r.name}</span>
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
