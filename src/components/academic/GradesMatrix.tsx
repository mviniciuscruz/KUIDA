import type { AcademicCell, StudentAcademicView } from "@/data/academico";

const fmtGrade = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Cell({ cell }: { cell: AcademicCell }) {
  const main = cell.grade !== undefined ? fmtGrade(cell.grade) : (cell.concept ?? "—");
  return (
    <td className="px-3 py-2 text-center align-top">
      <span className="block font-semibold tabular-nums">{main}</span>
      {cell.absences !== undefined && (
        <span className="block text-xs text-muted-foreground">
          {cell.absences === 1 ? "1 falta" : `${cell.absences} faltas`}
        </span>
      )}
    </td>
  );
}

/**
 * Tabela de notas e faltas por disciplina e bimestre. A ficha do aluno e o Portal da Família
 * usam esta mesma tabela, para mostrarem exatamente os mesmos números.
 */
export function GradesMatrix({ view, compact = false }: { view: Extract<StudentAcademicView, { kind: "fundamental" }>; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-sm ${compact ? "min-w-[26rem]" : "min-w-[34rem]"}`}>
        <caption className="sr-only">Notas e faltas por disciplina e bimestre</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="sticky left-0 bg-card px-3 py-2.5 font-medium">Disciplina</th>
            {view.stages.map((st) => (
              <th key={st} scope="col" className="px-3 py-2.5 text-center font-medium">{compact ? st.replace(" bimestre", " bim.") : st}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {view.subjects.map((row) => (
            <tr key={row.subject}>
              <th scope="row" className="sticky left-0 bg-card px-3 py-2 text-left font-medium">{row.subject}</th>
              {row.cells.map((c) => <Cell key={c.stage} cell={c} />)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
