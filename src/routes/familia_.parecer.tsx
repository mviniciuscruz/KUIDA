import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { ReportSheet } from "@/components/pedagogy/ReportPrint";
import { useFamilyChildren, useFamilyPanel, useLogFamilyView } from "@/components/portal/FamilyPortal";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/familia_/parecer")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { filho?: string; id?: string } => ({
    ...(typeof search["filho"] === "string" ? { filho: search["filho"] } : {}),
    ...(typeof search["id"] === "string" ? { id: search["id"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Parecer descritivo — Kuida" },
      { name: "description", content: "Parecer descritivo da criança, pronto para imprimir ou salvar em PDF." },
      { property: "og:title", content: "Parecer descritivo — Kuida" },
      { property: "og:description", content: "Parecer descritivo da criança, pronto para imprimir ou salvar em PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyParecerPage,
});

function FamilyParecerPage() {
  const { filho, id } = Route.useSearch();
  const children = useFamilyChildren();
  const child = children.find((c) => c.studentId === filho) ?? children[0];
  const panel = useFamilyPanel(child && !child.blocked ? child.studentId : undefined);
  const report = panel?.pedagogy.reports.find((r) => r.id === id);
  useLogFamilyView(report ? panel?.child.studentId : undefined, "o parecer descritivo");
  const back = (
    <Link to="/familia" search={{ ...(child ? { filho: child.studentId } : {}), aba: "portfolio" }} className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
      <ArrowLeft className="size-4" aria-hidden />
      Voltar para o portal
    </Link>
  );
  if (!report) {
    return (
      <div className="flex flex-col gap-3">
        {back}
        <p role="status" className="card-calm p-5 text-sm text-muted-foreground">Este parecer não está disponível para a sua conta.</p>
      </div>
    );
  }
  return (
    <div>
      <div className="mb-5 grid gap-3 sm:flex sm:items-center sm:justify-between print:hidden">
        {back}
        <Button className="min-h-12" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Imprimir ou salvar em PDF
        </Button>
      </div>
      <ReportSheet report={report} sections={report.sections.map((s) => ({ label: s.label, sentences: s.sentences.map((text) => ({ text })) }))} />
    </div>
  );
}
