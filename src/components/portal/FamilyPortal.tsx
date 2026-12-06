import { Link } from "@tanstack/react-router";
import { CalendarClock, CheckCircle2, Download, FileText, HeartHandshake, MessageCircleHeart, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FamilyPeiCard } from "@/components/inclusion/FamilyPeiCard";
import { initialsOf } from "@/components/people/roles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  TESTIMONIAL_MAX,
  familyAttendanceWarning,
  formatPortalDay,
  formatPortalMoment,
  type FamilyPanel,
  type PortalChild,
  type PortalDocument,
  type PortalMeeting,
  type PortalNote,
} from "@/data/portal";
import { NOTE_TEXT_MAX } from "@/data/recados";
import {
  currentPerson,
  familyAnswerConsent,
  familyOpenSummary,
  familySendNote,
  familySendTestimonial,
  getFamilyChildren,
  getFamilyPanel,
  logFamilyPortalView,
  useAppState,
} from "@/data/store";
import { DAILY_NOTE_REASONS, DAILY_NOTE_REASON_LABEL, type DailyNoteReason } from "@/data/types";

export const PORTAL_TABS = [
  { id: "inicio", label: "Início" },
  { id: "evolucao", label: "Evolução" },
  { id: "notas", label: "Notas e faltas" },
  { id: "documentos", label: "Documentos" },
  { id: "recados", label: "Recados" },
  { id: "reunioes", label: "Reuniões" },
] as const;
export type PortalTab = (typeof PORTAL_TABS)[number]["id"];

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir. Tente de novo.");

/** O portal lê só o que as funções da família devolvem — nunca os dados da escola. */
export function useFamilyChildren(): PortalChild[] {
  const state = useAppState();
  try {
    return getFamilyChildren(state);
  } catch {
    return [];
  }
}

export function useFamilyPanel(studentId: string | undefined): FamilyPanel | null {
  const state = useAppState();
  if (!studentId) return null;
  try {
    return getFamilyPanel(studentId, state);
  } catch {
    return null;
  }
}

/** Grava "Família visualizou" uma vez a cada criança aberta. */
export function useLogFamilyView(studentId: string | undefined, what: string) {
  useEffect(() => {
    if (!studentId) return;
    try {
      logFamilyPortalView(studentId, what);
    } catch {
      // sem acesso: nada a registrar
    }
  }, [studentId, what]);
}

export function FamilyPortal({
  childId,
  tab,
  onChild,
  onTab,
}: {
  childId?: string;
  tab?: string;
  onChild: (id: string) => void;
  onTab: (tab: PortalTab) => void;
}) {
  const state = useAppState();
  const person = currentPerson(state);
  const children = useFamilyChildren();
  const child = children.find((c) => c.studentId === childId) ?? children[0];
  const panel = useFamilyPanel(child && !child.blocked ? child.studentId : undefined);
  const active: PortalTab = PORTAL_TABS.some((t) => t.id === tab) ? (tab as PortalTab) : "inicio";
  useLogFamilyView(panel?.child.studentId, "o portal");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold text-primary sm:text-3xl">Portal da Família</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {person ? `Olá, ${person.name.split(" ")[0]}. ` : ""}Aqui está o que a escola compartilhou com você.
        </p>
      </div>

      {children.length === 0 && (
        <p role="status" className="card-calm p-5 text-sm text-muted-foreground">
          Nenhuma criança disponível nesta conta no momento. Procure a secretaria da escola.
        </p>
      )}

      {children.length > 1 && (
        <div role="group" aria-label="Escolha a criança" className="flex gap-2 overflow-x-auto pb-1">
          {children.map((c) => {
            const on = c.studentId === child?.studentId;
            return (
              <button
                key={c.studentId}
                type="button"
                aria-pressed={on}
                onClick={() => onChild(c.studentId)}
                className={`focus-calm flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}
              >
                <span aria-hidden className={`flex size-8 items-center justify-center rounded-full text-xs ${on ? "bg-primary-foreground/20" : "bg-primary/10 text-primary"}`}>
                  {initialsOf(c.name)}
                </span>
                {c.firstName}
              </button>
            );
          })}
        </div>
      )}

      {child?.blocked && (
        <div role="status" className="card-calm p-5">
          <p className="text-base font-semibold">{child.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{child.message}.</p>
        </div>
      )}

      {panel && (
        <>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-gradient-calm p-4">
            <span aria-hidden className="flex size-12 items-center justify-center rounded-full bg-card text-sm font-semibold text-primary">
              {initialsOf(panel.child.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{panel.child.name}</p>
              <p className="text-sm text-muted-foreground">
                {panel.child.klassName}
                {panel.child.teacherName ? ` · Professora ${panel.child.teacherName}` : ""}
              </p>
            </div>
          </div>

          <Tabs value={active} onValueChange={(v) => onTab(v as PortalTab)}>
            <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto">
              {PORTAL_TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="min-h-11 shrink-0 px-3">
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="inicio">
              <HomeTab panel={panel} onTab={onTab} />
            </TabsContent>
            <TabsContent value="evolucao">
              <EvolutionTab panel={panel} />
            </TabsContent>
            <TabsContent value="notas">
              <GradesTab panel={panel} />
            </TabsContent>
            <TabsContent value="documentos">
              <DocumentsTab panel={panel} />
            </TabsContent>
            <TabsContent value="recados">
              <MessagesTab panel={panel} />
            </TabsContent>
            <TabsContent value="reunioes">
              <MeetingsTab panel={panel} />
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="card-calm p-4 sm:p-5">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;

function SoftWarning({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mt-3 flex gap-2 rounded-xl bg-honey/30 p-3 text-sm">
      <HeartHandshake className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

// ---------- Início ----------

function HomeTab({ panel, onTab }: { panel: FamilyPanel; onTab: (t: PortalTab) => void }) {
  const { home } = panel;
  const more = (tab: PortalTab, label: string) => (
    <button type="button" onClick={() => onTab(tab)} className="focus-calm min-h-11 px-1 text-sm font-semibold text-primary">
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl bg-gradient-calm p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Últimos 30 dias</p>
        <p className="mt-1 text-lg font-semibold leading-snug">{home.headline}.</p>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ["Presenças", home.presences],
              ["Faltas", home.absences],
              ["Novidades", home.news],
            ] as const
          ).map(([label, n]) => (
            <div key={label} className="rounded-xl bg-card p-3">
              <dd className="text-2xl font-semibold text-primary">{n}</dd>
              <dt className="text-xs text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <Card title="Próxima reunião" action={more("reunioes", "Ver reuniões")}>
        {home.nextMeeting ? <MeetingCard meeting={home.nextMeeting} compact /> : <Empty>Nenhuma reunião marcada por enquanto.</Empty>}
      </Card>

      <Card title="Seu último recado" action={more("recados", "Enviar recado")}>
        {home.lastNote ? <NoteItem note={home.lastNote} /> : <Empty>Você ainda não enviou recados pelo portal.</Empty>}
      </Card>
    </div>
  );
}

// ---------- Evolução ----------

function EvolutionTab({ panel }: { panel: FamilyPanel }) {
  const { attendance, moods, news, summaries } = panel;
  return (
    <div className="flex flex-col gap-4">
      <Card title="Presença do mês">
        {attendance.weeks.length === 0 ? (
          <Empty>Ainda não há chamada registrada neste período.</Empty>
        ) : (
          <>
            <ul className="grid grid-cols-4 items-end gap-3" aria-label="Presenças por semana">
              {attendance.weeks.map((w) => (
                <li key={w.label} className="flex flex-col items-center gap-1 text-center">
                  <span className="text-xs font-semibold">
                    {w.present} de {w.total}
                  </span>
                  <span aria-hidden className="flex h-24 w-full max-w-12 items-end overflow-hidden rounded-lg bg-muted">
                    <span className="w-full rounded-lg bg-primary" style={{ height: `${w.total ? Math.max(6, (w.present / w.total) * 100) : 0}%` }} />
                  </span>
                  <span className="text-[11px] leading-tight text-muted-foreground">{w.label}</span>
                </li>
              ))}
            </ul>
            {attendance.rate !== null && <p className="mt-3 text-sm text-muted-foreground">Presença nestas semanas: {attendance.rate}%.</p>}
            {attendance.warning && <SoftWarning>{attendance.warning}.</SoftWarning>}
          </>
        )}
      </Card>

      {moods && (
        <Card title="Humor da chegada">
          {moods.length === 0 ? (
            <Empty>Ainda não há chegadas registradas.</Empty>
          ) : (
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {moods.map((m) => (
                <li key={m.date} className="flex shrink-0 flex-col items-center gap-1 rounded-xl bg-surface px-3 py-2">
                  <span className="text-2xl" role="img" aria-label={m.label}>
                    {m.emoji}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {m.date.slice(8, 10)}/{m.date.slice(5, 7)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card title="Novidades da escola">
        {news.length === 0 ? (
          <Empty>Quando a escola liberar uma novidade sobre {panel.child.firstName}, ela aparece aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-3">
            {news.map((n) => (
              <li key={n.id} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  {formatPortalDay(n.date)} · {n.track}
                </p>
                <p className="mt-1 text-sm leading-relaxed">{n.text}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Resumos do mês">
        {summaries.length === 0 ? (
          <Empty>Os resumos aprovados pela coordenação aparecem aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {summaries.map((s) => (
              <li key={s.id}>
                <details
                  className="rounded-xl border border-border bg-surface"
                  onToggle={(e) => {
                    if (!e.currentTarget.open || s.readAt) return;
                    try {
                      familyOpenSummary(s.id);
                    } catch (err) {
                      toast.error(errorText(err));
                    }
                  }}
                >
                  <summary className="focus-calm grid min-h-12 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 text-sm font-semibold">
                    <span>{s.monthLabel}</span>
                    {s.readAt ? (
                      <span className="text-xs font-normal text-muted-foreground">Lido em {formatPortalDay(s.readAt)}</span>
                    ) : (
                      <span className="rounded-full bg-honey px-2 py-0.5 text-xs text-honey-foreground">Novo</span>
                    )}
                  </summary>
                  <p className="px-3 pb-3 text-sm leading-relaxed">{s.text}</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------- Notas e faltas ----------

export function GradesTable({ panel }: { panel: FamilyPanel }) {
  const view = panel.academic;
  if (view.kind === "infantil") return <Empty>{view.message}.</Empty>;
  if (view.subjects.length === 0) return <Empty>As notas aparecem aqui quando a escola fechar o bimestre.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[26rem] text-sm">
        <caption className="sr-only">Notas e faltas por bimestre</caption>
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-2 font-semibold">Disciplina</th>
            {view.stages.map((st) => (
              <th key={st} scope="col" className="px-2 py-2 text-center font-semibold">
                {st.replace(" bimestre", " bim.")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.subjects.map((sub) => (
            <tr key={sub.subject} className="border-b border-border last:border-0">
              <th scope="row" className="py-2 pr-2 text-left font-medium">{sub.subject}</th>
              {sub.cells.map((c) => (
                <td key={c.stage} className="px-2 py-2 text-center">
                  <span className="font-semibold">{c.grade !== undefined ? c.grade.toLocaleString("pt-BR", { minimumFractionDigits: 1 }) : (c.concept ?? "—")}</span>
                  {c.absences !== undefined && <span className="block text-[11px] text-muted-foreground">{c.absences} {c.absences === 1 ? "falta" : "faltas"}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GradesTab({ panel }: { panel: FamilyPanel }) {
  const view = panel.academic;
  const warning = familyAttendanceWarning(view);
  return (
    <div className="flex flex-col gap-4">
      <Card title={view.kind === "fundamental" ? `Notas e faltas de ${view.year}` : "Notas e faltas"}>
        <GradesTable panel={panel} />
        {view.kind === "fundamental" && view.attendance.rate !== null && (
          <p className="mt-3 text-sm text-muted-foreground">
            Frequência no ano: {Math.round(view.attendance.rate)}% ({view.attendance.absences} faltas em {view.attendance.classesGiven} aulas).
          </p>
        )}
        {warning && <SoftWarning>{warning}.</SoftWarning>}
      </Card>
      {view.kind === "fundamental" && <p className="px-1 text-xs text-muted-foreground">As notas vêm do sistema acadêmico da escola. Se algo parecer errado, fale com a secretaria.</p>}
    </div>
  );
}

// ---------- Documentos ----------

export function DocumentBody({ doc }: { doc: PortalDocument }) {
  if (doc.kind === "parecer") return <p className="text-sm leading-relaxed">{doc.text}</p>;
  const blocks: [string, string[]][] = [
    ["Pauta", doc.agenda],
    ["O que foi conversado", doc.points],
    ["Combinados", doc.agreements],
    ["Próximos passos", doc.nextSteps],
  ];
  return (
    <div className="flex flex-col gap-3 text-sm">
      {blocks.map(([title, items]) =>
        items.length ? (
          <div key={title}>
            <h3 className="font-semibold">{title}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
    </div>
  );
}

function DocumentsTab({ panel }: { panel: FamilyPanel }) {
  const [open, setOpen] = useState<PortalDocument | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <Card title="Documentos">
        {panel.documents.length === 0 ? (
          <Empty>As atas das reuniões de que você participou e os pareceres assinados aparecem aqui.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {panel.documents.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setOpen(d)}
                  className="focus-calm grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border bg-surface p-3 text-left"
                >
                  <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{d.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatPortalDay(d.date)} · {d.status}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {panel.inclusionPlan && <Card title="Plano de inclusão — metas e combinados"><FamilyPeiCard view={panel.inclusionPlan} /></Card>}

      <Button asChild className="min-h-12 w-full sm:w-auto sm:self-start">
        <Link to="/familia/dossie" search={{ filho: panel.child.studentId }}>
          <Download className="size-4" aria-hidden />
          Baixar dossiê (PDF)
        </Link>
      </Button>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{open?.title}</DialogTitle>
            <DialogDescription>{open ? `${formatPortalDay(open.date)} · ${open.status}` : ""}</DialogDescription>
          </DialogHeader>
          {open && <DocumentBody doc={open} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- Recados ----------

function NoteItem({ note }: { note: PortalNote }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3">
      <p className="text-xs text-muted-foreground">Enviado em {formatPortalMoment(note.sentAt)}</p>
      <p className="mt-1 text-sm font-semibold">{note.reasons.map((r) => DAILY_NOTE_REASON_LABEL[r]).join(" · ")}</p>
      {note.text && <p className="mt-1 text-sm leading-relaxed">{note.text}</p>}
      <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${note.seenAt ? "text-primary" : "text-muted-foreground"}`}>
        {note.seenAt && <CheckCircle2 className="size-4" aria-hidden />}
        {note.status}
      </p>
      {note.reply && (
        <p className="mt-2 rounded-lg bg-card p-2 text-sm">
          <span className="font-semibold">Professora: </span>
          {note.reply}
        </p>
      )}
    </div>
  );
}

function MessagesTab({ panel }: { panel: FamilyPanel }) {
  const studentId = panel.child.studentId;
  const [reasons, setReasons] = useState<DailyNoteReason[]>([]);
  const [text, setText] = useState("");
  const [story, setStory] = useState("");

  const sendNote = () => {
    try {
      familySendNote(studentId, { reasons, ...(text.trim() ? { text } : {}) });
      setReasons([]);
      setText("");
      toast.success("Recado enviado. A professora recebe no início da aula.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const sendStory = () => {
    try {
      familySendTestimonial(studentId, story);
      setStory("");
      toast.success("Mensagem enviada para a escola.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="Recado do dia">
        <p className="mb-3 text-sm text-muted-foreground">Conte como {panel.child.firstName} está hoje. A professora recebe no início da aula.</p>
        <div role="group" aria-label="Motivo do recado" className="flex flex-wrap gap-2">
          {DAILY_NOTE_REASONS.map((r) => {
            const on = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setReasons(on ? reasons.filter((x) => x !== r) : [...reasons, r])}
                className={`focus-calm min-h-11 rounded-full border px-3 text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"}`}
              >
                {DAILY_NOTE_REASON_LABEL[r]}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <Label htmlFor="recado-texto">Quer contar mais? (opcional)</Label>
          <Textarea id="recado-texto" rows={3} maxLength={NOTE_TEXT_MAX} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
          <p className="mt-1 text-right text-xs text-muted-foreground" aria-live="polite">
            {text.length}/{NOTE_TEXT_MAX}
          </p>
        </div>
        <Button className="mt-2 min-h-12 w-full sm:w-auto" disabled={reasons.length === 0} onClick={sendNote}>
          <Send className="size-4" aria-hidden />
          Enviar recado
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">Para urgências, ligue para a escola.</p>
      </Card>

      <Card title="Recados enviados">
        {panel.notes.length === 0 ? (
          <Empty>Os recados que você enviar aparecem aqui, com o aviso de quando a escola viu.</Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {panel.notes.map((n) => (
              <li key={n.id}>
                <NoteItem note={n} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Contar algo para a escola">
        <p className="mb-3 text-sm text-muted-foreground">Um elogio, uma sugestão, uma preocupação ou algo sobre {panel.child.firstName}. Com as suas palavras.</p>
        <Label htmlFor="depoimento-texto">Sua mensagem</Label>
        <Textarea id="depoimento-texto" rows={4} maxLength={TESTIMONIAL_MAX} value={story} onChange={(e) => setStory(e.target.value)} className="mt-1" />
        <Button className="mt-3 min-h-12 w-full sm:w-auto" variant="outline" disabled={story.trim().length < 5} onClick={sendStory}>
          <MessageCircleHeart className="size-4" aria-hidden />
          Enviar para a escola
        </Button>

        {panel.testimonials.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2">
            {panel.testimonials.map((t) => (
              <li key={t.id} className="rounded-xl border border-border bg-surface p-3">
                <p className="text-xs text-muted-foreground">Enviado em {formatPortalMoment(t.receivedAt)}</p>
                <p className="mt-1 text-sm leading-relaxed">{t.text}</p>
                <p className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${t.seenAt ? "text-primary" : "text-muted-foreground"}`}>
                  {t.seenAt && <CheckCircle2 className="size-4" aria-hidden />}
                  {t.seenAt ? `A escola viu em ${formatPortalMoment(t.seenAt)}` : "Recebido pela escola."}
                </p>
                {t.reply && (
                  <p className="mt-2 rounded-lg bg-card p-2 text-sm">
                    <span className="font-semibold">Escola: </span>
                    {t.reply.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

// ---------- Reuniões ----------

function MeetingCard({ meeting, compact = false }: { meeting: PortalMeeting; compact?: boolean }) {
  const answer = (accept: boolean) => {
    try {
      familyAnswerConsent(meeting.id, accept);
      toast.success(accept ? "Combinado: você aceita a gravação." : "Combinado: a reunião será sem gravação.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <div className={compact ? "" : "rounded-xl border border-border bg-surface p-3"}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <CalendarClock className="size-4 shrink-0 text-primary" aria-hidden />
        {meeting.subject}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {meeting.when} · {meeting.mode}
      </p>
      {meeting.canAnswer ? (
        <div className="mt-3">
          <p className="text-sm">A escola pediu para gravar a reunião. A gravação só acontece se todos aceitarem.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Button className="min-h-12" onClick={() => answer(true)}>
              Aceito gravar
            </Button>
            <Button className="min-h-12" variant="outline" onClick={() => answer(false)}>
              Prefiro sem gravação
            </Button>
          </div>
        </div>
      ) : (
        meeting.consent !== null && <p className="mt-2 text-xs font-semibold text-primary">{meeting.consent ? "Você aceitou a gravação." : "Você preferiu sem gravação."}</p>
      )}
    </div>
  );
}

function MeetingsTab({ panel }: { panel: FamilyPanel }) {
  return (
    <Card title="Próximas reuniões">
      {panel.meetings.length === 0 ? (
        <Empty>Nenhuma reunião marcada por enquanto. Quando a escola marcar, você vê aqui.</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {panel.meetings.map((m) => (
            <li key={m.id}>
              <MeetingCard meeting={m} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
