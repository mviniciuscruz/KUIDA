import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { ClassesPanel, FamiliesPanel, StudentPanel, TeachersPanel } from "@/components/panels/Panels";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PANEL_PERIODS, panelPeriod } from "@/data/paineis";
import { useAppState } from "@/data/store";

interface PanelSearch {
  aba?: string;
  periodo?: string;
  turma?: string;
  aluno?: string;
  ano?: number;
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/paineis")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): PanelSearch => {
    const aba = str(search["aba"]);
    const periodo = str(search["periodo"]);
    const turma = str(search["turma"]);
    const aluno = str(search["aluno"]);
    const ano = Number(search["ano"]);
    return { ...(aba ? { aba } : {}), ...(periodo ? { periodo } : {}), ...(turma ? { turma } : {}), ...(aluno ? { aluno } : {}), ...(Number.isInteger(ano) && ano > 2000 ? { ano } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Painéis — Kuida" },
      { name: "description", content: "Painéis da direção e da coordenação: turmas, uso da ferramenta, famílias e o ano de cada aluno. Sem ranking, sempre em ordem alfabética." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Painéis — Kuida" },
      { property: "og:description", content: "Turmas, uso do Kuida, famílias e o ano de cada aluno, sem ranking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PaineisPage,
});

const TABS = [
  { id: "turmas", label: "Turmas" },
  { id: "professoras", label: "Professoras" },
  { id: "familias", label: "Famílias" },
  { id: "aluno", label: "Aluno" },
] as const;

function PaineisPage() {
  const state = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = TABS.find((t) => t.id === search.aba)?.id ?? "turmas";
  const period = panelPeriod(search.periodo);
  const klassId = state.db.classes.some((k) => k.id === search.turma) ? search.turma : undefined;

  const set = (patch: PanelSearch, drop: (keyof PanelSearch)[] = []) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const next: PanelSearch = { ...prev, ...patch };
        drop.forEach((k) => delete next[k]);
        return next;
      },
      replace: true,
    });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Painéis" description="Números para a direção e a coordenação conversarem com a equipe. Não há ranking: as listas vêm em ordem alfabética e os destaques trazem o motivo." />

      <Tabs value={tab} onValueChange={(v) => (v === "turmas" ? set({}, ["aba"]) : set({ aba: v }))}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          {TABS.map((t) => <TabsTrigger key={t.id} value={t.id} className="min-h-10">{t.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        {tab !== "aluno" && (
          <div>
            <label htmlFor="painel-periodo" className="mb-1 block text-sm font-medium">Período</label>
            <Select value={period.id} onValueChange={(v) => (v === "30d" ? set({}, ["periodo"]) : set({ periodo: v }))}>
              <SelectTrigger id="painel-periodo" className="min-h-11 w-full bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PANEL_PERIODS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">{period.current.label}, comparado com {period.previous.label}.</p>
          </div>
        )}
        <div>
          <label htmlFor="painel-turma" className="mb-1 block text-sm font-medium">Turma</label>
          <Select value={klassId ?? "todas"} onValueChange={(v) => (v === "todas" ? set({}, ["turma"]) : set({ turma: v }, ["aluno"]))}>
            <SelectTrigger id="painel-turma" className="min-h-11 w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as turmas</SelectItem>
              {[...state.db.classes].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {tab === "turmas" && <ClassesPanel period={period.id} klassId={klassId} />}
      {tab === "professoras" && <TeachersPanel period={period.id} klassId={klassId} />}
      {tab === "familias" && <FamiliesPanel period={period.id} klassId={klassId} />}
      {tab === "aluno" && <StudentPanel klassId={klassId} studentId={search.aluno} year={search.ano} onPick={(patch) => set(patch)} />}
    </div>
  );
}
