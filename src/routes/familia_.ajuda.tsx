import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { HelpCenter } from "@/components/help/Help";

export const Route = createFileRoute("/familia_/ajuda")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { aba?: string } => ({
    ...(typeof search["aba"] === "string" ? { aba: search["aba"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Central de ajuda — Kuida" },
      { name: "description", content: "Ajuda para usar o Portal da Família e chamados de suporte do Kuida." },
      { property: "og:title", content: "Central de ajuda — Kuida" },
      { property: "og:description", content: "Ajuda para usar o Portal da Família e chamados de suporte do Kuida." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyHelpPage,
});

function FamilyHelpPage() {
  const { aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="space-y-4">
      <Link to="/familia" className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
        <ArrowLeft className="size-4" aria-hidden />
        Voltar para o portal
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-primary">Central de ajuda</h1>
        <p className="mt-1 text-sm text-muted-foreground">Como usar o portal. Dúvidas sobre seu filho ou a escola são com a escola, pelos Recados.</p>
      </div>
      <HelpCenter tab={aba === "chamados" ? "chamados" : "artigos"} onTab={(t) => void navigate({ to: ".", search: { aba: t }, replace: true })} />
    </div>
  );
}
