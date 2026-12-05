import { useEffect } from "react";
import { AlertTriangle, Lock } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { MIN_ATTENDANCE, type AcademicCell } from "@/data/academico";
import { canSeeAcademic, getStudentAcademic, logAcademicRead, useAppState } from "@/data/store";

const fmtGrade = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtRate = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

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

/** Aba "Notas e faltas" da ficha do aluno: cópia só para leitura do sistema acadêmico. */
export function StudentGrades({ studentId }: { studentId: string }) {
  const state = useAppState();
  const allowed = canSeeAcademic(state);

  useEffect(() => {
    if (allowed) logAcademicRead(studentId);
  }, [allowed, studentId]);

  if (!allowed) return null;
  const view = getStudentAcademic(studentId, state);

  if (view.kind === "infantil") {
    return <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">{view.message}</p>;
  }

  const { attendance } = view;
  return (
    <div className="space-y-4">
      {attendance.warning && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm font-medium text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          {attendance.warning}
        </p>
      )}

      {view.subjects.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
          {view.externalCode
            ? `Aluno vinculado ao RA ${view.externalCode}. As notas e faltas aparecem depois da próxima sincronização.`
            : "Este aluno ainda não está vinculado a um RA do sistema da escola. Faça o vínculo em Configurações → Sistema acadêmico."}
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-5" aria-label="Frequência total">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold">Frequência em {view.year}</h3>
              <p className="text-2xl font-semibold tabular-nums">{attendance.rate === null ? "—" : fmtRate(attendance.rate)}</p>
            </div>
            <Progress
              value={attendance.rate ?? 0}
              aria-label="Frequência total"
              className={`mt-3 h-3 ${attendance.belowMinimum ? "bg-destructive/20 [&>div]:bg-destructive" : ""}`}
            />
            <p className="mt-2 text-sm text-muted-foreground">
              {attendance.absences} faltas em {attendance.classesGiven} aulas dadas. Mínimo legal: {MIN_ATTENDANCE}%.
            </p>
          </section>

          <section className="rounded-xl border border-border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-sm">
                <caption className="sr-only">Notas e faltas por disciplina e bimestre</caption>
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th scope="col" className="sticky left-0 bg-card px-3 py-2.5 font-medium">Disciplina</th>
                    {view.stages.map((st) => (
                      <th key={st} scope="col" className="px-3 py-2.5 text-center font-medium">{st}</th>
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
            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              Notas de 0 a {view.gradeScaleMax}. "—" indica bimestre ainda sem nota lançada.
              {view.externalCode ? ` RA ${view.externalCode}.` : ""}
            </p>
          </section>
        </>
      )}

      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        {view.sourceLine}
      </p>
    </div>
  );
}
