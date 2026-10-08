import { ArrowDown, ArrowUp, Equal, RefreshCw } from "lucide-react";
import { changeBetween, eventView, visibleResponses, type Change } from "@/data/family-form";
import { useAppState } from "@/data/store";
import { MONTHS, MONTH_LABEL } from "@/data/types";

const CHANGE_ICON: Record<Change, typeof Equal> = {
  melhorou: ArrowUp,
  igual: Equal,
  "ficou mais difícil": ArrowDown,
  mudou: RefreshCw,
};

/** Evolução mês a mês das fichas da família — a criança só comparada com ela mesma. */
export function FamilyHomeSection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const responses = visibleResponses(state, state.db.familyForm.responses).filter((r) => r.studentId === studentId);
  const byMonth = (m: string) => responses.find((r) => r.month === m);
  // perguntas presentes em qualquer mês (cada ficha guarda as perguntas da época)
  const questions = new Map<string, (typeof responses)[number]["questions"][number]>();
  responses.forEach((r) => r.questions.forEach((q) => { if (!questions.has(q.id)) questions.set(q.id, q); }));

  return (
    <section className="space-y-4">
      <p className="rounded-lg bg-mint px-4 py-2.5 text-sm text-mint-foreground">Relato da família. Compare a criança apenas com ela mesma.</p>
      {[...questions.values()].map((q) => (
        <div key={q.id} className="rounded-lg border border-border bg-card p-4">
          <h3 className="text-sm font-semibold">{q.text}</h3>
          <ol className="mt-3 grid gap-2 sm:grid-cols-4">
            {MONTHS.map((m, i) => {
              const r = byMonth(m);
              const a = r?.answers[q.id];
              let body: React.ReactNode;
              if (!r) body = <span className="text-muted-foreground">Sem ficha neste mês</span>;
              else if (q.special === "evento") {
                const ev = eventView(state, r);
                body = ev.kind === "completo" ? <>Sim — {ev.types.join(", ")}{ev.text && <span className="mt-1 block text-muted-foreground">“{ev.text}”</span>}</>
                  : ev.kind === "aviso" ? <span className="text-muted-foreground">{ev.notice}</span>
                  : <span>{a?.value ?? "Não respondida"}</span>;
              } else if (q.type === "multipla") body = a?.values?.length ? a.values.join(", ") : <span className="text-muted-foreground">Não respondida</span>;
              else if (q.type === "texto") body = a?.text ? `“${a.text}”` : <span className="text-muted-foreground">Sem texto</span>;
              else {
                const prev = byMonth(MONTHS[i - 1] ?? "")?.answers[q.id]?.value;
                const ch = i > 0 ? changeBetween(q, prev, a?.value) : null;
                const Icon = ch ? CHANGE_ICON[ch] : null;
                body = (
                  <>
                    {a?.value ?? <span className="text-muted-foreground">Não respondida</span>}
                    {ch && Icon && <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Icon className="size-3" aria-hidden />{ch} em relação a {MONTH_LABEL[MONTHS[i - 1]!]!.toLowerCase()}</span>}
                  </>
                );
              }
              return (
                <li key={m} className="rounded-md bg-surface p-3 text-sm">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{MONTH_LABEL[m]}</span>
                  <span className="mt-1 block">{body}</span>
                  {q.type !== "texto" && q.special !== "evento" && a?.text && <span className="mt-1 block text-muted-foreground">“{a.text}”</span>}
                </li>
              );
            })}
          </ol>
        </div>
      ))}
      {questions.size === 0 && <p className="text-sm text-muted-foreground">Sem fichas da família até agora.</p>}
    </section>
  );
}
