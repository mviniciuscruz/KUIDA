// Parecer descritivo pronto para imprimir ou salvar em PDF, com o nome da escola.
// A versão da família traz só o texto: sem número de origem e sem registro interno.
import { KuidaLogo } from "@/components/KuidaLogo";
import { formatStepMoment } from "@/data/caminho";
import type { FamilyReport, OriginView } from "@/data/pedagogico";

export interface PrintSection {
  label: string;
  sentences: { text: string; n?: number | null; handwritten?: boolean }[];
}

export function ReportSheet({ report, sections, origins }: { report: Pick<FamilyReport, "schoolName" | "studentName" | "periodLabel">; sections: PrintSection[]; origins?: OriginView[] }) {
  return (
    <article className="card-calm space-y-5 p-5 text-sm leading-relaxed sm:p-8 print:border-0 print:p-0 print:shadow-none">
      <style>{"@page { size: A4; margin: 18mm; }"}</style>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{report.schoolName}</p>
          <h1 className="text-2xl font-semibold text-primary">Parecer descritivo</h1>
          <p className="mt-1">{report.studentName} · {report.periodLabel}</p>
        </div>
        <KuidaLogo />
      </header>
      {sections.map((sec) => (
        <section key={sec.label}>
          <h2 className="mb-1 border-b border-border pb-1 text-base font-semibold text-primary">{sec.label}</h2>
          <p>
            {sec.sentences.map((s, i) => (
              <span key={i}>
                {s.text}
                {s.n ? <sup className="ml-0.5 font-semibold">{s.n}</sup> : null}
                {s.handwritten ? <span className="ml-1 text-xs text-muted-foreground">(escrito pela professora)</span> : null}{" "}
              </span>
            ))}
          </p>
        </section>
      ))}
      {origins && origins.length > 0 && (
        <section>
          <h2 className="mb-1 border-b border-border pb-1 text-base font-semibold text-primary">Registros de origem (uso interno da escola)</h2>
          <ol className="space-y-1">
            {origins.map((o) => (
              <li key={o.n}><span className="font-semibold">{o.n}. </span>{o.date ? `${formatStepMoment(o.date)} — ` : ""}{o.text}</li>
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
