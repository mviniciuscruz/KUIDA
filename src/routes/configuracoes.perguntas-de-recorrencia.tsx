import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { RecurrenceQuestions } from "@/components/round/RecurrenceQuestions";
import { settingsHead } from "@/components/settings/Section";

export const Route = createFileRoute("/configuracoes/perguntas-de-recorrencia")({
  staticData: { sitemap: true },
  head: settingsHead("Perguntas de recorrência", "Perguntas da rodada de áudios e de quanto em quanto tempo voltam."),
  component: () => (
    <div>
      <PageHeader title="Perguntas de recorrência" description="As perguntas que a professora responde em áudio na rodada." />
      <RecurrenceQuestions />
    </div>
  ),
});
