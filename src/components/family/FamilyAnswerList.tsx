import { Lock } from "lucide-react";
import { eventView, type FamilyResponse } from "@/data/family-form";
import { useAppState } from "@/data/store";

/** Ficha completa de um mês, respeitando o sigilo do relato sobre acontecimentos em casa. */
export function FamilyAnswerList({ response }: { response: FamilyResponse }) {
  const state = useAppState();
  const ev = eventView(state, response);
  return (
    <div className="space-y-5">
      {response.blocks.map((b) => {
        const qs = response.questions.filter((q) => q.blockId === b.id);
        if (!qs.length) return null;
        return (
          <section key={b.id}>
            <h3 className="font-display text-base font-semibold text-primary">{b.title}</h3>
            <dl className="mt-2 divide-y divide-border">
              {qs.map((q) => {
                const a = response.answers[q.id];
                let answer: React.ReactNode = a?.value ?? a?.values?.join(", ") ?? a?.text;
                if (q.type === "texto") answer = a?.text;
                if (q.special === "evento") {
                  if (ev.kind === "completo") {
                    answer = (
                      <span className="block space-y-1">
                        <span className="block">Sim — {ev.types.join(", ") || "tipo não informado"}</span>
                        {ev.text && <span className="block text-muted-foreground">“{ev.text}”</span>}
                        <span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3" aria-hidden />
                          {ev.visibility === "coordenacao" ? "Visível só para a coordenação" : "Visível para coordenação e professora"}</span>
                      </span>
                    );
                  } else if (ev.kind === "aviso") {
                    answer = <span className="block rounded-md bg-peach px-3 py-2 text-peach-foreground">{ev.notice}</span>;
                  }
                }
                return (
                  <div key={q.id} className="py-2.5 text-sm">
                    <dt className="text-muted-foreground">{q.text}</dt>
                    <dd className="mt-0.5 font-medium">{answer || <span className="font-normal text-muted-foreground">Não respondida</span>}</dd>
                    {q.type !== "texto" && q.special !== "evento" && a?.text && (
                      <dd className="mt-1 text-muted-foreground">“{a.text}”</dd>
                    )}
                  </div>
                );
              })}
            </dl>
          </section>
        );
      })}
      {response.callRequest && (
        <p className="rounded-md bg-mint px-3 py-2 text-sm text-mint-foreground">A família pediu uma ligação da coordenação.</p>
      )}
    </div>
  );
}
