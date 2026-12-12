import { createFileRoute } from "@tanstack/react-router";
import { Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { SuggestionCard, SuggestionFooter } from "@/components/suggestions/Suggestions";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getSuggestionBoard, useAppState } from "@/data/store";
import { weekLabel, type SuggestionTab } from "@/data/sugestoes";

interface SuggestionSearch {
  semana?: string;
  turma?: string;
  aba?: string;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/sugestoes")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): SuggestionSearch => {
    const semana = str(search["semana"]);
    const turma = str(search["turma"]);
    const aba = str(search["aba"]);
    return { ...(semana ? { semana } : {}), ...(turma ? { turma } : {}), ...(aba ? { aba } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Sugestões da semana — Kuida" },
      { name: "description", content: "Toda semana o Kuida propõe à coordenação até três ações por criança, cada uma com o fato que a justifica. Uma pessoa decide." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Sugestões da semana — Kuida" },
      { property: "og:description", content: "Propostas semanais para a coordenação, a partir dos registros da escola. Uma pessoa decide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SugestoesPage,
});

const TABS: { id: SuggestionTab; label: string }[] = [
  { id: "novas", label: "Novas" },
  { id: "decididas", label: "Decididas" },
  { id: "expiradas", label: "Expiradas" },
];

const EMPTY: Record<SuggestionTab, { title: string; description: string }> = {
  novas: { title: "Nenhuma sugestão nova nesta semana", description: "O Kuida só sugere quando há um padrão nos registros, na chamada ou no humor da chegada." },
  decididas: { title: "Nenhuma sugestão decidida nesta semana", description: "As sugestões aceitas, ajustadas ou descartadas aparecem aqui, com os combinados." },
  expiradas: { title: "Nenhuma sugestão expirada nesta semana", description: "Uma sugestão expira quando a semana termina sem decisão." },
};

function SugestoesPage() {
  const state = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: SuggestionTab = TABS.find((t) => t.id === search.aba)?.id ?? "novas";
  const board = getSuggestionBoard({ week: search.semana, klassId: search.turma, tab }, state);
  const klassId = state.db.classes.some((k) => k.id === search.turma) ? (search.turma ?? "todas") : "todas";

  const set = (patch: SuggestionSearch, drop: (keyof SuggestionSearch)[] = []) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const next: SuggestionSearch = { ...prev, ...patch };
        drop.forEach((k) => delete next[k]);
        return next;
      },
      replace: true,
    });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Sugestões da semana"
        description="O Kuida olha os registros, a chamada e o humor da chegada e, só quando há um padrão, propõe até 3 ações por criança. Você decide o que vira combinado."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="sug-semana" className="mb-1 block text-sm font-medium">Semana</label>
          <Select value={board.week} onValueChange={(v) => (v === board.weeks[0] ? set({}, ["semana"]) : set({ semana: v }))}>
            <SelectTrigger id="sug-semana" className="min-h-11 w-full bg-card"><SelectValue placeholder="Sem sugestões" /></SelectTrigger>
            <SelectContent>
              {board.weeks.map((w) => <SelectItem key={w} value={w}>{weekLabel(w).replace("semana", "Semana")}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="sug-turma" className="mb-1 block text-sm font-medium">Turma</label>
          <Select value={klassId} onValueChange={(v) => (v === "todas" ? set({}, ["turma"]) : set({ turma: v }))}>
            <SelectTrigger id="sug-turma" className="min-h-11 w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as turmas</SelectItem>
              {state.db.classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => (v === "novas" ? set({}, ["aba"]) : set({ aba: v }))}>
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="min-h-10">
              {t.label} ({board.counts[t.id]})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {board.groups.length === 0 ? (
        <EmptyState title={EMPTY[tab].title} description={EMPTY[tab].description} icon={<Lightbulb className="size-6" aria-hidden />} />
      ) : (
        <div className="space-y-8">
          {board.groups.map((g) => (
            <section key={g.klassId} aria-labelledby={`sug-${g.klassId}`}>
              <h2 id={`sug-${g.klassId}`} className="mb-3 text-lg font-semibold">
                {g.klassName} <span className="text-sm font-normal text-muted-foreground">· por ordem de nome</span>
              </h2>
              <ul className="space-y-4">
                {g.items.map((v) => <li key={v.id}><SuggestionCard view={v} /></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}

      <div className="sticky bottom-20 z-30 -mx-5 mt-8 border-t border-border bg-card/95 px-5 py-2.5 backdrop-blur lg:bottom-0 lg:-mx-8 lg:px-8">
        <SuggestionFooter />
      </div>
    </div>
  );
}
