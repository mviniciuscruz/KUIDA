import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { KuidaLogo } from "@/components/KuidaLogo";
import { DocumentBody, GradesTable, useFamilyChildren, useFamilyPanel, useLogFamilyView } from "@/components/portal/FamilyPortal";
import { Button } from "@/components/ui/button";
import { familyAttendanceWarning, formatPortalDay } from "@/data/portal";

export const Route = createFileRoute("/familia_/dossie")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { filho?: string } =>
    typeof search["filho"] === "string" ? { filho: search["filho"] } : {},
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { title: "Dossiê da criança — Kuida" },
      { name: "description", content: "Dossiê para a família, pronto para imprimir ou salvar em PDF." },
      { property: "og:title", content: "Dossiê da criança — Kuida" },
      { property: "og:description", content: "Dossiê para a família, pronto para imprimir ou salvar em PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DossiePage,
});

function DossiePage() {
  const { filho } = Route.useSearch();
  const children = useFamilyChildren();
  const child = children.find((c) => c.studentId === filho) ?? children[0];
  const panel = useFamilyPanel(child && !child.blocked ? child.studentId : undefined);
  useLogFamilyView(panel?.child.studentId, "o dossiê");

  const back = (
    <Link
      to="/familia"
      search={{ ...(child ? { filho: child.studentId } : {}), aba: "documentos" }}
      className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Voltar para o portal
    </Link>
  );

  if (!panel) {
    return (
      <div className="flex flex-col gap-3">
        {back}
        <p role="status" className="card-calm p-5 text-sm text-muted-foreground">
          {child?.blocked ? `${child.message}.` : "Este dossiê não está disponível para a sua conta."}
        </p>
      </div>
    );
  }

  const warning = familyAttendanceWarning(panel.academic);
  const h2 = "mb-2 border-b border-border pb-1 text-base font-semibold text-primary";

  return (
    <div>
      <style>{"@page { size: A4; margin: 18mm; }"}</style>
      <div className="mb-5 grid gap-3 sm:flex sm:items-center sm:justify-between print:hidden">
        {back}
        <Button className="min-h-12" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Imprimir ou salvar em PDF
        </Button>
      </div>

      <article className="card-calm space-y-6 p-5 text-sm leading-relaxed sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border pb-4">
          <div>
            <h1 className="text-xl font-semibold text-primary">Dossiê de {panel.child.name}</h1>
            <p className="text-xs text-muted-foreground">Demonstração com dados fictícios</p>
          </div>
          <KuidaLogo size="sm" />
        </header>

        <section>
          <h2 className={h2}>Identificação</h2>
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {(
              [
                ["Criança", panel.child.name],
                ["Turma", panel.child.klassName],
                ["Professora", panel.child.teacherName],
                ["Etapa", panel.child.stage],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="font-semibold">{k}:</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className={h2}>Presença</h2>
          <p>
            Nos últimos 30 dias: {panel.home.presences} {panel.home.presences === 1 ? "presença" : "presenças"} e {panel.home.absences}{" "}
            {panel.home.absences === 1 ? "falta" : "faltas"}.
          </p>
          <ul className="mt-1 list-disc pl-5">
            {panel.attendance.weeks.map((w) => (
              <li key={w.label}>
                {w.label}: {w.present} de {w.total} dias
              </li>
            ))}
          </ul>
          {panel.attendance.warning && <p className="mt-2">{panel.attendance.warning}.</p>}
        </section>

        <section>
          <h2 className={h2}>Novidades da escola</h2>
          {panel.news.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma novidade liberada até agora.</p>
          ) : (
            <ul className="space-y-2">
              {panel.news.map((n) => (
                <li key={n.id}>
                  <span className="font-semibold">
                    {formatPortalDay(n.date)} · {n.track}:
                  </span>{" "}
                  {n.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className={h2}>Resumos do mês</h2>
          {panel.summaries.length === 0 ? (
            <p className="text-muted-foreground">Nenhum resumo aprovado até agora.</p>
          ) : (
            <ul className="space-y-3">
              {panel.summaries.map((s) => (
                <li key={s.id} className="break-inside-avoid">
                  <p className="font-semibold">{s.monthLabel}</p>
                  <p>{s.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className={h2}>Notas e faltas</h2>
          <GradesTable panel={panel} />
          {warning && <p className="mt-2">{warning}.</p>}
        </section>

        <section>
          <h2 className={h2}>Documentos</h2>
          {panel.documents.length === 0 ? (
            <p className="text-muted-foreground">Nenhum documento disponível.</p>
          ) : (
            <ul className="space-y-4">
              {panel.documents.map((d) => (
                <li key={d.id} className="break-inside-avoid">
                  <p className="font-semibold">{d.title}</p>
                  <p className="mb-1 text-xs text-muted-foreground">
                    {formatPortalDay(d.date)} · {d.status}
                  </p>
                  <DocumentBody doc={d} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="border-t border-border pt-3 text-xs text-muted-foreground">
          Documento gerado pelo Kuida em {panel.generatedOn} para uso da família
        </footer>
      </article>
    </div>
  );
}
