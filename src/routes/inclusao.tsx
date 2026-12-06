import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { HeartPulse, Target } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SupportLibraryDialog } from "@/components/inclusion/SupportLibrary";
import { getInclusionPanel, getLegalChecklist, logAccess, setLegalChecklistItem, useAppState } from "@/data/store";
import { formatInclusionDay } from "@/data/inclusao";

export const Route = createFileRoute("/inclusao")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Inclusão na escola — Kuida" },
    { name: "description", content: "Acompanhamento pedagógico dos planos de inclusão, cuidados de saúde e checklist legal da escola, com dados fictícios." },
    { property: "og:title", content: "Inclusão na escola — Kuida" },
    { property: "og:description", content: "Acompanhamento pedagógico dos planos de inclusão, cuidados de saúde e checklist legal da escola, com dados fictícios." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: InclusionSchool,
});

function InclusionSchool() {
  const state = useAppState();
  const panel = getInclusionPanel(state);
  const checklist = getLegalChecklist(state);
  const role = state.role;
  useEffect(() => {
    if (role === "coordenacao" || role === "direcao") logAccess("Abriu Inclusão na escola e o checklist legal");
  }, [role]);
  if (!panel || !checklist) return <p>Este painel fica com a coordenação e a direção.</p>;
  const change = (id: string, checked: boolean, evidence: string) => {
    try { setLegalChecklistItem(id, { checked, ...(evidence ? { evidence } : {}) }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
  };
  return <div className="space-y-6">
    <PageHeader title="Inclusão na escola" description="Revisões, apoios previstos e cuidados que precisam de atenção. Sem ranking nem comparação entre estudantes." action={<SupportLibraryDialog />} />
    <div className="grid gap-3 sm:grid-cols-3">
      {[{ label: "Estudantes com plano de inclusão", value: panel.totals.withPlan, icon: Target }, { label: "Estudantes com cuidados de saúde", value: panel.totals.withHealth, icon: HeartPulse }, { label: "Apoios designados / previstos", value: `${panel.totals.supportAssigned} / ${panel.totals.supportNeeded}`, icon: Target }].map((x) => <div key={x.label} className="border-b border-border py-3"><x.icon className="size-5 text-primary" aria-hidden /><p className="mt-1 text-2xl font-semibold">{x.value}</p><p className="text-sm text-muted-foreground">{x.label}</p></div>)}
    </div>
    <section><h2 className="mb-3 text-lg font-semibold">Estudantes · ordem alfabética</h2>
      <ul className="divide-y divide-border">
        {panel.rows.map((r) => <li key={r.studentId} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="min-w-0"><Link to="/alunos/$id" params={{ id: r.studentId }} search={{ aba: "inclusao" }} className="font-semibold text-primary">{r.name}</Link><p className="text-xs text-muted-foreground">{r.klassName}</p><p className="mt-1 text-sm">{r.phase ?? "Cuidados de saúde"}</p></div>
          <div className="space-y-1 text-sm">
            {r.nextReview && <p className={r.reviewOverdue ? "font-medium text-attention-foreground" : ""}>Revisão: {formatInclusionDay(r.nextReview)}{r.reviewOverdue ? " · precisa de atenção" : ""}</p>}
            {r.hasPlan && <p>Metas sem registro há 30 dias: {r.goalsWithoutRecord}</p>}
            {r.supportProfessional && <p>Apoio: {r.supportProfessional === "designado" ? "previsto e designado" : r.supportProfessional === "previsto_sem_designacao" ? "previsto; falta designar" : "não previsto no estudo de caso"}</p>}
            {r.expiring.map((e, i) => <p key={`${e.label}-${i}`} className="text-attention-foreground">{e.label}</p>)}
          </div>
          <Button asChild variant="outline" className="min-h-11"><Link to="/alunos/$id" params={{ id: r.studentId }} search={{ aba: "inclusao" }}>Abrir ficha</Link></Button>
        </li>)}
      </ul>
    </section>
    <section className="border-t border-border pt-5"><h2 className="text-lg font-semibold">Checklist legal da escola</h2><p className="mb-3 text-sm text-muted-foreground">Registre o que a escola fez e anexe a evidência. Na demonstração só o nome do arquivo é guardado.</p>
      <ul className="divide-y divide-border">{checklist.map((item) => <li key={item.id} className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><div><label htmlFor={`legal-${item.id}`} className="flex min-h-11 items-center gap-2 text-sm font-medium"><Checkbox id={`legal-${item.id}`} checked={item.checked} onCheckedChange={(v) => change(item.id, v === true, item.evidence)} />{item.text}</label><p className="pl-6 text-xs text-muted-foreground">{item.source}</p></div><div><Input type="file" aria-label={`Evidência: ${item.text}`} className="min-h-11" onChange={(e) => { const f = e.target.files?.[0]; if (f) change(item.id, item.checked, f.name); }} /><p className="mt-1 text-xs text-muted-foreground">{item.evidence || "Sem evidência anexada"}{item.by ? ` · ${item.by}` : ""}</p></div></li>)}</ul>
    </section>
  </div>;
}
