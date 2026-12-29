import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { HelpCenter } from "@/components/help/Help";

export const Route = createFileRoute("/ajuda")({
  staticData: { sitemap: false },
  // a aba fica no endereço: ?aba=chamados
  validateSearch: (search: Record<string, unknown>): { aba?: string } => ({
    ...(typeof search["aba"] === "string" ? { aba: search["aba"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Central de ajuda — Kuida" },
      { name: "description", content: "Passo a passo das funções do Kuida por assunto, assistente de ajuda e chamados de suporte." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Central de ajuda — Kuida" },
      { property: "og:description", content: "Passo a passo das funções do Kuida para a equipe da escola." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AjudaPage,
});

function AjudaPage() {
  const { aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Central de ajuda" description="Passo a passo curto de cada função, por assunto. Toque no título para abrir." />
      <HelpCenter tab={aba === "chamados" ? "chamados" : "artigos"} onTab={(t) => void navigate({ to: ".", search: { aba: t }, replace: true })} />
    </div>
  );
}
