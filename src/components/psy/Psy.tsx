import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DEMO_TODAY } from "@/data/depoimentos";
import { PSY_AREAS, PSY_AREA_LABEL, PSY_INDICATIONS, PSY_INDICATION_LABEL, PSY_NOTICE, PSY_SUMMARY_MAX, type FollowUpView } from "@/data/psico";
import { acceptPsyFollowUp, canDecidePsyFollowUp, canRegisterPsyEvaluation, discardPsyFollowUp, getStudentPsy, registerPsyEvaluation, useAppState } from "@/data/store";
import { ROLE_LABEL, type PsyArea, type PsyIndication } from "@/data/types";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const brDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const INDICATION_CLASS: Record<PsyIndication, string> = {
  esperado: "bg-advanced-soft text-advanced-foreground",
  observar: "bg-steady-soft text-steady-foreground",
  acompanhar: "bg-attention-soft text-attention-foreground",
};

export function PsyNotice() {
  return <p className="text-sm text-muted-foreground">{PSY_NOTICE}</p>;
}

/** Cartão de uma sugestão de acompanhamento: motivos, e Aceitar / Descartar enquanto está nova. */
export function FollowUpCard({ view, linkStudent = true }: { view: FollowUpView; linkStudent?: boolean }) {
  const state = useAppState();
  const canDecide = canDecidePsyFollowUp(state);
  const [mode, setMode] = useState<"aceitar" | "descartar" | null>(null);
  return (
    <article className="card-calm p-5" aria-label={`Sugestão de acompanhamento de ${view.studentName}`}>
      <div className="flex flex-wrap items-center gap-2">
        {linkStudent ? (
          <Link to="/alunos/$id" params={{ id: view.studentId }} search={{ aba: "psicologa" }} className="focus-calm text-lg font-semibold text-primary">{view.studentName}</Link>
        ) : (
          <h3 className="text-lg font-semibold">Sugestão de acompanhamento</h3>
        )}
        <span className="text-sm text-muted-foreground">{linkStudent ? `${view.klassName} · ` : ""}{brDay(view.createdAt)}</span>
        {view.status !== "nova" && <Badge variant="outline">{view.status === "aceita" ? "Aceita" : "Descartada"}</Badge>}
      </div>

      <h4 className="mt-3 text-sm font-semibold">Por que o Kuida sugeriu</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {view.reasons.map((r) => <li key={r}>{r}</li>)}
      </ul>

      {view.decision && (
        <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
          {view.decision.plan && <p><span className="font-semibold">Plano de acompanhamento: </span>{view.decision.plan}</p>}
          {view.decision.familyTalkDate && <p><span className="font-semibold">Conversa com a família: </span>{brDay(view.decision.familyTalkDate)}</p>}
          {view.decision.reason && <p><span className="font-semibold">Motivo do descarte: </span>{view.decision.reason}</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            Decidido por {view.decision.by} ({ROLE_LABEL[view.decision.role]}) em {brDay(view.decision.at)}
          </p>
        </div>
      )}

      {view.status === "nova" && canDecide && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button className="min-h-11" onClick={() => setMode("aceitar")}>Aceitar</Button>
          <Button variant="outline" className="min-h-11" onClick={() => setMode("descartar")}>Descartar</Button>
        </div>
      )}
      {mode && <DecisionDialog key={mode} view={view} mode={mode} onClose={() => setMode(null)} />}
    </article>
  );
}

function DecisionDialog({ view, mode, onClose }: { view: FollowUpView; mode: "aceitar" | "descartar"; onClose: () => void }) {
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState("");
  const accept = mode === "aceitar";
  const submit = () => {
    try {
      if (accept) acceptPsyFollowUp(view.id, { plan: text, ...(date ? { familyTalkDate: date } : {}) });
      else discardPsyFollowUp(view.id, text);
      toast.success(accept ? "Acompanhamento aceito, com o plano registrado." : "Sugestão descartada.");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{accept ? "Aceitar acompanhamento" : "Descartar sugestão"}</DialogTitle>
          <DialogDescription>{view.studentName}. {PSY_NOTICE} Nada vai direto para a família.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="acomp-texto">{accept ? "Plano de acompanhamento" : "Motivo"}</Label>
            <Textarea id="acomp-texto" rows={4} maxLength={600} className="mt-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={accept ? "Ex.: três encontros de observação na roda e conversa com a professora ao fim de cada semana." : "Ex.: a família já está sendo acompanhada pela coordenação."} />
          </div>
          {accept && (
            <div>
              <Label htmlFor="acomp-data">Conversa com a família (opcional)</Label>
              <Input id="acomp-data" type="date" className="mt-1 min-h-11" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          )}
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>{accept ? "Aceitar" : "Descartar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Aba "Psicóloga" da ficha: avaliações resumidas e sugestões. Só psicóloga, coordenação e direção. */
export function StudentPsySection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const view = getStudentPsy(studentId, state);
  const [adding, setAdding] = useState(false);
  if (!view) return null;
  const canAdd = canRegisterPsyEvaluation(state);
  return (
    <div className="space-y-5">
      <section className="card-calm p-5" aria-labelledby="psi-avaliacoes">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div>
            <h2 id="psi-avaliacoes" className="text-lg font-semibold">Avaliações da psicóloga</h2>
            <p className="text-sm text-muted-foreground">Resumo que a psicóloga, a coordenação e a direção leem. A família e a professora não veem esta aba.</p>
          </div>
          {canAdd && <Button className="min-h-11" onClick={() => setAdding(true)}>Registrar avaliação</Button>}
        </div>
        {view.evaluations.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhuma avaliação registrada.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {view.evaluations.map((e) => (
              <li key={e.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{brDay(e.date)}</span>
                  <span className="text-muted-foreground">{PSY_AREA_LABEL[e.area]} · {e.instrument}</span>
                  <Badge className={INDICATION_CLASS[e.indication]}>{PSY_INDICATION_LABEL[e.indication]}</Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed">{e.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">Registrado por {e.byName}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {view.followUps.length > 0 && (
        <section aria-labelledby="psi-sugestoes" className="space-y-3">
          <div>
            <h2 id="psi-sugestoes" className="text-lg font-semibold">Acompanhamento com a psicóloga</h2>
            <PsyNotice />
          </div>
          {view.followUps.map((f) => <FollowUpCard key={f.id} view={f} linkStudent={false} />)}
        </section>
      )}

      {adding && <EvaluationDialog studentId={studentId} onClose={() => setAdding(false)} />}
    </div>
  );
}

function EvaluationDialog({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const [date, setDate] = useState(DEMO_TODAY);
  const [instrument, setInstrument] = useState("");
  const [area, setArea] = useState<PsyArea>("emocional");
  const [summary, setSummary] = useState("");
  const [indication, setIndication] = useState<PsyIndication>("esperado");
  const [error, setError] = useState("");
  const submit = () => {
    try {
      const out = registerPsyEvaluation(studentId, { date, instrument, area, summary, indication });
      toast.success(out.followUp ? "Avaliação registrada. O Kuida sugeriu acompanhamento." : "Avaliação registrada.");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar avaliação</DialogTitle>
          <DialogDescription>Escreva o que foi observado, sem rótulo. O conteúdo completo continua no Caderno da psicóloga.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="psi-data">Data</Label>
              <Input id="psi-data" type="date" className="mt-1 min-h-11" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="psi-area">Área</Label>
              <Select value={area} onValueChange={(v) => setArea(v as PsyArea)}>
                <SelectTrigger id="psi-area" className="mt-1 min-h-11 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{PSY_AREAS.map((a) => <SelectItem key={a} value={a}>{PSY_AREA_LABEL[a]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="psi-instrumento">Instrumento</Label>
            <Input id="psi-instrumento" className="mt-1 min-h-11" value={instrument} maxLength={120} onChange={(e) => setInstrument(e.target.value)} placeholder="Ex.: observação em sala, entrevista lúdica" />
          </div>
          <div>
            <Label htmlFor="psi-resumo">Resultado resumido</Label>
            <Textarea id="psi-resumo" rows={4} maxLength={PSY_SUMMARY_MAX} className="mt-1" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="psi-indicacao">Indicação</Label>
            <Select value={indication} onValueChange={(v) => setIndication(v as PsyIndication)}>
              <SelectTrigger id="psi-indicacao" className="mt-1 min-h-11 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{PSY_INDICATIONS.map((i) => <SelectItem key={i} value={i}>{PSY_INDICATION_LABEL[i]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
