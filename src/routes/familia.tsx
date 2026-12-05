import { createFileRoute } from "@tanstack/react-router";
import { FamilyPortal } from "@/components/portal/FamilyPortal";

export const Route = createFileRoute("/familia")({
  // área da família: mostra nomes de crianças, fica fora do sitemap
  staticData: { sitemap: false },
  // criança e aba abertas ficam no endereço: ?filho=…&aba=recados
  validateSearch: (search: Record<string, unknown>): { filho?: string; aba?: string } => ({
    ...(typeof search["filho"] === "string" ? { filho: search["filho"] } : {}),
    ...(typeof search["aba"] === "string" ? { aba: search["aba"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Portal da Família — Kuida" },
      { name: "description", content: "Área dos responsáveis no Kuida, com o que a escola compartilha sobre cada criança." },
      { property: "og:title", content: "Portal da Família — Kuida" },
      { property: "og:description", content: "Área dos responsáveis no Kuida, com o que a escola compartilha sobre cada criança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyPortalPage,
});

function FamilyPortalPage() {
  const { filho, aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FamilyPortal
      {...(filho ? { childId: filho } : {})}
      {...(aba ? { tab: aba } : {})}
      onChild={(id) => void navigate({ to: ".", search: (prev) => ({ ...prev, filho: id }), replace: true })}
      onTab={(tab) => void navigate({ to: ".", search: (prev) => ({ ...prev, aba: tab }), replace: true })}
    />
  );
}
