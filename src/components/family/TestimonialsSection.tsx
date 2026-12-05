import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  Home,
  Megaphone,
  MessageCircle,
  MessageSquareReply,
  Mic,
  PenLine,
  ShieldAlert,
  Smartphone,
  StickyNote,
  UserRound,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatTestimonialDate, type TestimonialView } from "@/data/depoimentos";
import {
  addTestimonialNote,
  archiveTestimonial,
  getState,
  getTestimonials,
  logTestimonialsRead,
  markTestimonialRead,
  registerInPersonTestimonial,
  replyToTestimonial,
  requestTestimonialMarketing,
  setTestimonialKind,
  simulateMarketingAnswer,
  takeTestimonialToCasa,
  useAppState,
} from "@/data/store";
import {
  GUARDIAN_FLAG_LABEL,
  TESTIMONIAL_CHANNEL_LABEL,
  TESTIMONIAL_KINDS,
  TESTIMONIAL_KIND_LABEL,
  TESTIMONIAL_STATUS_LABEL,
  type TestimonialChannel,
  type TestimonialKind,
  type TestimonialStatus,
} from "@/data/types";
import { cn } from "@/lib/utils";

const CHANNEL_ICON: Record<TestimonialChannel, typeof Mic> = {
  whatsapp: MessageCircle,
  app_familia: Smartphone,
  presencial: UserRound,
};

const KIND_STYLE: Record<TestimonialKind, string> = {
  sobre_a_crianca: "bg-secondary text-secondary-foreground",
  elogio: "bg-advanced-soft text-advanced-foreground",
  sugestao: "bg-steady-soft text-steady-foreground",
  preocupacao: "bg-attention-soft text-attention-foreground",
};

const STATUS_STYLE: Record<TestimonialStatus, string> = {
  novo: "bg-honey text-honey-foreground",
  lido: "bg-surface text-muted-foreground border border-border",
  respondido: "bg-advanced-soft text-advanced-foreground",
  arquivado: "bg-surface text-muted-foreground border border-border",
};

/** Mostra o erro da regra (sempre em português) em vez de quebrar a tela. */
function attempt(run: () => void, done: string) {
  try {
    run();
    toast.success(done);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    return false;
  }
}

type DialogState = { mode: "reply" | "note"; id: string } | { mode: "register" } | null;

/** Depoimentos espontâneos da família, na ficha do aluno. */
export function TestimonialsSection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const role = state.role;
  const isManager = role === "direcao" || role === "coordenacao";
  const all = getTestimonials(studentId, state);
  const [filter, setFilter] = useState<TestimonialKind | "todos">("todos");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [speaking, setSpeaking] = useState<string | null>(null);

  // Regra 8: abrir a lista já é uma leitura.
  const logged = useRef("");
  useEffect(() => {
    // perfil de verdade (não o da hidratação), para não registrar duas vezes ao carregar a página
    const key = `${studentId}-${getState().role}`;
    if (logged.current !== key) {
      logged.current = key;
      try {
        logTestimonialsRead(studentId);
      } catch {
        /* sem acesso: nada a registrar */
      }
    }
    return () => {
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, [studentId, role]);

  const matches = (t: TestimonialView) => filter === "todos" || t.kind === filter;
  const active = all.filter((t) => t.status !== "arquivado" && matches(t));
  const archived = all.filter((t) => t.status === "arquivado" && matches(t));
  const hasAny = all.length > 0;

  function listen(t: TestimonialView) {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) {
      toast.error("Este navegador não lê o texto em voz alta. A transcrição está logo acima.");
      return;
    }
    synth.cancel();
    if (speaking === t.id) {
      setSpeaking(null);
      return;
    }
    const u = new SpeechSynthesisUtterance(t.text);
    u.lang = "pt-BR";
    u.onend = () => setSpeaking(null);
    u.onerror = () => setSpeaking(null);
    setSpeaking(t.id);
    synth.speak(u);
  }

  return (
    <section className="space-y-4" aria-label="Depoimentos da família">
      <div className="flex flex-col gap-3 rounded-lg bg-mint px-4 py-3 text-sm text-mint-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0">
          O que a família conta espontaneamente, sem formulário. Nenhum depoimento é usado em divulgação
          sem a autorização da família.
        </p>
        <Button
          className="min-h-11 shrink-0"
          variant="secondary"
          onClick={() => setDialog({ mode: "register" })}
        >
          <PenLine className="size-4" aria-hidden />
          Registrar depoimento recebido pessoalmente
        </Button>
      </div>

      {hasAny && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
          {(["todos", ...TESTIMONIAL_KINDS] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={cn(
                "focus-calm min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors",
                filter === k
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:bg-surface",
              )}
            >
              {k === "todos" ? "Todos" : TESTIMONIAL_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      )}

      {!hasAny ? (
        <EmptyState
          title="Ainda não há depoimentos"
          description="Ainda não há depoimentos. Quando a família mandar uma mensagem espontânea pelo WhatsApp da escola, ela aparece aqui."
          icon={<MessageCircle className="size-6" aria-hidden />}
        />
      ) : active.length === 0 ? (
        <p className="card-calm p-5 text-sm text-muted-foreground">
          Nenhum depoimento deste tipo na lista principal.
        </p>
      ) : (
        <ul className="space-y-4">
          {active.map((t) => (
            <TestimonialCard
              key={t.id}
              t={t}
              role={role}
              isManager={isManager}
              speaking={speaking === t.id}
              onListen={() => listen(t)}
              onDialog={setDialog}
            />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <details className="text-sm">
          <summary className="focus-calm cursor-pointer py-2 font-medium text-muted-foreground">
            Arquivados ({archived.length})
          </summary>
          <ul className="mt-2 space-y-4 opacity-80">
            {archived.map((t) => (
              <TestimonialCard
                key={t.id}
                t={t}
                role={role}
                isManager={isManager}
                speaking={speaking === t.id}
                onListen={() => listen(t)}
                onDialog={setDialog}
              />
            ))}
          </ul>
        </details>
      )}

      <TestimonialDialog studentId={studentId} dialog={dialog} onClose={() => setDialog(null)} />
    </section>
  );
}

function TestimonialCard({
  t,
  role,
  isManager,
  speaking,
  onListen,
  onDialog,
}: {
  t: TestimonialView;
  role: string;
  isManager: boolean;
  speaking: boolean;
  onListen: () => void;
  onDialog: (d: DialogState) => void;
}) {
  const ChannelIcon = CHANNEL_ICON[t.channel];
  const archived = t.status === "arquivado";

  return (
    <li className="card-calm p-4 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold">
            {t.authorName} <span className="font-normal text-muted-foreground">· {t.relation}</span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{formatTestimonialDate(t.receivedAt)}</span>
            <span className="inline-flex items-center gap-1">
              <ChannelIcon className="size-3.5 shrink-0" aria-hidden />
              {TESTIMONIAL_CHANNEL_LABEL[t.channel]}
              {t.registeredBy ? ` · anotado por ${t.registeredBy}` : ""}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isManager && !archived ? (
            <Select
              value={t.kind}
              onValueChange={(v) =>
                attempt(() => setTestimonialKind(t.id, v as TestimonialKind), "Tipo do depoimento corrigido")
              }
            >
              <SelectTrigger
                aria-label="Tipo do depoimento (sugerido automaticamente, pode corrigir)"
                className={cn("h-9 w-auto gap-1.5 rounded-full border-0 px-3 text-xs font-semibold", KIND_STYLE[t.kind])}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TESTIMONIAL_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {TESTIMONIAL_KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Badge className={KIND_STYLE[t.kind]}>{TESTIMONIAL_KIND_LABEL[t.kind]}</Badge>
          )}
          <Badge className={STATUS_STYLE[t.status]}>{TESTIMONIAL_STATUS_LABEL[t.status]}</Badge>
        </div>
      </div>

      {t.directionOnly && (
        <p className="mt-3 flex items-start gap-2 rounded-lg border border-attention/40 bg-attention-soft px-3 py-2 text-sm font-medium text-attention-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Encaminhado à direção. Só a direção vê este depoimento.
        </p>
      )}

      {t.format === "audio" && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Mic className="size-3.5" aria-hidden />
          Transcrição do áudio{t.durationSec ? ` · ${t.durationSec} s` : ""}
        </p>
      )}
      <p className={cn("text-sm leading-relaxed", t.format === "audio" ? "mt-1" : "mt-3")}>“{t.text}”</p>
      {t.masked && (
        <p className="mt-1 text-xs text-muted-foreground">
          O nome de outra criança foi ocultado. O texto original fica com a coordenação.
        </p>
      )}
      {t.format === "audio" && (
        <Button variant="outline" size="sm" className="mt-2 min-h-11" onClick={onListen} aria-pressed={speaking}>
          <Volume2 className="size-4" aria-hidden />
          {speaking ? "Parar" : "Ouvir transcrição"}
        </Button>
      )}

      {t.guardianFlags.length > 0 && (
        <div className="mt-3 rounded-lg border border-attention/40 bg-attention-soft p-3 text-sm text-attention-foreground">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="size-4 shrink-0" aria-hidden />
            Guardião marcou neste depoimento
          </p>
          <ul className="mt-1.5 space-y-1">
            {t.guardianFlags.map((f) => (
              <li key={f.type}>
                <span className="font-medium">{GUARDIAN_FLAG_LABEL[f.type]}:</span> “{f.excerpt}”
              </li>
            ))}
          </ul>
        </div>
      )}

      {t.reply && (
        <div className="mt-3 rounded-lg border border-border bg-surface p-3 text-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <MessageSquareReply className="size-3.5" aria-hidden />
            Resposta da escola · {t.reply.by} · {formatTestimonialDate(t.reply.at)}
          </p>
          <p className="mt-1">{t.reply.text}</p>
        </div>
      )}

      {t.internalNotes.map((n) => (
        <div key={n.at + n.by + n.text} className="mt-3 rounded-lg border border-dashed border-border bg-surface p-3 text-sm">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <StickyNote className="size-3.5" aria-hidden />
            Nota interna · {n.by} · {formatTestimonialDate(n.at)} · não vai para a família
          </p>
          <p className="mt-1">{n.text}</p>
        </div>
      ))}

      {t.recordId && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Home className="size-3.5" aria-hidden />
          Levado para a trilha Casa. O registro guarda o vínculo com este depoimento.
        </p>
      )}

      {t.marketingRequest && (
        <div className="mt-3 rounded-lg border border-border bg-surface p-3 text-sm">
          <p className="flex items-start gap-1.5">
            <Megaphone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              {!t.marketingRequest.answeredAt
                ? `Autorização para divulgar pedida por ${t.marketingRequest.by} em ${formatTestimonialDate(t.marketingRequest.at)}. Aguardando a família — até lá, o depoimento não pode ser divulgado.`
                : t.marketingConsent
                  ? "A família autorizou a divulgação deste elogio."
                  : "A família não autorizou a divulgação. O depoimento continua só na escola."}
            </span>
          </p>
          {!t.marketingRequest.answeredAt && role === "direcao" && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge className="bg-honey text-honey-foreground">Demonstração</Badge>
              <Button
                size="sm"
                variant="outline"
                className="min-h-11"
                onClick={() => attempt(() => simulateMarketingAnswer(t.id, true), "A família autorizou (simulação)")}
              >
                Simular: família autorizou
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="min-h-11"
                onClick={() => attempt(() => simulateMarketingAnswer(t.id, false), "A família não autorizou (simulação)")}
              >
                Simular: família não autorizou
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {t.status === "novo" && (
          <Button
            size="sm"
            variant="secondary"
            className="min-h-11"
            onClick={() => attempt(() => markTestimonialRead(t.id), "Depoimento marcado como lido")}
          >
            <Check className="size-4" aria-hidden />
            Marcar como lido
          </Button>
        )}
        {isManager && !archived && (
          <Button size="sm" className="min-h-11" onClick={() => onDialog({ mode: "reply", id: t.id })}>
            <MessageSquareReply className="size-4" aria-hidden />
            {t.reply ? "Responder de novo" : "Responder à família"}
          </Button>
        )}
        {role === "professora" && (
          <Button size="sm" variant="outline" className="min-h-11" onClick={() => onDialog({ mode: "note", id: t.id })}>
            <StickyNote className="size-4" aria-hidden />
            Nota interna
          </Button>
        )}
        {role === "coordenacao" && t.kind === "sobre_a_crianca" && !t.recordId && !archived && (
          <Button
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() => attempt(() => takeTestimonialToCasa(t.id), "Registro criado na trilha Casa")}
          >
            <Home className="size-4" aria-hidden />
            Levar para a trilha Casa
          </Button>
        )}
        {role === "direcao" && t.kind === "elogio" && !t.marketingRequest && !archived && (
          <Button
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() =>
              attempt(() => requestTestimonialMarketing(t.id), "Pedido registrado. Nada é divulgado até a família responder.")
            }
          >
            <Megaphone className="size-4" aria-hidden />
            Pedir autorização para divulgar
          </Button>
        )}
        {isManager && !archived && (
          <Button
            size="sm"
            variant="ghost"
            className="min-h-11"
            onClick={() => attempt(() => archiveTestimonial(t.id), "Depoimento arquivado. Ele continua em “Arquivados”.")}
          >
            <Archive className="size-4" aria-hidden />
            Arquivar
          </Button>
        )}
      </div>

      {role === "professora" && t.kind === "preocupacao" && !t.reply && (
        <p className="mt-2 text-xs text-muted-foreground">
          Quem responde à família é a coordenação ou a direção. Você pode deixar uma nota interna para elas.
        </p>
      )}
      {t.readBy.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Lido por {[...new Set(t.readBy.map((r) => r.by))].join(", ")}
        </p>
      )}
    </li>
  );
}

function TestimonialDialog({
  studentId,
  dialog,
  onClose,
}: {
  studentId: string;
  dialog: DialogState;
  onClose: () => void;
}) {
  const state = useAppState();
  const student = state.db.students.find((s) => s.id === studentId);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [relation, setRelation] = useState("responsável");

  useEffect(() => {
    if (!dialog) return;
    setText("");
    setAuthor(dialog.mode === "register" ? (student?.guardianName ?? "") : "");
    setRelation("responsável");
  }, [dialog, student?.guardianName]);

  if (!dialog) return null;

  const title =
    dialog.mode === "reply"
      ? "Responder à família"
      : dialog.mode === "note"
        ? "Nota interna para a coordenação"
        : "Registrar depoimento recebido pessoalmente";

  function submit() {
    if (!dialog) return;
    const ok =
      dialog.mode === "reply"
        ? attempt(() => replyToTestimonial(dialog.id, text), "Resposta enviada pelo WhatsApp da escola (simulação)")
        : dialog.mode === "note"
          ? attempt(() => addTestimonialNote(dialog.id, text), "Nota interna salva para a coordenação")
          : attempt(
              () => registerInPersonTestimonial({ studentId, authorName: author, relation, text }),
              "Depoimento registrado",
            );
    if (ok) onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {dialog.mode === "reply"
              ? "A resposta sai pelo WhatsApp da escola."
              : dialog.mode === "note"
                ? "A nota fica só dentro da escola. Quem responde à família é a coordenação ou a direção."
                : `Anote o que o responsável de ${student?.name.split(" ")[0] ?? "a criança"} contou, do jeito que ele disse. O Kuida sugere o tipo e a coordenação pode corrigir.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {dialog.mode === "register" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="dep-autor">Quem contou</Label>
                <Input id="dep-autor" className="mt-1.5 h-11" value={author} onChange={(e) => setAuthor(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="dep-relacao">Relação com a criança</Label>
                <Select value={relation} onValueChange={setRelation}>
                  <SelectTrigger id="dep-relacao" className="mt-1.5 h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["mãe", "pai", "avó", "avô", "responsável"].map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <div>
            <Label htmlFor="dep-texto">
              {dialog.mode === "reply" ? "Resposta" : dialog.mode === "note" ? "Nota" : "O que foi dito"}
            </Label>
            <Textarea
              id="dep-texto"
              className="mt-1.5"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                dialog.mode === "register"
                  ? "Ex.: Contou que em casa ela pediu para ler de novo a história do sapo."
                  : undefined
              }
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="min-h-11" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="min-h-11" onClick={submit} disabled={!text.trim()}>
            {dialog.mode === "reply" ? "Enviar resposta" : dialog.mode === "note" ? "Salvar nota" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
