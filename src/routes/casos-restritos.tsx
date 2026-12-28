import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { RestrictedCasesBoard } from "@/components/classaudio/RecordCare";

export const Route = createFileRoute("/casos-restritos")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Casos restritos — Kuida" },
      { name: "description", content: "Registros com suspeita de violência: a direção vê o relato original, anota a providência e conduz o caso." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Casos restritos — Kuida" },
      { property: "og:description", content: "Tela da direção para conduzir registros restritos, com histórico de acesso." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CasosRestritosPage,
});

function CasosRestritosPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Casos restritos"
        description="Registros com suspeita de violência. Só a direção e quem relatou enxergam; cada abertura do relato fica no histórico de acessos."
      />
      <RestrictedCasesBoard />
    </div>
  );
}
