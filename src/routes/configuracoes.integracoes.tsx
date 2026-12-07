import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { AcademicSystemSection } from "@/components/academic/AcademicSystemSection";
import { settingsHead } from "@/components/settings/Section";
import { canSeeAcademic, useAppState } from "@/data/store";

export const Route = createFileRoute("/configuracoes/integracoes")({
  staticData: { sitemap: true },
  head: settingsHead("Integrações", "Sistema acadêmico da escola: sincronização, importações e pendências."),
  component: IntegrationsSettings,
});

function IntegrationsSettings() {
  const state = useAppState();
  return (
    <div>
      <PageHeader title="Integrações" description="Ligação do Kuida com o sistema acadêmico da escola (simulada na demonstração)." />
      {canSeeAcademic(state) ? (
        <AcademicSystemSection />
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          As notas e faltas do sistema acadêmico são consultadas só pela coordenação e pela direção.
        </p>
      )}
    </div>
  );
}
