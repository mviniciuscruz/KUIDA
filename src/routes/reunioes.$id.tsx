import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FileText,
  Hourglass,
  MicOff,
  Send,
  ShieldAlert,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { DemoTag, MeetingStatusBadge } from "@/components/meeting/MeetingStatusBadge";
import { AudioRecorder, type RoundPayload } from "@/components/round/AudioRecorder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ALERT_NOTE_MIN,
  MEETING_MAX_SECONDS,
  MSG,
  SUMMARY_MAX_SECONDS,
  currentMinutes,
  deliveriesOf,
  formatDay,
  formatDayTime,
  formatDuration,
  guardiansOf,
  participantsOf,
  recordingOf,
  reviewBlockReason,
} from "@/data/meetings";
import {
  approveMeetingMinutes,
  currentActor,
  editMeetingMinutes,
  getMeeting,
  requestMeetingAdjustment,
  resolveMeetingAlerts,
  sendMeetingForSignature,
  sendMeetingRecording,
  sendMeetingRecordingCopy,
  sendMeetingWrittenSummary,
  simulateConsent,
  simulateOnlineEnd,
  simulateSignature,
  useAppState,
} from "@/data/store";
import {
  DELIVERY_LABEL,
  MEETING_MODE_LABEL,
  SIGN_STATUS_LABEL,
  type Meeting,
  type MeetingMinutes,
  type MeetingStatus,
} from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reunioes/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Reunião com a família — Kuida" },
      {
        name: "description",
        content: "Etapas da reunião com a família: consentimento, gravação, ata, aprovação e assinatura.",
      },
      { property: "og:title", content: "Reunião com a família — Kuida" },
      {
        property: "og:description",
        content: "Etapas da reunião com a família: consentimento, gravação, ata, aprovação e assinatura.",
      },
    ],
  }),
  component: ReuniaoPage,
});

const STEPS = [
  "Agendada",
  "Consentimento",
  "Reunião",
  "Ata em revisão",
  "Ata aprovada",
  "Assinatura",
  "Concluída",
];

const STEP_OF: Record<MeetingStatus, number> = {
  agendada: 0,
  aguardando_consentimento: 1,
  pronta: 2,
  processando: 2,
  ata_em_revisao: 3,
  ata_aprovada: 4,
  em_assinatura: 5,
  assinada: 7,
  cancelada: -1,
};

/** Roda uma regra do store e mostra o motivo quando ela recusa. */
function attempt(run: () => void, ok?: string) {
  try {
    run();
    if (ok) toast.success(ok);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
  }
}

function Timeline({ status }: { status: MeetingStatus }) {
  const at = STEP_OF[status];
  return (
    <ol className="card-calm flex gap-1 overflow-x-auto p-3" aria-label="Etapas da reunião">
      {STEPS.map((label, i) => {
        const done = i < at;
        const current = i === at;
        return (
          <li
            key={label}
            aria-current={current ? "step" : undefined}
            className={cn(
              "flex min-w-24 flex-1 flex-col items-center gap-1.5 rounded-lg px-2 py-2 text-center text-xs",
              current && "bg-secondary font-semibold text-primary",
              !current && !done && "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full border text-xs font-semibold",
                done && "border-primary bg-primary text-primary-foreground",
                current && "border-primary bg-card text-primary",
                !done && !current && "border-border",
              )}
              aria-hidden
            >
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span>{label}</span>
            <span className="sr-only">{done ? "(etapa concluída)" : current ? "(etapa atual)" : "(ainda não chegou)"}</span>
            {current && <span className="text-[11px] font-normal text-muted-foreground" aria-hidden>agora</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Card({ title, tag, children }: { title: string; tag?: ReactNode; children: ReactNode }) {
  return (
    <section className="card-calm space-y-4 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-primary">{title}</h2>
        {tag}
      </div>
      {children}
    </section>
  );
}

function Note({ children, tone = "calm" }: { children: ReactNode; tone?: "calm" | "attention" }) {
  return (
    <p
      className={cn(
        "rounded-lg p-3 text-sm",
        tone === "attention"
          ? "bg-attention-soft text-attention-foreground"
          : "bg-secondary text-secondary-foreground",
      )}
    >
      {children}
    </p>
  );
}

function MinutesView({ minutes }: { minutes: MeetingMinutes }) {
  const blocks: [string, string[]][] = [
    ["Pauta", minutes.agenda],
    ["O que foi conversado", minutes.points],
    ["Combinados", minutes.agreements],
    ["Próximos passos", minutes.nextSteps],
  ];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Versão {minutes.version} da ata</p>
      {blocks.map(([title, items]) => (
        <div key={title}>
          <h3 className="text-sm font-semibold">{title}</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h3 className="text-sm font-semibold">Texto da ata</h3>
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{minutes.text}</p>
      </div>
    </div>
  );
}

function ReuniaoPage() {
  const { id } = Route.useParams();
  const state = useAppState();
  const meeting = getMeeting(id, state);

  if (!meeting) {
    return (
      <div>
        <PageHeader title="Reunião com a família" />
        <EmptyState
          title="Esta reunião não está disponível para o seu perfil"
          description="A professora vê só as reuniões que conduziu. Coordenação e direção veem todas."
          action={
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/reunioes">Voltar para as reuniões</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const db = state.db;
  const student = db.students.find((s) => s.id === meeting.studentId);
  const conductor = db.teachers.find((t) => t.id === meeting.conductedBy)?.name ?? "Escola";
  const guardians = guardiansOf(db, meeting.id);
  const signers = participantsOf(db, meeting.id);
  const recording = recordingOf(db, meeting.id);
  const minutes = currentMinutes(db, meeting.id);
  const deliveries = deliveriesOf(db, meeting.id).filter((d) =>
    guardians.some((g) => g.id === d.participantId),
  );
  const nameOf = (participantId: string) => signers.find((p) => p.id === participantId)?.name ?? "";
  const actor = currentActor(state);
  const isConductor = actor.userId === meeting.conductedBy;

  return (
    <div className="space-y-5">
      <Link
        to="/reunioes"
        className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Reuniões com a família
      </Link>

      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-primary sm:text-3xl">{student?.name ?? "Aluno"}</h1>
        <p className="text-base">{meeting.subject}</p>
        <p className="text-sm text-muted-foreground">
          {formatDayTime(meeting.scheduledAt)} · {MEETING_MODE_LABEL[meeting.mode]} · conduzida por{" "}
          {conductor}
        </p>
        <MeetingStatusBadge status={meeting.status} />
      </header>

      <Timeline status={meeting.status} />

      <StepAction meeting={meeting} minutes={minutes} isConductor={isConductor} />

      <Card title="Gravação">
        {recording ? (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">O que foi gravado</dt>
                <dd className="font-medium">
                  {recording.kind === "reuniao" ? "A reunião inteira" : "Resumo falado de quem conduziu"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Duração</dt>
                <dd className="font-medium">{formatDuration(recording.durationSec)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Será apagada em</dt>
                <dd className="font-medium">{formatDay(recording.deleteAt)}</dd>
              </div>
            </dl>
            <p className="text-xs text-muted-foreground">
              O arquivo de áudio não é guardado na demonstração. O prazo de 90 dias é provisório.
            </p>
            {recording.kind === "reuniao" ? (
              <ul className="space-y-3">
                {guardians.map((g) => (
                  <li key={g.id} className="space-y-1.5">
                    <Button
                      variant="outline"
                      className="min-h-11 w-full justify-start whitespace-normal text-left sm:w-auto"
                      disabled={g.consent !== true}
                      onClick={() =>
                        attempt(
                          () => sendMeetingRecordingCopy(meeting.id, g.id),
                          `Cópia enviada para ${g.name}. O link vale por 7 dias.`,
                        )
                      }
                    >
                      <Send className="size-4 shrink-0" aria-hidden />
                      Enviar cópia aos pais: {g.name}
                    </Button>
                    {g.consent !== true && (
                      <p className="text-sm text-muted-foreground">
                        {g.name} não aceitou a gravação, por isso não recebe cópia.
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <Button variant="outline" className="min-h-11" disabled>
                  <Send className="size-4" aria-hidden />
                  Enviar cópia aos pais
                </Button>
                <p className="text-sm text-muted-foreground">
                  A reunião não foi gravada. O resumo falado é só de quem conduziu e não vai para a
                  família.
                </p>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            {meeting.willRecord === null
              ? "Ainda não há gravação. Ela só acontece se todos os responsáveis disserem sim."
              : meeting.willRecord
                ? "Todos aceitaram: a reunião será gravada."
                : "Sem gravação: alguém preferiu não gravar. Quem conduziu grava só um resumo falado."}
          </p>
        )}
      </Card>

      <Card title="Enviado aos pais">
        {deliveries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nada foi enviado aos responsáveis ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {deliveries.map((d) => (
              <li key={d.id} className="py-3 text-sm first:pt-0 last:pb-0">
                <p className="font-medium">{DELIVERY_LABEL[d.kind]}</p>
                <p className="text-muted-foreground">
                  Para {nameOf(d.participantId)} · {d.channel === "whatsapp" ? "WhatsApp" : "E-mail"} ·{" "}
                  {formatDayTime(d.at)}
                  {d.expiresAt ? ` · o link expira em ${formatDayTime(d.expiresAt)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">Envios simulados: nenhuma mensagem sai de verdade.</p>
      </Card>
    </div>
  );
}

function StepAction({
  meeting,
  minutes,
  isConductor,
}: {
  meeting: Meeting;
  minutes: MeetingMinutes | undefined;
  isConductor: boolean;
}) {
  const state = useAppState();
  const db = state.db;
  const guardians = guardiansOf(db, meeting.id);
  const signers = participantsOf(db, meeting.id);
  const student = db.students.find((s) => s.id === meeting.studentId);
  const firstName = student?.name.split(" ")[0] ?? "o aluno";
  const reviewBlock = reviewBlockReason(currentActor(state), meeting);

  const [note, setNote] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const pdfLink = (label: string) => (
    <Button asChild variant="outline" className="min-h-11">
      <Link to="/reunioes/$id/ata" params={{ id: meeting.id }}>
        <FileText className="size-4" aria-hidden />
        {label}
      </Link>
    </Button>
  );

  if (meeting.status === "aguardando_consentimento") {
    return (
      <Card title="Consentimento para gravar">
        <p className="text-sm text-muted-foreground">
          A reunião só é gravada se todos os responsáveis disserem sim. Uma resposta “não” já decide.
        </p>
        <ul className="space-y-2">
          {guardians.map((g) => (
            <li key={g.id} className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm">
              {g.consent === true ? (
                <Check className="size-5 shrink-0 text-advanced-foreground" aria-hidden />
              ) : g.consent === false ? (
                <X className="size-5 shrink-0 text-attention-foreground" aria-hidden />
              ) : (
                <Hourglass className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <div className="min-w-0">
                <p className="font-medium">{g.name}</p>
                <p className="text-muted-foreground">
                  {g.consent === true
                    ? `Aceitou gravar em ${formatDayTime(g.consentAt ?? "")}`
                    : g.consent === false
                      ? "Preferiu não gravar"
                      : "Aguardando resposta"}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="space-y-3 rounded-lg border border-dashed border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">Simular resposta do responsável</p>
            <DemoTag />
          </div>
          <p className="text-xs text-muted-foreground">
            No Kuida de verdade, só o responsável responde, pelo link que recebe.
          </p>
          {guardians
            .filter((g) => g.consent === null)
            .map((g) => (
              <div key={g.id} className="grid gap-2 sm:grid-cols-2">
                <Button
                  variant="outline"
                  className="min-h-11 whitespace-normal"
                  onClick={() => attempt(() => simulateConsent(meeting.id, g.id, true))}
                >
                  <Check className="size-4 shrink-0" aria-hidden />
                  {g.name} aceita gravar
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11 whitespace-normal"
                  onClick={() => attempt(() => simulateConsent(meeting.id, g.id, false))}
                >
                  <X className="size-4 shrink-0" aria-hidden />
                  {g.name} prefere não gravar
                </Button>
              </div>
            ))}
        </div>
      </Card>
    );
  }

  if (meeting.status === "pronta") {
    const online = meeting.mode !== "presencial";
    const record = meeting.willRecord === true;
    const send = (p: RoundPayload) =>
      attempt(
        () =>
          p.kind === "audio"
            ? sendMeetingRecording(meeting.id, {
                kind: record ? "reuniao" : "resumo_falado",
                durationSec: p.durationSec,
              })
            : sendMeetingWrittenSummary(meeting.id, p.text),
        "Recebido. A ata foi criada e está em revisão.",
      );
    const recorder = (
      <div className="space-y-3">
        <h3 className="text-center text-base font-semibold">
          {record && !online ? "Gravar reunião" : "Gravar resumo falado (1 a 2 minutos, só a sua voz)"}
        </h3>
        {isConductor ? (
          <AudioRecorder
            key={record && !online ? "reuniao" : "resumo"}
            studentName={firstName}
            maxSeconds={record && !online ? MEETING_MAX_SECONDS : SUMMARY_MAX_SECONDS}
            recordLabel={record && !online ? "Gravar reunião" : "Gravar resumo falado"}
            idleHint={
              record && !online
                ? "Toque para gravar a reunião"
                : "Toque para gravar o resumo (até 2 minutos)"
            }
            writePrompt="O que foi conversado e combinado na reunião?"
            onSend={send}
          />
        ) : (
          <Note>{MSG.onlyConductor}</Note>
        )}
      </div>
    );
    return (
      <Card title={online ? "Reunião online" : "Reunião presencial"}>
        {online && (
          <div className="space-y-1 rounded-lg border border-border p-3 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <Video className="size-4 shrink-0" aria-hidden />
              Link do {MEETING_MODE_LABEL[meeting.mode]} (fictício)
            </p>
            <p className="break-all text-muted-foreground">{meeting.link}</p>
          </div>
        )}
        {record ? (
          <Note>
            {online
              ? "Gravação automática ligada: todos os responsáveis aceitaram."
              : "Todos os responsáveis aceitaram: esta reunião pode ser gravada."}
          </Note>
        ) : (
          <Note tone="attention">
            <MicOff className="mr-1.5 inline size-4 align-text-bottom" aria-hidden />
            Sem gravação: alguém preferiu não gravar.
          </Note>
        )}
        {online && record ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="min-h-11"
              onClick={() =>
                attempt(
                  () => simulateOnlineEnd(meeting.id),
                  "Reunião encerrada. A ata foi criada e está em revisão.",
                )
              }
            >
              Simular fim da reunião online
            </Button>
            <DemoTag />
          </div>
        ) : (
          <>
            {online && (
              <p className="text-sm text-muted-foreground">
                Depois da reunião, quem conduziu grava um resumo para montar a ata.
              </p>
            )}
            {recorder}
          </>
        )}
      </Card>
    );
  }

  if (meeting.status === "processando") {
    return (
      <Card title="Preparando a ata">
        <p className="text-sm text-muted-foreground">A ata está sendo montada e logo vai para revisão.</p>
      </Card>
    );
  }

  if (!minutes) return null;

  if (meeting.status === "ata_em_revisao") {
    const openAlerts = minutes.alerts.length > 0 && !minutes.alertsResolved;
    return (
      <Card title="Ata em revisão">
        {minutes.alerts.length > 0 && (
          <div
            role={openAlerts ? "alert" : undefined}
            className="space-y-2 rounded-lg border border-attention/40 bg-attention-soft p-4 text-sm text-attention-foreground"
          >
            <p className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="size-5 shrink-0" aria-hidden />
              {openAlerts ? "Alerta do Guardião: confira antes de aprovar" : "Alerta do Guardião resolvido"}
            </p>
            <ul className="space-y-1">
              {minutes.alerts.map((a) => (
                <li key={a.excerpt}>
                  {a.type}: “{a.excerpt}”
                </li>
              ))}
            </ul>
            {minutes.alertsNote && <p>Nota de quem resolveu: {minutes.alertsNote}</p>}
          </div>
        )}

        {editing ? (
          <div className="space-y-2">
            <Label htmlFor="ata-texto">Texto da ata</Label>
            <Textarea id="ata-texto" rows={7} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-h-11"
                onClick={() =>
                  attempt(() => {
                    editMeetingMinutes(meeting.id, draft);
                    setEditing(false);
                  }, "Texto da ata salvo.")
                }
              >
                Salvar texto
              </Button>
              <Button variant="ghost" className="min-h-11" onClick={() => setEditing(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <>
            <MinutesView minutes={minutes} />
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => {
                setDraft(minutes.text);
                setEditing(true);
              }}
            >
              Editar texto da ata
            </Button>
          </>
        )}

        {reviewBlock ? (
          <Note>{reviewBlock}</Note>
        ) : (
          <div className="space-y-3 border-t border-border pt-4">
            {openAlerts && (
              <div className="space-y-2">
                <Label htmlFor="alerta-nota">Como o alerta foi resolvido?</Label>
                <Textarea
                  id="alerta-nota"
                  rows={2}
                  value={note}
                  placeholder={`Pelo menos ${ALERT_NOTE_MIN} letras`}
                  onChange={(e) => setNote(e.target.value)}
                />
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() =>
                    attempt(() => {
                      resolveMeetingAlerts(meeting.id, note);
                      setNote("");
                    }, "Alertas resolvidos.")
                  }
                >
                  Resolver alertas
                </Button>
              </div>
            )}
            <div className="grid gap-2 sm:flex sm:flex-wrap">
              <Button
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  attempt(() => requestMeetingAdjustment(meeting.id), "Ajuste pedido. Chegou uma nova versão da ata.")
                }
              >
                Pedir ajuste
              </Button>
              <Button
                className="min-h-11"
                onClick={() => attempt(() => approveMeetingMinutes(meeting.id), "Ata aprovada.")}
              >
                <CheckCircle2 className="size-4" aria-hidden />
                Aprovar ata
              </Button>
            </div>
            {openAlerts && (
              <p className="text-sm text-muted-foreground">
                A aprovação fica bloqueada enquanto o alerta não for resolvido.
              </p>
            )}
          </div>
        )}
      </Card>
    );
  }

  if (meeting.status === "ata_aprovada") {
    const approver = db.teachers.find((t) => t.id === minutes.approvedBy)?.name;
    return (
      <Card title="Ata aprovada">
        <p className="text-sm text-muted-foreground">
          Aprovada por {approver ?? "coordenação"} em {formatDayTime(minutes.approvedAt ?? "")}. Depois
          de aprovada, a ata não muda.
        </p>
        <MinutesView minutes={minutes} />
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          {pdfLink("Ver PDF da ata")}
          <Button
            className="min-h-11"
            onClick={() =>
              attempt(() => sendMeetingForSignature(meeting.id), "Ata enviada para assinatura.")
            }
          >
            <Send className="size-4" aria-hidden />
            Enviar para assinatura
          </Button>
        </div>
      </Card>
    );
  }

  if (meeting.status === "em_assinatura") {
    return (
      <Card title="Em assinatura" tag={<DemoTag />}>
        <p className="text-sm text-muted-foreground">
          A ata só fica assinada quando todos assinarem: os responsáveis e quem conduziu. Uma recusa
          devolve a ata para revisão. Os botões abaixo fazem o papel de cada pessoa.
        </p>
        <ul className="space-y-3">
          {signers.map((p) => (
            <li key={p.id} className="space-y-2 rounded-lg border border-border p-3 text-sm">
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-muted-foreground">
                  {p.role === "responsavel" ? "Responsável" : "Conduziu a reunião"} ·{" "}
                  {SIGN_STATUS_LABEL[p.signStatus]}
                  {p.signedAt ? ` em ${formatDayTime(p.signedAt)}` : ""}
                </p>
              </div>
              {p.signStatus !== "assinou" && (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="min-h-11 whitespace-normal"
                    aria-label={`Simular: ${p.name} assinou`}
                    onClick={() => attempt(() => simulateSignature(meeting.id, p.id, "assinou"))}
                  >
                    Simular: assinou
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11 whitespace-normal"
                    aria-label={`Simular: ${p.name} recusou`}
                    onClick={() =>
                      attempt(
                        () => simulateSignature(meeting.id, p.id, "recusou"),
                        "Assinatura recusada. A ata voltou para revisão.",
                      )
                    }
                  >
                    Simular: recusou
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {pdfLink("Ver PDF da ata")}
      </Card>
    );
  }

  if (meeting.status === "assinada") {
    return (
      <Card title="Reunião concluída">
        <p className="inline-flex items-center gap-2 rounded-full border border-advanced/30 bg-advanced-soft px-3 py-1.5 text-sm font-semibold text-advanced-foreground">
          <CheckCircle2 className="size-4" aria-hidden />
          Ata assinada por todos
        </p>
        <ul className="space-y-1 text-sm">
          {signers.map((p) => (
            <li key={p.id}>
              {p.name}: assinou em {formatDayTime(p.signedAt ?? "")}
            </li>
          ))}
        </ul>
        {pdfLink("Ver PDF assinado")}
        <p className="text-sm text-muted-foreground">
          O que foi enviado aos pais está no cartão “Enviado aos pais”, logo abaixo.
        </p>
      </Card>
    );
  }

  return null;
}
