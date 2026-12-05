import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { BellRing, Check, Clock, Eye, Mail, MessageCircle, Mic, Send, ShieldAlert, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  HEALTH_PROTOCOL,
  NOTE_DEMO_TIME,
  NOTE_HISTORY_DAYS,
  NOTE_REPLY_MAX,
  NOTE_TEXT_MAX,
  QUICK_REPLIES,
  ROUTED_NOTICE,
  arrivalLabel,
  formatHour,
  formatNoteDay,
  type DailyNoteView,
} from "@/data/recados";
import {
  getDailyNotesOf,
  getFamilyNoteStatus,
  getNoteReminders,
  getState,
  getTodaysDailyNotes,
  getUnseenNotesByStudent,
  logStudentNotesRead,
  logTodayNotesRead,
  markDailyNoteSeen,
  replyToDailyNote,
  simulateFamilyDailyNote,
  useAppState,
  visibleStudents,
} from "@/data/store";
import {
  DAILY_NOTE_REASONS,
  DAILY_NOTE_REASON_EMOJI,
  DAILY_NOTE_REASON_LABEL,
  GUARDIAN_FLAG_LABEL,
  type DailyNote,
  type DailyNoteReason,
} from "@/data/types";
import { cn } from "@/lib/utils";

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

function ReasonChips({ reasons }: { reasons: DailyNoteReason[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Motivos">
      {reasons.map((r) => (
        <li
          key={r}
          className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground"
        >
          <span aria-hidden>{DAILY_NOTE_REASON_EMOJI[r]}</span>
          {DAILY_NOTE_REASON_LABEL[r]}
        </li>
      ))}
    </ul>
  );
}

/** Um recado, do jeito que o perfil logado pode ler. */
export function DailyNoteItem({ view, showStudent = true }: { view: DailyNoteView; showStudent?: boolean }) {
  const state = useAppState();
  const role = state.role;
  const student = state.db.students.find((s) => s.id === view.studentId);
  const klass = state.db.classes.find((k) => k.id === view.klassId);
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState("");
  const note = view.note;

  const title = showStudent && student && (
    <p className="min-w-0 text-base font-semibold">
      <Link to="/alunos/$id" params={{ id: student.id }} search={{ aba: "recados" }} className="focus-calm hover:underline">
        {student.name}
      </Link>
      {role !== "professora" && klass && (
        <span className="ml-1.5 text-xs font-normal text-muted-foreground">{klass.name}</span>
      )}
    </p>
  );

  if (view.redacted || !note) {
    return (
      <li className="rounded-xl border border-border bg-surface p-4">
        {title}
        <p className="mt-1 flex items-start gap-2 text-sm font-medium text-muted-foreground">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {ROUTED_NOTICE}
          {!view.isToday ? ` · ${formatNoteDay(view.forDate)}` : ""}
        </p>
      </li>
    );
  }

  const canAck = (role === "professora" || role === "coordenacao") && !note.seenBy && view.delivered;
  const canReply = role === "professora" && view.delivered && !note.teacherReply;
  const ChannelIcon = note.channel === "whatsapp" ? MessageCircle : Smartphone;

  function sendReply(text: string) {
    if (attempt(() => replyToDailyNote(view.id, text), "Resposta enviada à família (simulação)")) {
      setReplying(false);
      setReply("");
    }
  }

  return (
    <li
      className={cn(
        "rounded-xl border bg-card p-4",
        view.health && role === "coordenacao" ? "border-attention/50" : "border-border",
      )}
    >
      <div className="flex flex-col gap-1">
        {title}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
          <span>
            {note.authorName} · {note.relation}
          </span>
          <span className="inline-flex items-center gap-1">
            <ChannelIcon className="size-3.5 shrink-0" aria-hidden />
            {view.isToday ? "" : `${formatNoteDay(view.forDate)} · `}
            enviado às {formatHour(note.sentAt.slice(11, 16))}
            {note.sentAt.slice(0, 10) !== note.forDate ? " da véspera" : ""}
          </span>
        </p>
      </div>

      <div className="mt-3">
        <ReasonChips reasons={note.reasons} />
      </div>

      {note.text && (
        <>
          {note.format === "audio" && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Mic className="size-3.5" aria-hidden />
              Transcrição do áudio{note.durationSec ? ` · ${note.durationSec} s` : ""}
            </p>
          )}
          <p className={cn("text-sm leading-relaxed", note.format === "audio" ? "mt-1" : "mt-3")}>“{note.text}”</p>
        </>
      )}
      {view.masked && (
        <p className="mt-1 text-xs text-muted-foreground">
          O nome de outra criança foi ocultado. O texto original fica com a coordenação.
        </p>
      )}

      {view.health && (
        <p
          className={cn(
            "mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
            role === "coordenacao"
              ? "border border-attention/40 bg-attention-soft font-medium text-attention-foreground"
              : "bg-surface text-muted-foreground",
          )}
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {HEALTH_PROTOCOL}.
            {role === "professora" ? " Dose e horário não são combinados pelo Kuida: a família fala com a coordenação." : ""}
          </span>
        </p>
      )}

      {note.guardianFlags.length > 0 && (
        <div className="mt-3 rounded-lg border border-attention/40 bg-attention-soft p-3 text-sm text-attention-foreground">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="size-4 shrink-0" aria-hidden />
            Guardião marcou neste recado
          </p>
          <ul className="mt-1.5 space-y-1">
            {note.guardianFlags.map((f) => (
              <li key={f.type}>
                <span className="font-medium">{GUARDIAN_FLAG_LABEL[f.type]}:</span> “{f.excerpt}”
              </li>
            ))}
          </ul>
        </div>
      )}

      {!view.delivered && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <Clock className="size-4 shrink-0" aria-hidden />
          Enviado fora do horário da escola. {arrivalLabel(state.db.school)}
          {view.isToday ? "" : ` de ${formatNoteDay(view.forDate)}`}.
        </p>
      )}

      {note.seenBy && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-advanced-foreground">
          <Check className="size-4 shrink-0" aria-hidden />
          Ciente: {note.seenBy.by} às {formatHour(note.seenBy.at.slice(11, 16))}
        </p>
      )}
      {note.teacherReply && (
        <div className="mt-2 rounded-lg border border-border bg-surface p-3 text-sm">
          <p className="text-xs font-semibold text-muted-foreground">Resposta da professora</p>
          <p className="mt-0.5">{note.teacherReply.text}</p>
        </div>
      )}
      {view.overdue && role === "coordenacao" && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-attention-foreground">
          <BellRing className="size-4 shrink-0" aria-hidden />
          Lembrete: sem “Ciente” mais de 1 hora depois do início das aulas.
        </p>
      )}

      {(canAck || canReply) && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {canAck && (
            <Button
              size="lg"
              className="min-h-12 flex-1 text-base"
              onClick={() => attempt(() => markDailyNoteSeen(view.id), "A família vai ver que o recado foi lido")}
            >
              <Check className="size-5" aria-hidden />
              Ciente
            </Button>
          )}
          {canReply && !replying && (
            <Button size="lg" variant="outline" className="min-h-12" onClick={() => setReplying(true)}>
              Responder à família
            </Button>
          )}
        </div>
      )}

      {canReply && replying && (
        <div className="mt-3 rounded-lg bg-surface p-3">
          <p className="text-xs font-semibold text-muted-foreground">Resposta curta (opcional)</p>
          <div className="mt-2 flex flex-col gap-2">
            {QUICK_REPLIES.map((q) => (
              <Button
                key={q}
                variant="secondary"
                className="h-auto min-h-11 justify-start whitespace-normal text-left"
                onClick={() => sendReply(q)}
              >
                {q}
              </Button>
            ))}
          </div>
          <Label htmlFor={`resp-${view.id}`} className="mt-3 block">
            Ou escreva a sua
          </Label>
          <div className="mt-1.5 flex gap-2">
            <Input
              id={`resp-${view.id}`}
              className="h-11"
              maxLength={NOTE_REPLY_MAX}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
            <Button className="min-h-11 shrink-0" disabled={!reply.trim()} onClick={() => sendReply(reply)}>
              <Send className="size-4" aria-hidden />
              Enviar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

type Filter = "todos" | "nao_vistos" | "saude";

/** Cartão "Recados de hoje" da Visão geral — professora e coordenação. */
export function DailyNotesCard() {
  const state = useAppState();
  const role = state.role;
  const allowed = role === "professora" || role === "coordenacao";
  const [filter, setFilter] = useState<Filter>("todos");

  // Regra 8: abrir os recados de hoje é uma leitura.
  const logged = useRef("");
  useEffect(() => {
    const real = getState().role;
    if ((real !== "professora" && real !== "coordenacao") || logged.current === real) return;
    logged.current = real;
    try {
      logTodayNotesRead();
    } catch {
      /* sem acesso: nada a registrar */
    }
  }, [role]);

  if (!allowed) return null;

  const notes = getTodaysDailyNotes(state);
  const reminders = getNoteReminders(state);
  const shown = notes.filter((v) =>
    filter === "nao_vistos" ? !v.redacted && !v.note?.seenBy : filter === "saude" ? v.health : true,
  );
  const filters: { id: Filter; label: string }[] = [
    { id: "todos", label: "Todos" },
    { id: "nao_vistos", label: "Não vistos" },
    { id: "saude", label: "Remédio/saúde" },
  ];

  return (
    <section aria-labelledby="recados-hoje" className="mb-6 rounded-xl bg-mint p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id="recados-hoje" className="flex items-center gap-2 text-lg font-semibold text-mint-foreground">
            <Mail className="size-5 shrink-0" aria-hidden />
            Recados de hoje
          </h2>
          <p className="mt-0.5 text-sm text-mint-foreground">
            {notes.length === 0
              ? "Nenhum recado das famílias hoje."
              : `${notes.length} ${notes.length === 1 ? "recado das famílias" : "recados das famílias"}`}
            {role === "professora" ? " — para acolher e observar hoje." : ""}
          </p>
        </div>
        <FamilyNotePreview
          trigger={
            <Button variant="secondary" className="min-h-11 shrink-0">
              <Eye className="size-4" aria-hidden />
              Ver como a família
            </Button>
          }
        />
      </div>

      {role === "coordenacao" && (
        <>
          {reminders.length > 0 && (
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-attention/40 bg-attention-soft px-3 py-2 text-sm font-medium text-attention-foreground">
              <BellRing className="mt-0.5 size-4 shrink-0" aria-hidden />
              Lembrete: {reminders.length}{" "}
              {reminders.length === 1 ? "recado ainda está" : "recados ainda estão"} sem “Ciente” mais de 1 hora
              depois do início das aulas.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar recados de hoje">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "focus-calm min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors",
                  filter === f.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-surface",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </>
      )}

      {shown.length > 0 ? (
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
          {shown.map((v) => (
            <DailyNoteItem key={v.id} view={v} />
          ))}
        </ul>
      ) : (
        notes.length > 0 && <p className="mt-4 text-sm text-mint-foreground">Nenhum recado neste filtro.</p>
      )}

      {role === "professora" && notes.length > 0 && (
        <p className="mt-3 text-xs text-mint-foreground">
          O recado não vira registro sozinho. Depois, faça o registro normal do que você observou.
        </p>
      )}
    </section>
  );
}

/** Envelope com ponto colorido ao lado do nome de quem tem recado de hoje ainda não lido. */
export function DailyNoteEnvelope({ studentId, className }: { studentId: string; className?: string }) {
  const state = useAppState();
  const [open, setOpen] = useState(false);
  const unseen = getUnseenNotesByStudent(state).get(studentId) ?? [];
  if (!unseen.length && !open) return null;
  const student = state.db.students.find((s) => s.id === studentId);
  const today = getTodaysDailyNotes(state).filter((v) => v.studentId === studentId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={`Recado de hoje da família de ${student?.name ?? "aluno"}, ainda não lido`}
          className={cn(
            "focus-calm relative flex size-11 shrink-0 items-center justify-center rounded-full bg-honey text-honey-foreground transition-colors hover:brightness-95",
            className,
          )}
        >
          <Mail className="size-5" aria-hidden />
          <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-attention ring-2 ring-card" aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Recado de hoje · {student?.name}</DialogTitle>
          <DialogDescription>Um aviso da família para acolher e observar hoje.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3">
          {today.map((v) => (
            <DailyNoteItem key={v.id} view={v} showStudent={false} />
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** Seção "Recados da família" da ficha do aluno: histórico dos últimos 30 dias. */
export function StudentDailyNotes({ studentId }: { studentId: string }) {
  const state = useAppState();
  const role = state.role;
  const notes = getDailyNotesOf(studentId, state);

  const logged = useRef("");
  useEffect(() => {
    const key = `${studentId}-${getState().role}`;
    if (logged.current === key) return;
    logged.current = key;
    try {
      logStudentNotesRead(studentId);
    } catch {
      /* sem acesso: nada a registrar */
    }
  }, [studentId, role]);

  return (
    <section className="space-y-4" aria-label="Recados da família">
      <div className="flex flex-col gap-3 rounded-lg bg-mint px-4 py-3 text-sm text-mint-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0">
          Avisos da família sobre como a criança estava no dia. Ficam aqui por {NOTE_HISTORY_DAYS} dias e depois
          somem. O recado não vira registro: quem registra o que observou é a professora.
        </p>
        {role !== "direcao" && (
          <FamilyNotePreview
            studentId={studentId}
            trigger={
              <Button variant="secondary" className="min-h-11 shrink-0">
                <Eye className="size-4" aria-hidden />
                Ver como a família
              </Button>
            }
          />
        )}
      </div>
      {notes.length === 0 ? (
        <p className="card-calm p-5 text-sm text-muted-foreground">
          {role === "direcao"
            ? "Nenhum recado desta criança foi encaminhado à direção nos últimos 30 dias."
            : "Nenhum recado da família nos últimos 30 dias."}
        </p>
      ) : (
        <ul className="space-y-3">
          {notes.map((v) => (
            <DailyNoteItem key={v.id} view={v} showStudent={false} />
          ))}
        </ul>
      )}
    </section>
  );
}

const SEND_TIMES = [
  { id: "agora", label: `Agora, às ${formatHour(NOTE_DEMO_TIME)}`, time: undefined },
  { id: "noite", label: "Hoje às 21h, fora do horário da escola", time: "21:00" },
] as const;

/** Prévia "Ver como a família": o formulário do recado e o que a família vê depois. */
export function FamilyNotePreview({ studentId, trigger }: { studentId?: string; trigger: ReactNode }) {
  const state = useAppState();
  const students = visibleStudents(state);
  const [open, setOpen] = useState(false);
  const [sid, setSid] = useState(studentId ?? "");
  const [reasons, setReasons] = useState<DailyNoteReason[]>([]);
  const [text, setText] = useState("");
  const [audio, setAudio] = useState(false);
  const [when, setWhen] = useState<(typeof SEND_TIMES)[number]["id"]>("agora");
  const [sent, setSent] = useState<DailyNote | null>(null);

  const current = sid || studentId || students[0]?.id || "";
  const student = state.db.students.find((s) => s.id === current);
  const first = student?.name.split(" ")[0] ?? "a criança";
  // o que a família já mandou hoje (só o que o perfil logado também pode ler)
  const mine = current
    ? getDailyNotesOf(current, state).filter((v) => v.isToday && !v.redacted && v.note && v.id !== sent?.id)
    : [];
  const sentNow = sent ? (state.db.dailyNotes.find((n) => n.id === sent.id) ?? sent) : null;

  function reset() {
    setReasons([]);
    setText("");
    setAudio(false);
    setWhen("agora");
    setSent(null);
  }

  function submit() {
    if (!student) return;
    try {
      const note = simulateFamilyDailyNote(
        {
          studentId: student.id,
          authorName: student.guardianName,
          relation: "responsável",
          reasons,
          text,
          format: audio ? "audio" : "texto",
          ...(audio ? { durationSec: 20 } : {}),
          channel: "app_familia",
        },
        SEND_TIMES.find((t) => t.id === when)?.time,
      );
      setSent(note);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível enviar.");
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Ver como a família
            <Badge className="bg-honey text-honey-foreground">Demonstração</Badge>
          </DialogTitle>
          <DialogDescription>
            Assim o responsável manda o recado do dia pelo celular. O envio entra nos dados fictícios.
          </DialogDescription>
        </DialogHeader>

        {!studentId && (
          <div>
            <Label htmlFor="recado-aluno">Aluno fictício</Label>
            <Select
              value={current}
              onValueChange={(v) => {
                setSid(v);
                reset();
              }}
            >
              <SelectTrigger id="recado-aluno" className="mt-1.5 h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="rounded-2xl border-4 border-foreground/70 bg-background p-4" aria-label="Tela do celular da família">
          {sentNow ? (
            <div className="space-y-3 text-sm">
              <p className="text-base font-semibold">Recado enviado 💛</p>
              <ReasonChips reasons={sentNow.reasons} />
              {sentNow.text && <p>“{sentNow.text}”</p>}
              <p className="rounded-lg bg-mint px-3 py-2 font-medium text-mint-foreground" role="status">
                {sentNow.routedTo === "direcao"
                  ? "Recebido pela escola. A direção vai entrar em contato."
                  : getFamilyNoteStatus(sentNow, state)}
              </p>
              {sentNow.teacherReply && <p className="rounded-lg bg-surface px-3 py-2">Professora: {sentNow.teacherReply.text}</p>}
              <Button variant="outline" className="min-h-11 w-full" onClick={reset}>
                Mandar outro recado
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-base font-semibold">Como {first} está hoje?</p>
                <p className="text-sm text-muted-foreground">Toque em um ou mais motivos.</p>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Motivos do recado">
                {DAILY_NOTE_REASONS.map((r) => {
                  const on = reasons.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setReasons((p) => (on ? p.filter((x) => x !== r) : [...p, r]))}
                      className={cn(
                        "focus-calm inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-surface",
                      )}
                    >
                      <span aria-hidden>{DAILY_NOTE_REASON_EMOJI[r]}</span>
                      {DAILY_NOTE_REASON_LABEL[r]}
                    </button>
                  );
                })}
              </div>
              <div>
                <Label htmlFor="recado-texto">
                  {audio ? "Transcrição do áudio (na demonstração, escreva o que seria dito)" : "Quer contar mais? (opcional)"}
                </Label>
                <Textarea
                  id="recado-texto"
                  className="mt-1.5"
                  rows={3}
                  maxLength={NOTE_TEXT_MAX}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <p className="mt-1 text-right text-xs text-muted-foreground">
                  {text.length}/{NOTE_TEXT_MAX}
                </p>
                <Button
                  variant={audio ? "secondary" : "outline"}
                  className="min-h-11 w-full"
                  aria-pressed={audio}
                  onClick={() => setAudio((a) => !a)}
                >
                  <Mic className="size-4" aria-hidden />
                  {audio ? "Áudio de 20 s anexado (simulação) — tocar para tirar" : "Mandar por áudio"}
                </Button>
              </div>
              <div>
                <Label htmlFor="recado-hora" className="flex flex-wrap items-center gap-2">
                  Hora do envio
                  <Badge className="bg-honey text-honey-foreground">Demonstração</Badge>
                </Label>
                <Select value={when} onValueChange={(v) => setWhen(v as typeof when)}>
                  <SelectTrigger id="recado-hora" className="mt-1.5 h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEND_TIMES.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button size="lg" className="min-h-12 w-full text-base" disabled={!reasons.length} onClick={submit}>
                <Send className="size-5" aria-hidden />
                Enviar recado
              </Button>
              <p className="text-xs text-muted-foreground">
                A professora recebe no início da aula. Para urgências, ligue para a escola: {state.db.school.phone}.
              </p>
            </div>
          )}

          {mine.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-semibold text-muted-foreground">Recados de hoje</p>
              <ul className="mt-2 space-y-2">
                {mine.map((v) => (
                  <li key={v.id} className="rounded-lg bg-surface p-3 text-sm">
                    <ReasonChips reasons={v.note!.reasons} />
                    <p className="mt-2 font-medium" role="status">
                      {getFamilyNoteStatus(v.note!, state)}
                    </p>
                    {v.note!.teacherReply && <p className="mt-1 text-muted-foreground">Professora: {v.note!.teacherReply.text}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
