import { createFileRoute } from "@tanstack/react-router";
import { HandHeart } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { FollowUpCard } from "@/components/psy/Psy";
import { PSY_NOTICE } from "@/data/psico";
import { getFollowUpBoard, useAppState } from "@/data/store";

export const Route = createFileRoute("/acompanhamento")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Acompanhamento psicológico — Kuida" },
      { name: "description", content: "Sugestões de acompanhamento com a psicóloga escolar, a partir das avaliações registradas. A psicóloga e a coordenação decidem." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Acompanhamento psicológico — Kuida" },
      { property: "og:description", content: "Sugestões de acompanhamento com a psicóloga escolar. Uma pessoa decide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AcompanhamentoPage,
});

function AcompanhamentoPage() {
  const state = useAppState();
  const board = getFollowUpBoard(state);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Acompanhamento psicológico"
        description="O Kuida sugere acompanhamento com a psicóloga quando uma avaliação indica Acompanhar, ou Observar com mais um sinal. Nada vai direto para a família."
      />
      <p className="mb-5 rounded-xl bg-surface p-3 text-sm font-medium" role="note">{PSY_NOTICE}</p>

      <section aria-labelledby="acomp-novas">
        <h2 id="acomp-novas" className="mb-3 text-lg font-semibold">
          Sugestões novas ({board.open.length}) <span className="text-sm font-normal text-muted-foreground">· por ordem de nome</span>
        </h2>
        {board.open.length === 0 ? (
          <EmptyState title="Nenhuma sugestão nova" description="Quando uma avaliação pedir acompanhamento, a sugestão aparece aqui." icon={<HandHeart className="size-6" aria-hidden />} />
        ) : (
          <ul className="space-y-4">
            {board.open.map((f) => <li key={f.id}><FollowUpCard view={f} /></li>)}
          </ul>
        )}
      </section>

      {board.decided.length > 0 && (
        <section aria-labelledby="acomp-decididas" className="mt-8">
          <h2 id="acomp-decididas" className="mb-3 text-lg font-semibold">Decididas ({board.decided.length})</h2>
          <ul className="space-y-4">
            {board.decided.map((f) => <li key={f.id}><FollowUpCard view={f} /></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
