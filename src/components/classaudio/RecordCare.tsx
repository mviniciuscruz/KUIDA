// Cuidado com cada registro: "Caminho do registro", fila de aprovação, alerta marcado pela equipe
// e casos restritos da direção. As regras ficam em src/data/audio-turma.ts; aqui só a tela.
import { Link } from "@tanstack/react-router";
import { Eye, Flag, Lock, Route as RouteIcon, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLASS_AUDIO_MSG, alertLabels, type PendingRecordView, type RestrictedCaseView } from "@/data/audio-turma";
import { STEP_LABEL, formatStepMoment, trailOf } from "@/data/caminho";
import {
  addRestrictedCaseNote,
  approvePendingRecord,
  canApprovePendingRecords,
  canFlagRecord,
  closeRestrictedCase,
  flagRecordAlert,
  getPendingRecords,
  getRestrictedCases,
  getRestrictedNotices,
  openRestrictedCase,
  resolveRecordAlertNote,
  useAppState,
} from "@/data/store";
import { GUARDIAN_RULE_LABEL, ROLE_LABEL, type GuardianRuleType, type Record_, type RecordStep } from "@/data/types";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");

/** Linha do tempo simples: Falado → Separado → Conferido → Aprovado → Liberado, com quem fez e quando. */
export function RecordPath({ steps }: { steps: RecordStep[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-border pl-4" aria-label="Caminho do registro">
      {steps.map((s, i) => (
        <li key={`${s.step}-${i}`} className="relative text-sm">
          <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-primary" aria-hidden />
          <p className="font-semibold">{STEP_LABEL[s.step]}</p>
          <p className="text-xs text-muted-foreground">
            {s.by} · {formatStepMoment(s.at)}
          </p>
          {s.note && <p className="mt-0.5 text-muted-foreground">{s.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function RecordPathButton({ steps, label = "Caminho do registro" }: { steps: RecordStep[]; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(true)}>
        <RouteIcon className="size-4" aria-hidden />
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Caminho do registro</DialogTitle>
            <DialogDescription>Cada passo, com quem fez e quando.</DialogDescription>
          </DialogHeader>
          <RecordPath steps={steps} />
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------- fila de aprovação ----------

/** Registros aguardando aprovação (Aprovações): por turma e nome, nunca por gravidade. */
export function PendingRecordsQueue() {
  const state = useAppState();
  const queue = getPendingRecords(state);
  const canApprove = canApprovePendingRecords(state);
  const [approving, setApproving] = useState<PendingRecordView | null>(null);
  if (!queue.length) return null;
  return (
    <section className="mb-8" aria-labelledby="fila-registros">
      <h2 id="fila-registros" className="text-lg font-semibold">Registros aguardando aprovação ({queue.length})</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Vieram do áudio da turma. Quem escreveu não aprova o próprio registro; com alerta do Guardião, é preciso escrever o que foi decidido.
      </p>
      <ul className="mt-4 space-y-4">
        {queue.map((r) => (
          <li key={r.id} className="card-calm p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/alunos/$id" params={{ id: r.studentId }} className="focus-calm font-semibold underline-offset-4 hover:underline">
                {r.studentName}
              </Link>
              <Badge variant="outline">Aguardando aprovação</Badge>
              {alertLabels(r.alerts).map((l) => (
                <Badge key={l} className="gap-1 bg-attention-soft text-attention-foreground">
                  <ShieldAlert className="size-3.5" aria-hidden />
                  {l}
                </Badge>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {r.klassName} · {formatStepMoment(r.date)} · relatado por {r.authorName}
              {r.fromClassAudio ? " · áudio da turma" : ""}
            </p>
            <p className="mt-3 rounded-xl bg-surface p-3 text-sm">{r.text}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {canApprove && (
                <Button className="min-h-11" disabled={!!r.blocked} onClick={() => setApproving(r)}>
                  {r.alerts.length ? "Decidir e aprovar" : "Aprovar"}
                </Button>
              )}
              <RecordPathButton steps={r.trail} />
              {canApprove && r.blocked && <span className="text-xs text-muted-foreground">{r.blocked}</span>}
            </div>
          </li>
        ))}
      </ul>
      {approving && <ApproveDialog key={approving.id} record={approving} onClose={() => setApproving(null)} />}
    </section>
  );
}

function ApproveDialog({ record, onClose }: { record: PendingRecordView; onClose: () => void }) {
  const withAlert = record.alerts.length > 0;
  const [text, setText] = useState(record.suggestion || record.text);
  const [decision, setDecision] = useState("");
  const [error, setError] = useState("");
  const submit = () => {
    try {
      approvePendingRecord(record.id, { text, decision });
      toast.success(`Registro de ${record.studentName} aprovado.`);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{withAlert ? "Decidir e aprovar" : "Aprovar registro"}</DialogTitle>
          <DialogDescription>{record.studentName} · {record.klassName}</DialogDescription>
        </DialogHeader>
        <p className="rounded-lg bg-surface p-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Como foi falado: </span>
          {record.text}
        </p>
        {withAlert && (
          <div className="rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
            <p className="font-semibold">O Guardião apontou: {alertLabels(record.alerts).join(", ")}</p>
            <ul className="mt-1 list-disc pl-5">
              {record.alerts.map((h, i) => (
                <li key={i}>“{h.excerpt}”</li>
              ))}
            </ul>
            <p className="mt-2">{CLASS_AUDIO_MSG.keepFact}</p>
          </div>
        )}
        <div>
          <Label htmlFor="texto-aprovado">Texto que fica no registro</Label>
          <Textarea id="texto-aprovado" rows={4} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
        </div>
        {withAlert && (
          <div>
            <Label htmlFor="decisao-alerta">O que foi decidido (obrigatório)</Label>
            <Textarea id="decisao-alerta" rows={3} value={decision} onChange={(e) => setDecision(e.target.value)} className="mt-1" placeholder="Ex.: mantive o fato e tirei o rótulo; conversei com a professora." />
          </div>
        )}
        {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Aprovar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- alerta marcado pela equipe (ficha, aba Portal da família) ----------

const FLAG_TYPES: GuardianRuleType[] = ["violencia", "diagnostico", "saude", "comparacao", "juizo_familia", "outro"];

/** Em cada registro da ficha: alerta aberto, "Recolhido em…", marcar/resolver alerta e o caminho. */
export function RecordAlertTools({ record }: { record: Record_ }) {
  const state = useAppState();
  const canFlag = canFlagRecord(state);
  const [mode, setMode] = useState<"flag" | "resolve" | null>(null);
  const [type, setType] = useState<GuardianRuleType>("violencia");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const alert = record.guardianAlert;
  const open = alert?.status === "aberto";
  const close = () => {
    setMode(null);
    setNote("");
    setError("");
  };
  const submit = () => {
    try {
      if (mode === "flag") {
        const res = flagRecordAlert(record.id, { type, note });
        toast.success(res.restricted ? CLASS_AUDIO_MSG.restrictedThanks : res.withdrawn ? "Alerta marcado. O texto saiu do portal da família." : "Alerta marcado neste registro.");
      } else {
        resolveRecordAlertNote(record.id, note);
        toast.success("Alerta resolvido. O registro pode ser liberado de novo.");
      }
      close();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <div className="mt-3 space-y-2">
      {record.familyWithdrawal && (
        <p className="rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
          <span className="font-semibold">Recolhido em {formatStepMoment(record.familyWithdrawal.at)}, por {record.familyWithdrawal.reason}.</span>{" "}
          A família deixou de ver este texto na mesma hora, sem saber o motivo.
          {open ? " Para liberar de novo, resolva o alerta por escrito." : ""}
        </p>
      )}
      {alert && (
        <p className="text-sm">
          <span className="font-semibold">{open ? "Alerta aberto" : "Alerta resolvido"}: </span>
          {alertLabels(alert.hits).join(", ")} — {alert.hits.map((h) => h.excerpt).join("; ")}
          <span className="block text-xs text-muted-foreground">
            Marcado por {alert.raisedBy} em {formatStepMoment(alert.raisedAt)}
            {alert.resolution ? ` · resolvido por ${alert.resolution.by} em ${formatStepMoment(alert.resolution.at)}: ${alert.resolution.note}` : ""}
          </span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {canFlag && open && record.status === "confirmado" && (
          <Button variant="outline" className="min-h-11" onClick={() => setMode("resolve")}>Resolver alerta</Button>
        )}
        {canFlag && !open && (
          <Button variant="outline" className="min-h-11" onClick={() => setMode("flag")}>
            <Flag className="size-4" aria-hidden />
            Marcar alerta neste registro
          </Button>
        )}
        <RecordPathButton steps={trailOf(record)} />
      </div>
      <Dialog open={mode !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{mode === "resolve" ? "Resolver alerta" : "Marcar alerta neste registro"}</DialogTitle>
            <DialogDescription>
              {mode === "resolve"
                ? "Escreva o que foi decidido. Só depois disso o registro pode ser liberado de novo."
                : "Se o registro já foi liberado, o texto sai do portal da família na mesma hora. A família não vê o motivo."}
            </DialogDescription>
          </DialogHeader>
          {mode === "flag" && (
            <div>
              <Label htmlFor="tipo-alerta">Tipo de alerta</Label>
              <Select value={type} onValueChange={(v) => setType(v as GuardianRuleType)}>
                <SelectTrigger id="tipo-alerta" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FLAG_TYPES.map((t) => <SelectItem key={t} value={t}>{GUARDIAN_RULE_LABEL[t]}</SelectItem>)}
                </SelectContent>
              </Select>
              {type === "violencia" && (
                <p className="mt-2 text-xs text-muted-foreground">Suspeita de violência: o registro sai da ficha e fica só com a direção e com quem relatou.</p>
              )}
            </div>
          )}
          <div>
            <Label htmlFor="nota-alerta">{mode === "resolve" ? "O que foi decidido" : "Por que este registro precisa de alerta"}</Label>
            <Textarea id="nota-alerta" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" />
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={close}>Cancelar</Button>
            <Button className="min-h-11" onClick={submit}>{mode === "resolve" ? "Resolver alerta" : "Marcar alerta"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- registro restrito na ficha ----------

/** Na ficha: só a direção e quem relatou sabem que existe um registro restrito desta criança. */
export function RestrictedNoticeCard({ studentId }: { studentId: string }) {
  const state = useAppState();
  const notices = getRestrictedNotices(studentId, state);
  if (!notices.length) return null;
  return (
    <section className="card-calm mb-5 p-5" aria-labelledby="registro-restrito">
      <h2 id="registro-restrito" className="flex items-center gap-2 text-base font-semibold">
        <Lock className="size-4" aria-hidden />
        Registro restrito ({notices.length})
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Só a direção e quem relatou enxergam. Não aparece para os outros perfis nem para a família.</p>
      <ul className="mt-3 space-y-2">
        {notices.map((n) => (
          <li key={n.id} className="rounded-lg bg-surface p-3 text-sm">
            <span className="font-semibold">{formatStepMoment(n.at)}</span>
            {n.text ? <span> — {n.text}</span> : null}
            {n.forDirection ? (
              <Link to="/casos-restritos" className="focus-calm ml-2 font-semibold text-primary underline underline-offset-4">Conduzir o caso</Link>
            ) : (
              <span className="mt-1 block text-muted-foreground">{CLASS_AUDIO_MSG.restrictedThanks}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- casos restritos (direção) ----------

export function RestrictedCasesBoard() {
  const state = useAppState();
  const cases = getRestrictedCases(state);
  if (!cases.length) {
    return (
      <EmptyState
        title="Nenhum caso restrito"
        description="Quando um registro traz suspeita de violência, o Kuida avisa a direção aqui, com o relato original."
        icon={<Lock className="size-6" aria-hidden />}
      />
    );
  }
  return (
    <ul className="space-y-4">
      {cases.map((c) => <CaseCard key={c.id} item={c} />)}
    </ul>
  );
}

function CaseCard({ item }: { item: RestrictedCaseView }) {
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const run = (fn: () => void, ok: string) => {
    try {
      fn();
      setError("");
      toast.success(ok);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <li className="card-calm p-5">
      <div className="flex flex-wrap items-center gap-2">
        {item.studentId && item.studentName ? (
          <Link to="/alunos/$id" params={{ id: item.studentId }} className="focus-calm font-semibold underline-offset-4 hover:underline">{item.studentName}</Link>
        ) : (
          <span className="font-semibold">Criança ainda não confirmada</span>
        )}
        <Badge className="gap-1 bg-secondary text-secondary-foreground"><Lock className="size-3.5" aria-hidden />Restrito</Badge>
        <Badge variant="outline">{item.status === "aberto" ? "Em aberto" : "Encerrado"}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {item.klassName} · relatado por {item.reporterName} ({ROLE_LABEL[item.reporterRole]}) em {formatStepMoment(item.at)}
      </p>
      {!item.studentId && (
        <p className="mt-3 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
          {item.possibleNames.length ? `Nomes possíveis: ${item.possibleNames.join(" ou ")}. ` : "O trecho não deixa claro de qual criança se trata. "}
          {item.waitingAnswer ? "Nada foi gravado em ficha: aguardando quem relatou confirmar." : "Quem relatou não confirmou a criança."}
        </p>
      )}
      {shown ? (
        <p className="mt-3 rounded-xl bg-surface p-3 text-sm">
          <span className="font-semibold">Relato original: </span>
          {item.text}
        </p>
      ) : (
        <Button
          variant="outline"
          className="mt-3 min-h-11"
          onClick={() => run(() => { openRestrictedCase(item.id); setShown(true); }, "Abertura registrada no histórico de acessos.")}
        >
          <Eye className="size-4" aria-hidden />
          Ver relato original
        </Button>
      )}
      {item.notes.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold">Providências</h3>
          <ul className="mt-2 space-y-2">
            {item.notes.map((n, i) => (
              <li key={i} className="rounded-lg border border-border p-3 text-sm">
                {n.text}
                <span className="block text-xs text-muted-foreground">{n.by} · {formatStepMoment(n.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {item.status === "aberto" && (
        <div className="mt-4">
          <Label htmlFor={`providencia-${item.id}`}>Anotar a providência</Label>
          <Textarea id={`providencia-${item.id}`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1" placeholder="O que a direção fez ou vai fazer, e com quem falou." />
          {error && <p className="mt-1 text-sm font-medium text-destructive" role="alert">{error}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => run(() => { addRestrictedCaseNote(item.id, note); setNote(""); }, "Providência anotada.")}>Salvar providência</Button>
            <Button variant="outline" className="min-h-11" onClick={() => run(() => closeRestrictedCase(item.id), "Caso encerrado.")}>Encerrar caso</Button>
          </div>
        </div>
      )}
      <details className="mt-4 text-sm">
        <summary className="focus-calm cursor-pointer font-medium text-primary">Caminho do registro</summary>
        <div className="mt-3"><RecordPath steps={item.trail} /></div>
      </details>
    </li>
  );
}
