// Toda a interface da Sugestão semanal fica aqui, para que a tela /sugestoes, a ficha do aluno
// e a Rodada mostrem sugestões e combinados do mesmo jeito.
import { Link } from "@tanstack/react-router";
import { Check, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  acceptWeeklySuggestion,
  adjustWeeklySuggestion,
  canDecideSuggestions,
  discardWeeklySuggestion,
  getClassAgreements,
  getDefaultAgreementDue,
  getStudentSuggestions,
  markWeeklyAgreementDone,
  useAppState,
} from "@/data/store";
import {
  ACTION_MAX_TEXT,
  AUDIENCE_LABEL,
  DISCARD_REASONS,
  DISCARD_REASON_LABEL,
  MAX_SUGGESTION_ACTIONS,
  PENDING_RECORDS_NOTICE,
  SIGNAL_LABEL,
  STATUS_LABEL,
  SUGGESTION_AUDIENCES,
  SUGGESTION_FOOTER,
  SUGGESTION_MSG,
  adjustBlockReason,
  dueLabel,
  type AdjustedAction,
  type SuggestionView,
} from "@/data/sugestoes";
import { ROLE_LABEL, type SuggestionAudience, type SuggestionDiscardReason, type WeeklyAgreement } from "@/data/types";

const firstName = (name: string) => name.split(" ")[0] ?? name;
const dayMonth = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const heading = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";

function run(action: () => void, ok: string): boolean {
  try {
    action();
    toast.success(ok);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    return false;
  }
}

function AudiencePill({ forWhom }: { forWhom: SuggestionAudience }) {
  return <span className="inline-block rounded-full bg-mint px-2 py-0.5 text-xs font-semibold text-mint-foreground">{AUDIENCE_LABEL[forWhom]}</span>;
}

/** "Feito" abre o "Como foi? (opcional)". */
export function DoneDialog({ target, onClose }: { target: { suggestionId: string; agreement: WeeklyAgreement; studentName: string } | null; onClose: () => void }) {
  const [how, setHow] = useState("");
  const close = () => {
    setHow("");
    onClose();
  };
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>Combinado feito</DialogTitle>
              <DialogDescription>
                {firstName(target.studentName)}: {target.agreement.text}
              </DialogDescription>
            </DialogHeader>
            <div>
              <Label htmlFor="como-foi">Como foi? (opcional)</Label>
              <Textarea id="como-foi" className="mt-1.5" rows={3} maxLength={500} value={how} onChange={(e) => setHow(e.target.value)} placeholder="Conte o que você viu a criança fazer ou dizer." />
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={close}>Cancelar</Button>
              <Button onClick={() => run(() => markWeeklyAgreementDone(target.suggestionId, target.agreement.id, how), "Combinado marcado como feito.") && close()}>
                <Check className="size-4" aria-hidden />Confirmar
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AgreementItem({ c, onDone }: { c: WeeklyAgreement; onDone?: (() => void) | undefined }) {
  return (
    <li className="rounded-lg bg-surface/60 p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <AudiencePill forWhom={c.forWhom} />
          <p className="mt-1 text-sm">{c.text}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Prazo: {dueLabel(c.dueDate)}
            {c.source ? ` · ${c.source}` : ""}
          </p>
        </div>
        {c.doneAt ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary"><CheckCircle2 className="size-4" aria-hidden />Feito</span>
        ) : onDone ? (
          <Button size="sm" variant="outline" className="min-h-10 shrink-0" onClick={onDone}><Check className="size-4" aria-hidden />Feito</Button>
        ) : (
          <span className="shrink-0 text-xs text-muted-foreground">Ainda não feito</span>
        )}
      </div>
      {c.doneAt && (
        <p className="mt-2 text-xs text-muted-foreground">
          Feito em {dayMonth(c.doneAt)}{c.doneBy ? ` por ${c.doneBy}` : ""}.
          {c.howItWent ? <span className="mt-1 block text-sm text-foreground"><span className="font-medium">Como foi:</span> {c.howItWent}</span> : " Sem relato de como foi."}
        </p>
      )}
    </li>
  );
}

interface Row extends AdjustedAction {
  key: number;
}

function AdjustDialog({ view, onClose }: { view: SuggestionView; onClose: () => void }) {
  const due = getDefaultAgreementDue();
  const [rows, setRows] = useState<Row[]>(() => view.actions.map((a, i) => ({ key: i, text: a.text, forWhom: a.forWhom, dueDate: due, originalIndex: i })));
  const [nextKey, setNextKey] = useState(view.actions.length);
  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const full = rows.length >= MAX_SUGGESTION_ACTIONS;
  const problem = adjustBlockReason(rows);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Ajustar a sugestão de {firstName(view.studentName)}</DialogTitle>
          <DialogDescription>Edite o texto, para quem e o prazo. De 1 a {MAX_SUGGESTION_ACTIONS} ações.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-4">
          {rows.map((r, i) => (
            <li key={r.key} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`acao-${r.key}`}>Ação {i + 1}</Label>
                <Button variant="ghost" size="sm" className="min-h-10 text-muted-foreground" disabled={rows.length <= 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                  <Trash2 className="size-4" aria-hidden />Remover
                </Button>
              </div>
              <Textarea id={`acao-${r.key}`} className="mt-1" rows={2} maxLength={ACTION_MAX_TEXT} value={r.text} onChange={(e) => patch(r.key, { text: e.target.value })} />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor={`quem-${r.key}`}>Para quem</Label>
                  <Select value={r.forWhom} onValueChange={(v) => patch(r.key, { forWhom: v as SuggestionAudience })}>
                    <SelectTrigger id={`quem-${r.key}`} className="mt-1 min-h-11 w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {SUGGESTION_AUDIENCES.map((a) => <SelectItem key={a} value={a}>{AUDIENCE_LABEL[a]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor={`prazo-${r.key}`}>Prazo</Label>
                  <Input id={`prazo-${r.key}`} type="date" className="mt-1 min-h-11" value={r.dueDate} onChange={(e) => patch(r.key, { dueDate: e.target.value })} />
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div>
          <Button
            variant="outline"
            disabled={full}
            onClick={() => {
              setRows((rs) => [...rs, { key: nextKey, text: "", forWhom: "professora", dueDate: due }]);
              setNextKey((k) => k + 1);
            }}
          >
            <Plus className="size-4" aria-hidden />Adicionar ação
          </Button>
          {full && <p className="mt-1.5 text-xs text-muted-foreground">{SUGGESTION_MSG.maxActions}</p>}
        </div>
        {problem && <p className="text-sm text-muted-foreground" role="status">{problem}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={!!problem}
            onClick={() =>
              run(
                () => adjustWeeklySuggestion(view.id, rows.map((r) => ({ text: r.text, forWhom: r.forWhom, dueDate: r.dueDate, ...(r.originalIndex !== undefined ? { originalIndex: r.originalIndex } : {}) }))),
                `Sugestão ajustada. Os combinados de ${firstName(view.studentName)} estão em Decididas.`,
              ) && onClose()
            }
          >
            Salvar ajuste
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DiscardDialog({ view, onClose }: { view: SuggestionView; onClose: () => void }) {
  const [reason, setReason] = useState<SuggestionDiscardReason | "">("");
  const [text, setText] = useState("");
  const ready = reason !== "" && (reason !== "outro" || text.trim().length >= 3);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Descartar a sugestão de {firstName(view.studentName)}</DialogTitle>
          <DialogDescription>Escolha o motivo. Ele ajuda o Kuida a sugerir melhor nas próximas semanas.</DialogDescription>
        </DialogHeader>
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as SuggestionDiscardReason)} aria-label="Motivo">
          {DISCARD_REASONS.map((r) => (
            <div key={r} className="flex min-h-11 items-center gap-3">
              <RadioGroupItem value={r} id={`motivo-${r}`} />
              <Label htmlFor={`motivo-${r}`} className="font-normal">{DISCARD_REASON_LABEL[r]}</Label>
            </div>
          ))}
        </RadioGroup>
        {reason === "outro" && (
          <div>
            <Label htmlFor="motivo-texto">Qual o motivo?</Label>
            <Textarea id="motivo-texto" className="mt-1.5" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={!ready} onClick={() => run(() => discardWeeklySuggestion(view.id, { reason: reason || undefined, text }), "Sugestão descartada.") && onClose()}>
            Descartar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Cartão de uma criança numa semana. Sem cor de urgência e sem pontuação: só fatos e propostas. */
export function SuggestionCard({ view, showStudent = true }: { view: SuggestionView; showStudent?: boolean }) {
  const state = useAppState();
  const canDecide = canDecideSuggestions(state);
  const [dialog, setDialog] = useState<"ajustar" | "descartar" | null>(null);
  const [done, setDone] = useState<WeeklyAgreement | null>(null);
  const decided = view.status === "aceita" || view.status === "ajustada";
  const d = view.decision;

  return (
    <article className="card-calm p-5" aria-label={`${view.studentName}, ${view.weekLabel}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {showStudent ? (
            <Link to="/alunos/$id" params={{ id: view.studentId }} search={{ aba: "sugestoes" }} className="focus-calm font-semibold text-primary">
              {view.studentName}
            </Link>
          ) : (
            <h3 className="font-semibold">{view.weekLabel.replace("semana", "Semana")}</h3>
          )}
          <p className="text-xs text-muted-foreground">{showStudent ? `${view.klassName} · ${view.weekLabel}` : view.klassName}</p>
        </div>
        {view.status !== "nova" && <Badge variant="outline">{STATUS_LABEL[view.status]}</Badge>}
      </header>

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="O que chamou a atenção do Kuida">
        {view.signals.map((s) => (
          <li key={s}><Badge variant="secondary" className="font-medium">{SIGNAL_LABEL[s]}</Badge></li>
        ))}
      </ul>
      {view.usesPendingRecords && <p className="mt-2 text-xs italic text-muted-foreground">{PENDING_RECORDS_NOTICE}</p>}

      <section className="mt-4">
        <h4 className={heading}>O que o Kuida viu</h4>
        <ul className="mt-1.5 space-y-1.5 text-sm">
          {view.seen.map((v, i) => (
            <li key={i}>
              {v.text}{" "}
              {v.records.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  (
                  {v.records.map((r, j) => (
                    <span key={r.id}>
                      {j > 0 && ", "}
                      <Link to="/alunos/$id" params={{ id: view.studentId }} search={{ aba: "linha" }} className="focus-calm underline underline-offset-2">
                        registro {r.n}
                      </Link>
                    </span>
                  ))}
                  )
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {decided ? (
        <section className="mt-4">
          <h4 className={heading}>Combinados</h4>
          <ul className="mt-1.5 space-y-2">
            {view.agreements.map((c) => <AgreementItem key={c.id} c={c} onDone={canDecide ? () => setDone(c) : undefined} />)}
          </ul>
        </section>
      ) : (
        <section className="mt-4">
          <h4 className={heading}>Sugestões</h4>
          <ul className="mt-1.5 space-y-3">
            {view.actions.map((a, i) => (
              <li key={i}>
                <AudiencePill forWhom={a.forWhom} />
                <p className="mt-1 text-sm">{a.text}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{a.why} · {a.source}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-4">
        <h4 className={heading}>Pergunta para a próxima rodada</h4>
        <p className="mt-1 text-sm">{view.question}</p>
      </section>

      {d && (
        <p className="mt-4 text-xs text-muted-foreground">
          {STATUS_LABEL[view.status]} por {d.by} ({ROLE_LABEL[d.role]}) em {dayMonth(d.at)}.
          {d.reason && <> Motivo: {DISCARD_REASON_LABEL[d.reason]}{d.reasonText ? ` — ${d.reasonText}` : ""}.</>}
        </p>
      )}
      {view.status === "expirada" && <p className="mt-4 text-xs text-muted-foreground">A semana terminou sem decisão. Nada foi combinado a partir desta sugestão.</p>}

      {view.status === "nova" && canDecide && (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button className="min-h-11" onClick={() => run(() => acceptWeeklySuggestion(view.id), `Sugestão aceita. Os combinados de ${firstName(view.studentName)} vão até sexta-feira.`)}>
            <Check className="size-4" aria-hidden />Aceitar
          </Button>
          <Button variant="outline" className="min-h-11" onClick={() => setDialog("ajustar")}>Ajustar</Button>
          <Button variant="ghost" className="min-h-11" onClick={() => setDialog("descartar")}>Descartar</Button>
        </div>
      )}

      {dialog === "ajustar" && <AdjustDialog view={view} onClose={() => setDialog(null)} />}
      {dialog === "descartar" && <DiscardDialog view={view} onClose={() => setDialog(null)} />}
      <DoneDialog target={done ? { suggestionId: view.id, agreement: done, studentName: view.studentName } : null} onClose={() => setDone(null)} />
    </article>
  );
}

export function SuggestionFooter({ className = "" }: { className?: string }) {
  return <p className={`text-center text-xs text-muted-foreground ${className}`}>{SUGGESTION_FOOTER}</p>;
}

/** Ficha do aluno: histórico das semanas (direção e coordenação). */
export function StudentSuggestionsSection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const items = getStudentSuggestions(studentId, state);
  return (
    <section aria-labelledby="sugestoes-e-combinados">
      <h2 id="sugestoes-e-combinados" className="text-lg font-semibold">Sugestões e combinados</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">Histórico das semanas, da mais recente para a mais antiga. A família não vê esta parte.</p>
      {items.length === 0 ? (
        <EmptyState title="Nenhuma sugestão até agora" description="O Kuida só sugere quando os registros, a chamada ou o humor da chegada mostram um padrão." />
      ) : (
        <ul className="space-y-4">
          {items.map((v) => <li key={v.id}><SuggestionCard view={v} showStudent={false} /></li>)}
        </ul>
      )}
      <SuggestionFooter className="mt-6" />
    </section>
  );
}

/** Rodada de áudios: combinados para a professora, ainda não feitos, da turma escolhida. */
export function ClassAgreementsBlock({ klassId }: { klassId: string }) {
  const state = useAppState();
  const items = getClassAgreements(klassId, state);
  const [target, setTarget] = useState<(typeof items)[number] | null>(null);
  if (items.length === 0) return null;
  return (
    <section className="card-calm mb-5 p-5" aria-labelledby="combinados-da-semana">
      <h2 id="combinados-da-semana" className="text-lg font-semibold text-primary">Combinados da semana</h2>
      <p className="mt-1 text-sm text-muted-foreground">Combinados com a coordenação para você experimentar com a turma.</p>
      <ul className="mt-3 divide-y divide-border">
        {items.map((c) => (
          <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{c.studentName}</p>
              <p className="text-sm">{c.text}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Prazo: {dueLabel(c.dueDate)}</p>
            </div>
            <Button variant="outline" className="min-h-11 shrink-0" onClick={() => setTarget(c)}><Check className="size-4" aria-hidden />Feito</Button>
          </li>
        ))}
      </ul>
      <DoneDialog target={target ? { suggestionId: target.suggestionId, agreement: target, studentName: target.studentName } : null} onClose={() => setTarget(null)} />
    </section>
  );
}
