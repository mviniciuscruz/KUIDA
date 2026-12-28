import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState";
import { ReportSheet } from "@/components/pedagogy/ReportPrint";
import { Button } from "@/components/ui/button";
import { PEDAGOGY_MSG } from "@/data/pedagogico";
import { getReportView, useAppState } from "@/data/store";

export const Route = createFileRoute("/parecer/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Parecer descritivo — Kuida" },
      { name: "description", content: "Parecer descritivo com origem, pronto para imprimir ou salvar em PDF." },
      { property: "og:title", content: "Parecer descritivo — Kuida" },
      { property: "og:description", content: "Parecer descritivo com origem, pronto para imprimir ou salvar em PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ParecerPage,
});

function ParecerPage() {
  const { id } = Route.useParams();
  const state = useAppState();
  const report = getReportView(id, state);
  const [family, setFamily] = useState(false);
  if (!report) {
    return <EmptyState title="Parecer não encontrado" description="Este parecer não existe ou não é de uma criança que você acompanha." />;
  }
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between print:hidden">
        <Link to="/alunos/$id" params={{ id: report.studentId }} search={{ aba: "pedagogico" }} className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
          <ArrowLeft className="size-4" aria-hidden />
          Voltar para a ficha
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-12" aria-pressed={family} onClick={() => setFamily((v) => !v)}>
            {family ? "Ver versão da escola" : "Ver versão da família"}
          </Button>
          <Button className="min-h-12" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Imprimir ou salvar em PDF
          </Button>
        </div>
      </div>
      {report.needsReview && (
        <p className="mb-4 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground print:hidden" role="note">
          <span className="font-semibold">{PEDAGOGY_MSG.needsReview}. </span>
          {PEDAGOGY_MSG.needsReviewWhy}
        </p>
      )}
      <p className="mb-3 text-xs text-muted-foreground print:hidden">
        {family ? "Versão da família: só o texto, sem os números nem os registros internos." : "Versão da escola: cada número leva ao registro de origem, listado no fim."}
      </p>
      <ReportSheet
        report={{ schoolName: report.schoolName, studentName: report.studentName, periodLabel: report.periodLabel }}
        sections={report.sections.filter((s) => s.sentences.length).map((s) => ({ label: s.label, sentences: s.sentences.map((x) => (family ? { text: x.text } : { text: x.text, n: x.n, handwritten: x.handwritten })) }))}
        {...(family ? {} : { origins: report.origins })}
      />
    </div>
  );
}
