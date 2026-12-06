import { useState } from "react";
import { BellRing, Phone, Siren } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EXAMPLE_NOTICE, formatInclusionDay, type EmergencyCard } from "@/data/inclusao";
import { getEmergencyCardsOfClass, logInclusionRead, notifyGuardiansOfEmergency, useAppState } from "@/data/store";

function List({ title, items, tone = "" }: { title: string; items: string[]; tone?: string }) {
  if (!items.length) return null;
  return (
    <div>
      <h4 className={`text-sm font-semibold ${tone}`}>{title}</h4>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

/** Cartão de emergência de 1 tela: sinais, o que fazer, o que não fazer, medicação e quem ligar. */
export function EmergencyCardView({ card }: { card: EmergencyCard }) {
  const notify = () => {
    try {
      notifyGuardiansOfEmergency(card.studentId);
      toast.success("Aviso enviado aos responsáveis (simulação).");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível avisar os responsáveis.");
    }
  };
  return (
    <article className="rounded-2xl border-2 border-destructive/50 bg-card p-4" aria-label={`Cartão de emergência de ${card.studentName}`}>
      <div className="flex items-start gap-2">
        <Siren className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0">
          <h3 className="text-base font-semibold">Cartão de emergência · {card.studentName}</h3>
          <p className="text-xs text-muted-foreground">{card.klassName}</p>
        </div>
      </div>
      {card.isExample && <p className="mt-2 rounded-lg bg-honey/40 px-3 py-1.5 text-xs font-semibold">{EXAMPLE_NOTICE}</p>}
      {card.expired && card.validUntil && (
        <p role="alert" className="mt-2 rounded-lg bg-attention-soft px-3 py-1.5 text-xs font-semibold text-attention-foreground">
          O documento do médico venceu em {formatInclusionDay(card.validUntil)}. Peça o plano atualizado à família.
        </p>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button asChild size="lg" variant="destructive" className="min-h-14 text-base">
          <a href="tel:192">
            <Phone className="size-5" aria-hidden />
            Ligar 192
          </a>
        </Button>
        <Button size="lg" variant="outline" className="min-h-14 text-base" onClick={notify}>
          <BellRing className="size-5" aria-hidden />
          Avisar responsáveis
        </Button>
      </div>

      <div className="mt-4 space-y-3">
        <List title="Sinais de alerta" items={card.warningSigns} />
        <List title="O que fazer, passo a passo" items={card.steps} />
        <List title="O que NÃO fazer" items={card.dontDo} tone="text-destructive" />
        {(card.rescueMedication || card.rescueLocation) && (
          <div>
            <h4 className="text-sm font-semibold">Medicação de resgate</h4>
            <p className="mt-1 text-sm">{card.rescueMedication || "Não há"}</p>
            {card.rescueLocation && <p className="text-sm text-muted-foreground">Onde fica: {card.rescueLocation}</p>}
          </div>
        )}
        <div>
          <h4 className="text-sm font-semibold">Quem ligar</h4>
          <ul className="mt-1 space-y-1 text-sm">
            {card.contacts.map((c) => (
              <li key={c.label}>
                <a href={`tel:${c.phone.replace(/\D/g, "")}`} className="focus-calm inline-flex min-h-11 items-center gap-2 font-medium text-primary underline-offset-2 hover:underline">
                  <Phone className="size-4" aria-hidden />
                  {c.label}: {c.phone}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

/** Topo da Rodada de áudios e da lista da turma: um botão por estudante com cartão de emergência. */
export function ClassEmergencyCards({ klassId }: { klassId: string }) {
  const state = useAppState();
  const cards = getEmergencyCardsOfClass(klassId, state);
  const [open, setOpen] = useState<EmergencyCard | null>(null);
  if (!cards.length) return null;
  return (
    <section className="mb-5 rounded-2xl border border-destructive/30 bg-card p-3" aria-labelledby={`emergencia-${klassId}`}>
      <h2 id={`emergencia-${klassId}`} className="flex items-center gap-2 text-sm font-semibold">
        <Siren className="size-4 text-destructive" aria-hidden />
        Cartões de emergência desta turma
      </h2>
      <div className="mt-2 flex flex-wrap gap-2">
        {cards.map((c) => (
          <Button key={c.studentId} variant="outline" className="min-h-11" onClick={() => { logInclusionRead(c.studentId); setOpen(c); }}>
            {c.studentName}
          </Button>
        ))}
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Cartão de emergência</DialogTitle>
            <DialogDescription>Siga o plano do médico da criança. Em dúvida, ligue 192.</DialogDescription>
          </DialogHeader>
          {open && <EmergencyCardView card={open} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
