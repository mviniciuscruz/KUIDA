// Cartão "De olho hoje": as 5 crianças da vez no rodízio da turma. As regras ficam em
// src/data/deOlhoHoje.ts; aqui só a tela. Sem motivo, sem gravidade e sem ranking.
import { Check, Eye } from "lucide-react";
import { useEffect } from "react";
import { NewReportDialog } from "@/components/NewReportDialog";
import { Button } from "@/components/ui/button";
import { WATCH_TITLE } from "@/data/deOlhoHoje";
import { getWatchView, saveWatchLists, useAppState } from "@/data/store";

export function WatchCard({ klassId }: { klassId: string }) {
  const state = useAppState();
  const view = getWatchView(klassId, state);
  const visible = !!view;
  // a lista do dia é salva na primeira vez que alguém a vê: daí em diante ela não muda mais
  useEffect(() => {
    if (visible) saveWatchLists([klassId]);
  }, [klassId, visible]);
  if (!view || !view.items.length) return null;
  return (
    <section className="card-calm mb-5 p-4 sm:p-5" aria-labelledby={`de-olho-${klassId}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div>
          <h2 id={`de-olho-${klassId}`} className="flex items-center gap-2 text-lg font-semibold">
            <Eye className="size-5 shrink-0 text-primary" aria-hidden />
            {WATCH_TITLE}
          </h2>
          <p className="text-sm text-muted-foreground">
            {view.klassName} · {view.isToday ? `hoje, ${view.dateLabel}` : `lista de ${view.dateLabel}, o próximo dia de aula`}
          </p>
        </div>
        <span className="rounded-full bg-mint px-3 py-1 text-sm font-semibold text-mint-foreground" aria-label={`${view.done} de ${view.total} registrados`}>
          {view.done} de {view.total}
        </span>
      </div>
      <p className="mt-2 text-sm">{view.text}</p>
      <ul className="mt-3 divide-y divide-border">
        {view.items.map((i) => {
          const student = state.db.students.find((s) => s.id === i.studentId);
          return (
            <li key={i.studentId} className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
              <span className="min-w-0 truncate font-medium">{i.name}</span>
              {i.status === "registrado" ? (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-mint-foreground"><Check className="size-4" aria-hidden />Registrado</span>
              ) : i.status === "faltou" ? (
                <span className="text-sm text-muted-foreground">Faltou hoje</span>
              ) : view.readOnly || !student ? (
                <span className="text-sm text-muted-foreground">A registrar</span>
              ) : (
                <NewReportDialog student={student} startWith="audio" trigger={<Button size="sm" className="min-h-11">Registrar</Button>} />
              )}
            </li>
          );
        })}
      </ul>
      {view.readOnly && <p className="mt-2 text-xs text-muted-foreground">Só leitura: quem registra é a professora da turma.</p>}
    </section>
  );
}
