import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { ClassMapTable } from "@/components/pedagogy/Pedagogy";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PERIODS, periodById } from "@/data/pedagogico";
import { getClassMap, getMapClasses, useAppState } from "@/data/store";

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/mapa-turma")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { turma?: string; periodo?: string } => {
    const turma = str(search["turma"]);
    const periodo = str(search["periodo"]);
    return { ...(turma ? { turma } : {}), ...(periodo ? { periodo } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Mapa da turma — Kuida" },
      { name: "description", content: "Crianças e campos de experiência da educação infantil: onde já há registros aprovados e onde vale observar. Sem nota e sem ranking." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Mapa da turma — Kuida" },
      { property: "og:description", content: "Registros aprovados por criança e campo de experiência, em ordem alfabética." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MapaTurmaPage,
});

function MapaTurmaPage() {
  const state = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const classes = getMapClasses(state);
  const klass = classes.find((k) => k.id === search.turma) ?? classes[0];
  const period = periodById(search.periodo);
  return (
    <div>
      <PageHeader
        title="Mapa da turma"
        description="Quantos registros aprovados cada criança tem em cada campo de experiência. Serve para lembrar de olhar, não para avaliar: sem nota e sem ranking, com as crianças em ordem alfabética."
      />
      {!klass ? (
        <EmptyState title="Nenhuma turma da educação infantil" description="O mapa usa os campos de experiência, que valem só para a educação infantil." />
      ) : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="mapa-turma">Turma</Label>
              <Select value={klass.id} onValueChange={(v) => void navigate({ to: ".", search: (prev) => ({ ...prev, turma: v }), replace: true })}>
                <SelectTrigger id="mapa-turma" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>{classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="mapa-periodo">Período</Label>
              <Select value={period.id} onValueChange={(v) => void navigate({ to: ".", search: (prev) => ({ ...prev, periodo: v }), replace: true })}>
                <SelectTrigger id="mapa-periodo" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>{PERIODS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <ClassMapTable map={getClassMap(klass.id, period.id, state)} />
        </>
      )}
    </div>
  );
}
