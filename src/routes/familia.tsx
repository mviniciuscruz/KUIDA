import { createFileRoute } from "@tanstack/react-router";
import { FamilyPortal } from "@/components/portal/FamilyPortal";

export const Route = createFileRoute("/familia")({
  // área da família: mostra nomes de crianças, fica fora do sitemap
  staticData: { sitemap: false },
  // criança, aba e período do comparativo ficam no endereço: ?filho=…&aba=comparativo&periodo=m-2026-09
  validateSearch: (search: Record<string, unknown>): { filho?: string; aba?: string; periodo?: string; comparar?: string } => ({
    ...(typeof search["filho"] === "string" ? { filho: search["filho"] } : {}),
    ...(typeof search["aba"] === "string" ? { aba: search["aba"] } : {}),
    ...(typeof search["periodo"] === "string" ? { periodo: search["periodo"] } : {}),
    ...(typeof search["comparar"] === "string" ? { comparar: search["comparar"] } : {}),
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
  const { filho, aba, periodo, comparar } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <FamilyPortal
      {...(filho ? { childId: filho } : {})}
      {...(aba ? { tab: aba } : {})}
      {...(periodo ? { period: periodo } : {})}
      {...(comparar ? { compare: comparar } : {})}
      onCompare={(period, compare) =>
        void navigate({
          to: ".",
          // trocar o período volta a comparação ao padrão (o período imediatamente anterior)
          search: ({ periodo: _p, comparar: _c, ...prev }) => ({ ...prev, ...(period ? { periodo: period } : {}), ...(compare ? { comparar: compare } : {}) }),
          replace: true,
        })
      }
      onChild={(id) => void navigate({ to: ".", search: (prev) => ({ ...prev, filho: id }), replace: true })}
      onTab={(tab) => void navigate({ to: ".", search: (prev) => ({ ...prev, aba: tab }), replace: true })}
    />
  );
}
