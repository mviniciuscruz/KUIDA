import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, AudioLines, CheckCircle2, ChevronDown, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { AudioRecorder, type RoundPayload } from "@/components/round/AudioRecorder";
import { TrackBadge } from "@/components/round/TrackBadge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ClassEmergencyCards, EmergencyCardView } from "@/components/inclusion/EmergencyCard";
import { canSendClassAudio, getEmergencyCard, getInclusionGoals, guardRecordText } from "@/data/store";
import { healthCrisisMention } from "@/data/inclusao";
import { DailyNoteEnvelope } from "@/components/notes/DailyNotes";
import { WatchCard } from "@/components/watch/DeOlhoHoje";
import { OfflineSwitch } from "@/components/pedagogy/Pedagogy";
import { ClassAgreementsBlock } from "@/components/suggestions/Suggestions";
import { ROUND_TITLE, type RoundDone } from "@/data/rounds";
import {
  getGuideQuestions,
  getQuestionsForStudent,
  getRoundStudents,
  submitRound,
  useAppState,
  visibleClasses,
} from "@/data/store";
import type { SchoolQuestion, Student } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/rodada")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Rodada de áudios — Kuida" },
      {
        name: "description",
        content:
          "A professora comenta cada aluno da turma por áudio, uma vez por ciclo, com perguntas que pedem fatos observados.",
      },
      { property: "og:title", content: "Rodada de áudios — Kuida" },
      {
        property: "og:description",
        content:
          "Um áudio curto por aluno a cada ciclo, com perguntas de inspiração escolhidas pela escola.",
      },
    ],
  }),
  component: RodadaPage,
});

const firstName = (name: string) => name.split(" ")[0] ?? name;

function doneWhen(d: RoundDone) {
  if (d.submission) {
    const at = new Date(d.submission.at);
    const time = at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const day = at.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return `${d.submission.kind === "audio" ? "Áudio" : "Texto"} enviado em ${day} às ${time}`;
  }
  if (d.recordDate) {
    const [, m, day] = d.recordDate.split("-");
    return `Registro em ${day}/${m}`;
  }
  return "";
}

function RodadaPage() {
  const state = useAppState();
  const isTeacher = state.role === "professora";
  const classes = state.role === "psicologa" ? [] : visibleClasses(state);

  const [klassId, setKlassId] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  /** perguntas mostradas ao abrir o aluno — não mudam depois do envio */
  const [openQuestions, setOpenQuestions] = useState<SchoolQuestion[]>([]);
  const [goalId, setGoalId] = useState("sem");
  const [crisis, setCrisis] = useState(false);
  const [sentId, setSentId] = useState<string | null>(null);
  /** enviados nesta sessão: ficam na lista até a animação de saída terminar */
  const [exiting, setExiting] = useState<string[]>([]);
  const [collapsing, setCollapsing] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const exitTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    },
    [],
  );

  const klass =
    classes.find((k) => k.id === klassId) ?? (classes.length === 1 ? classes[0] : undefined);
  const teacherId = isTeacher ? state.currentTeacherId : (klass?.teacherId ?? "");
  const teacherName = state.db.teachers.find((t) => t.id === teacherId)?.name;
  const round = klass ? getRoundStudents(klass.id, teacherId, state) : null;
  /** pergunta guia da semana, só das sugestões que a coordenação já decidiu */
  const guide = klass ? getGuideQuestions(klass.id, state) : {};

  if (state.role === "psicologa") {
    return (
      <div>
        <PageHeader title="Rodada de áudios" />
        <EmptyState
          title="A rodada é feita pelas professoras"
          description="Direção e Coordenação também podem abrir esta página para ver como funciona."
        />
      </div>
    );
  }

  const students = klass ? state.db.students.filter((s) => s.klassId === klass.id) : [];
  const byId = (id: string | null) => students.find((s) => s.id === id);
  const opened = byId(openId);

  const listed: Student[] = round
    ? [
        ...round.pending,
        ...round.done.filter((d) => exiting.includes(d.student.id)).map((d) => d.student),
      ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    : [];
  const doneCount = round ? round.done.length : 0;
  const hiddenDone = round ? round.done.filter((d) => !exiting.includes(d.student.id)) : [];

  /** próximo pendente em ordem alfabética depois do aluno aberto; volta ao começo da lista */
  const nextPending = (() => {
    if (!round || !round.pending.length) return undefined;
    const current = opened?.name ?? "";
    return (
      round.pending.find((s) => s.name.localeCompare(current, "pt-BR") > 0) ?? round.pending[0]
    );
  })();

  const openStudent = (s: Student) => {
    setGoalId("sem");
    setCrisis(false);
    setOpenQuestions(getQuestionsForStudent(s.id, state));
    setSentId(null);
    setOpenId(s.id);
  };

  const closeSheet = () => {
    setOpenId(null);
    setSentId(null);
    if (exiting.length) {
      setCollapsing(true);
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
      exitTimer.current = window.setTimeout(() => {
        setExiting([]);
        setCollapsing(false);
      }, 500);
    }
  };

  const send = (payload: RoundPayload) => {
    if (!opened || !klass) return;
    const blocked = payload.kind === "texto" ? guardRecordText(payload.text) : null;
    if (blocked) { toast.error(blocked); return; }
    const sub = submitRound({ studentId: opened.id, klassId: klass.id, ...payload, ...(goalId !== "sem" ? { inclusionGoalId: goalId } : {}) });
    setCrisis(payload.kind === "texto" && !!healthCrisisMention(payload.text));
    if (!sub) {
      toast.error("Só a professora da turma envia áudios da rodada.");
      return;
    }
    const what = payload.kind === "audio" ? "Áudio" : "Relato";
    toast.success(`${what} sobre ${firstName(opened.name)} enviado. A coordenação vai revisar.`);
    setExiting((e) => [...e, opened.id]);
    setSentId(opened.id);
  };

  const nextDate = round?.nextStart.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Rodada de áudios"
        description="Um áudio curto sobre cada aluno, uma vez por ciclo. As perguntas são só inspiração."
        action={canSendClassAudio(state) ? (
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/audio-turma"><AudioLines className="size-4" aria-hidden />Áudio da turma</Link>
          </Button>
        ) : undefined}
      />

      {isTeacher && <OfflineSwitch />}

      {!isTeacher && (
        <p className="mb-4 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
          {klass && teacherName
            ? `Você está vendo a rodada como ${teacherName} vê no celular. `
            : "Você está vendo a rodada como a professora vê no celular. "}
          Só a professora da turma envia áudios.
        </p>
      )}

      {classes.length === 0 ? (
        <EmptyState
          title="Nenhuma turma por aqui"
          description="Você ainda não tem turmas para comentar."
        />
      ) : (
        <>
          {klass && <WatchCard klassId={klass.id} />}

          <div className="mb-5">
            <label htmlFor="rodada-turma" className="mb-1 block text-sm font-medium">
              Turma
            </label>
            <Select value={klass?.id ?? ""} onValueChange={setKlassId}>
              <SelectTrigger id="rodada-turma" className="min-h-12 w-full bg-card text-base">
                <SelectValue placeholder="Escolha a turma" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((k) => (
                  <SelectItem key={k.id} value={k.id} className="min-h-11">
                    {k.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {klass && <ClassEmergencyCards klassId={klass.id} />}
          {!round || !klass ? (
            <EmptyState
              title="Escolha a turma"
              description="A lista mostra quem ainda falta comentar neste ciclo."
            />
          ) : (
            <>
              <section
                className="card-calm mb-5 bg-gradient-calm p-5"
                aria-labelledby="rodada-ciclo"
              >
                <h2 id="rodada-ciclo" className="text-xl font-semibold text-primary">
                  {ROUND_TITLE[round.cycle]}
                </h2>
                <p className="mt-1 text-sm" aria-live="polite">
                  <strong className="font-semibold">
                    {doneCount} de {round.total}
                  </strong>{" "}
                  alunos comentados
                </p>
                <Progress
                  className="mt-3 h-3"
                  value={round.total ? (doneCount / round.total) * 100 : 0}
                  aria-label={`${doneCount} de ${round.total} alunos comentados`}
                />
              </section>

              <ClassAgreementsBlock klassId={klass.id} />

              {listed.length > 0 && (
                <div className="mb-3">
                  <h2 className="text-lg font-semibold">
                    {round.cycle === "semanal" ? "Ainda não comentados esta semana" : "Ainda não comentados nesta rodada"}
                  </h2>
                  <p className="text-sm text-muted-foreground">Que tal olhar para eles hoje?</p>
                </div>
              )}

              {listed.length === 0 ? (
                <div className="card-calm flex flex-col items-center gap-3 bg-gradient-peach px-6 py-12 text-center">
                  <PartyPopper className="size-10 text-primary" aria-hidden />
                  <h3 className="text-xl font-semibold text-primary">
                    Todos os alunos foram comentados nesta rodada 🎉
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    A próxima rodada começa em {nextDate}.
                  </p>
                </div>
              ) : (
                <ul className="space-y-0" aria-label="Alunos que faltam comentar">
                  {listed.map((s) => {
                    const leaving = exiting.includes(s.id);
                    return (
                      <li
                        key={s.id}
                        className={cn(
                          "grid transition-[grid-template-rows,opacity,transform] duration-500 ease-out motion-reduce:transition-none",
                          leaving && collapsing
                            ? "grid-rows-[0fr] translate-x-6 opacity-0"
                            : "grid-rows-[1fr] opacity-100",
                        )}
                        aria-hidden={leaving || undefined}
                      >
                        <div className="overflow-hidden">
                          <div className="card-calm mb-3 flex items-center gap-1 pr-2">
                          <button
                            type="button"
                            disabled={leaving}
                            onClick={() => openStudent(s)}
                            className="focus-calm flex min-h-[72px] min-w-0 flex-1 items-center gap-4 rounded-[inherit] p-4 text-left transition-colors hover:bg-secondary/60 active:bg-secondary"
                          >
                            <span
                              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-mint font-display text-xl font-semibold text-mint-foreground"
                              aria-hidden
                            >
                              {s.name.charAt(0)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-base font-semibold">{s.name}</span>
                              {s.nickname && (
                                <span className="block text-sm text-muted-foreground">
                                  {s.nickname}
                                </span>
                              )}
                              {guide[s.id] && (
                                <span className="mt-0.5 block text-sm text-muted-foreground">
                                  <span className="font-medium text-primary">Pergunta guia:</span> {guide[s.id]}
                                </span>
                              )}
                            </span>
                            {leaving ? (
                              <CheckCircle2 className="size-6 shrink-0 text-primary" aria-hidden />
                            ) : (
                              <ArrowRight
                                className="size-5 shrink-0 text-muted-foreground"
                                aria-hidden
                              />
                            )}
                          </button>
                          {!leaving && <DailyNoteEnvelope studentId={s.id} />}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {hiddenDone.length > 0 && (
                <div className="mt-4">
                  <button
                    type="button"
                    aria-expanded={showDone}
                    aria-controls="rodada-comentados"
                    onClick={() => setShowDone((v) => !v)}
                    className="focus-calm inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm text-muted-foreground underline underline-offset-4"
                  >
                    Ver já comentados ({hiddenDone.length})
                    <ChevronDown
                      className={cn("size-4 transition-transform", showDone && "rotate-180")}
                      aria-hidden
                    />
                  </button>
                  {showDone && (
                    <ul
                      id="rodada-comentados"
                      className="mt-2 divide-y divide-border rounded-lg bg-muted/60 px-4"
                    >
                      {hiddenDone.map((d) => (
                        <li
                          key={d.student.id}
                          className="flex flex-wrap justify-between gap-x-3 py-3 text-sm text-muted-foreground"
                        >
                          <span>{d.student.name}</span>
                          <span>{doneWhen(d)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}

      <p className="mt-8 text-center text-xs text-muted-foreground">
        Fale do que você viu a criança fazer ou dizer. Evite comparar com colegas e rótulos.
      </p>

      <Sheet open={!!opened} onOpenChange={(o) => !o && closeSheet()}>
        <SheetContent side="bottom" className="h-[94dvh] overflow-y-auto rounded-t-2xl">
          {opened && (
            <div className="mx-auto flex max-w-xl flex-col gap-5 pb-6">
              <SheetHeader className="text-left">
                <SheetTitle className="font-display text-3xl font-semibold text-primary">
                  {opened.name}
                </SheetTitle>
                <SheetDescription>
                  {opened.nickname ? `${opened.nickname} · ` : ""}
                  {klass?.name}
                </SheetDescription>
              </SheetHeader>

              {sentId === opened.id ? (
                <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
                  <CheckCircle2 className="size-14 text-primary" aria-hidden />
                  <p className="text-lg font-semibold">Enviado. A coordenação vai revisar.</p>
                  {crisis && <div className="w-full text-left"><p role="status" className="mb-2 text-sm">O Guardião abriu um alerta de saúde para a coordenação.</p>{(() => { const card = getEmergencyCard(opened.id, state); return card ? <EmergencyCardView card={card} /> : <p>Sem cartão cadastrado. Em urgência, ligue 192 e avise a família.</p>; })()}</div>}
                  {nextPending ? (
                    <Button
                      size="lg"
                      className="min-h-14 w-full text-base"
                      onClick={() => openStudent(nextPending)}
                    >
                      Próximo: {nextPending.name}
                      <ArrowRight className="size-5" aria-hidden />
                    </Button>
                  ) : (
                    <p className="text-base text-primary">
                      Todos os alunos foram comentados nesta rodada 🎉
                    </p>
                  )}
                  <Button variant="ghost" className="min-h-11 w-full" onClick={closeSheet}>
                    Voltar para a lista
                  </Button>
                </div>
              ) : (
                <>
                  {guide[opened.id] && (
                    <section aria-labelledby="pergunta-guia" className="rounded-xl bg-gradient-peach p-4">
                      <h3 id="pergunta-guia" className="text-sm font-semibold">Pergunta guia da semana</h3>
                      <p className="mt-1 text-base">{guide[opened.id]}</p>
                    </section>
                  )}
                  {openQuestions.length > 0 && (
                    <section aria-labelledby="perguntas-da-vez">
                      <h3 id="perguntas-da-vez" className="text-sm font-semibold">
                        Perguntas da vez{" "}
                        <span className="font-normal text-muted-foreground">
                          · só inspiração, não precisa responder todas
                        </span>
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {openQuestions.map((q) => (
                          <li key={q.id} className="rounded-xl bg-gradient-calm p-4">
                            <TrackBadge track={q.track} />
                            <p className="mt-1 text-base">{q.text}</p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  {getInclusionGoals(opened.id, state).length > 0 && <div><label className="mb-1 block text-sm font-semibold" htmlFor="rodada-meta">Plano de inclusão · meta deste relato</label><Select value={goalId} onValueChange={setGoalId}><SelectTrigger id="rodada-meta" className="min-h-11 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="sem">Sem meta específica</SelectItem>{getInclusionGoals(opened.id, state).map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent></Select></div>}
                  <AudioRecorder
                    key={opened.id}
                    studentName={firstName(opened.name)}
                    {...(isTeacher
                      ? {}
                      : {
                          sendDisabledReason:
                            "Só a professora da turma envia. Você pode gravar e ouvir para ver como funciona.",
                        })}
                    onSend={send}
                  />
                </>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
