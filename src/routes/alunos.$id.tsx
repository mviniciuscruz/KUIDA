import { StudentRegistration } from "@/components/registry/Registry";
import { PreviousTrajectory } from "@/components/trajectory/Trajectory";
import { canSeeRegistry } from "@/data/store";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  FileSignature,
  HeartHandshake,
  Mail,
  MailOpen,
  MessageSquare,
  Mic,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { NewReportDialog } from "@/components/NewReportDialog";
import { EmptyState } from "@/components/EmptyState";
import { SituationBadge } from "@/components/SituationBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  canSeeAcademic,
  canSeeSupport,
  getNewTestimonialsCount,
  getUnseenNotesByStudent,
  sharedRecommendations,
  currentUserName,
  recordsOf,
  sanitizeForFamily,
  saveParecer,
  signParecer,
  useAppState,
} from "@/data/store";
import { StudentGrades } from "@/components/academic/StudentGrades";
import { StudentSuggestionsSection } from "@/components/suggestions/Suggestions";
import { DiarySettingCard } from "@/components/diary/Diary";
import { StudentPsySection } from "@/components/psy/Psy";
import { canConfigureDiary, canSeePsyFollowUp, canSeeStudentPedagogy } from "@/data/store";
import { StudentPedagogyTab } from "@/components/pedagogy/Pedagogy";
import { InclusionSection } from "@/components/inclusion/InclusionSection";
import { InclusionBadges } from "@/components/inclusion/InclusionBadges";
import { canSeeInclusion, canSeeWeeklySuggestions, getInclusionBadges } from "@/data/store";
import { FamilyCircleSection } from "@/components/family/FamilyCircleSection";
import { RestrictedNoticeCard } from "@/components/classaudio/RecordCare";
import { FamilyPortalAdmin } from "@/components/family/FamilyPortalAdmin";
import { canReleaseToFamily, isVisibleToFamily } from "@/data/portal";
import { FamilyHomeSection } from "@/components/family/FamilyHomeSection";
import { TestimonialsSection } from "@/components/family/TestimonialsSection";
import { StudentDailyNotes } from "@/components/notes/DailyNotes";
import { studentEvolution } from "@/data/evolucao";
import { MONTHS, MONTH_LABEL, ROLE_LABEL, trackLabel } from "@/data/types";

export const Route = createFileRoute("/alunos/$id")({
  staticData: { sitemap: false },
  // aba aberta ao chegar por um atalho, por exemplo ?aba=depoimentos
  validateSearch: (search: Record<string, unknown>): { aba?: string } =>
    typeof search["aba"] === "string" ? { aba: search["aba"] } : {},
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Página do aluno — Kuida" },
      {
        name: "description",
        content:
          "Linha do tempo mensal nas cinco trilhas, plano de apoio, parecer descritivo e comunicação com a família.",
      },
      { property: "og:title", content: "Página do aluno — Kuida" },
      {
        property: "og:description",
        content: "Trilhas mensais, fatos datados, documentos e histórico com a família.",
      },
    ],
  }),
  component: StudentPage,
});

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function StudentPage() {
  const { id } = Route.useParams();
  const { aba } = Route.useSearch();
  const state = useAppState();
  const student = state.db.students.find((s) => s.id === id);

  if (!student) {
    return (
      <EmptyState
        title="Aluno não encontrado"
        description="Este aluno não existe nos dados de demonstração ou não está visível para o seu perfil."
        action={
          <Link to="/alunos" className="focus-calm text-sm font-semibold text-primary">
            Voltar para a lista de alunos
          </Link>
        }
      />
    );
  }

  const klass = state.db.classes.find((k) => k.id === student.klassId)!;
  const teacher = state.db.teachers.find((t) => t.id === klass.teacherId);
  const showSupport = canSeeSupport(state, student);
  const recs = sharedRecommendations(state, student.id);
  const hasInclusionPlan = getInclusionBadges(student.id, state).plan;
  const showInclusion = canSeeInclusion(student.id, state);
  const showApoio = (showSupport && !hasInclusionPlan) || recs.length > 0;
  const records = recordsOf(state, student.id);
  const showTestimonials = state.role !== "psicologa";
  const newTestimonials = showTestimonials ? getNewTestimonialsCount(state, student.id) : 0;
  const showGrades = canSeeAcademic(state);
  const showPortal = canReleaseToFamily(state);
  const showDiary = canConfigureDiary(state);
  const showPsy = canSeePsyFollowUp(state);
  const showPedagogy = canSeeStudentPedagogy(student.id, state);
  const tabs = ["linha", ...(canSeeRegistry(state) ? ["cadastro"] : []), ...(showPedagogy ? ["pedagogico"] : []), ...(showDiary ? ["diario"] : []), ...(showPsy ? ["psicologa"] : []), ...(canSeeWeeklySuggestions(state) ? ["sugestoes"] : []), ...(showInclusion ? ["inclusao"] : []), ...(showGrades ? ["notas"] : []), ...(showApoio ? ["apoio"] : []), "documentos", "familia", "casa", ...(showTestimonials ? ["depoimentos", "recados"] : []), ...(showPortal ? ["portal"] : [])];
  const unseenNotes = showTestimonials ? (getUnseenNotesByStudent(state).get(student.id)?.length ?? 0) : 0;
  const initialTab = aba && tabs.includes(aba) ? aba : "linha";

  return (
    <div>
      <Link
        to="/alunos"
        className="focus-calm mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Alunos
      </Link>

      <PageHeader
        title={student.name}
        description={`${klass.name} · ${klass.ageRange} · Professora ${teacher?.name} · Responsável: ${student.guardianName}`}
        action={<div className="flex flex-wrap items-center gap-2"><NewReportDialog student={student} startWith="audio" trigger={<Button size="lg" className="min-h-12 text-base shadow-raised"><Mic className="size-5" aria-hidden />Gravar relato</Button>} /><InclusionBadges studentId={student.id} />{
          showSupport && !hasInclusionPlan ? (
            <Badge className="gap-1.5 bg-secondary text-secondary-foreground">
              <HeartHandshake className="size-3.5" aria-hidden />
              {state.db.school.planName} ativo
            </Badge>
          ) : null
        }</div>}
      />

      <RestrictedNoticeCard studentId={student.id} />

      <FamilyCircleSection studentId={student.id} />

      <Tabs key={`${student.id}-${initialTab}`} defaultValue={initialTab}>
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          <TabsTrigger value="linha">Linha do tempo</TabsTrigger>
          {canSeeRegistry(state) && <TabsTrigger value="cadastro">Cadastro</TabsTrigger>}
          {canSeeWeeklySuggestions(state) && <TabsTrigger value="sugestoes">Sugestões e combinados</TabsTrigger>}
          {showPedagogy && <TabsTrigger value="pedagogico">Parecer e portfólio</TabsTrigger>}
          {showInclusion && <TabsTrigger value="inclusao">Inclusão e cuidados</TabsTrigger>}
          {showDiary && <TabsTrigger value="diario">Diário do dia</TabsTrigger>}
          {showPsy && <TabsTrigger value="psicologa">Psicóloga</TabsTrigger>}
          {showApoio && <TabsTrigger value="apoio">Apoio</TabsTrigger>}
          {showGrades && <TabsTrigger value="notas">Notas e faltas</TabsTrigger>}
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="familia">Família</TabsTrigger>
          <TabsTrigger value="casa">Em casa</TabsTrigger>
          {showTestimonials && (
            <TabsTrigger value="depoimentos" className="gap-1.5">
              Depoimentos da família
              {newTestimonials > 0 && (
                <span className="rounded-full bg-honey px-1.5 text-[11px] font-semibold text-honey-foreground">
                  {newTestimonials}
                  <span className="sr-only"> {newTestimonials === 1 ? "novo" : "novos"}</span>
                </span>
              )}
            </TabsTrigger>
          )}
          {showTestimonials && (
            <TabsTrigger value="recados" className="gap-1.5">
              Recados da família
              {unseenNotes > 0 && (
                <span className="rounded-full bg-honey px-1.5 text-[11px] font-semibold text-honey-foreground">
                  {unseenNotes}
                  <span className="sr-only"> de hoje sem ciente</span>
                </span>
              )}
            </TabsTrigger>
          )}
          {showPortal && <TabsTrigger value="portal">Portal da família</TabsTrigger>}
        </TabsList>

        {canSeeRegistry(state) && <TabsContent value="cadastro"><StudentRegistration studentId={student.id} /></TabsContent>}
        <TabsContent value="linha">
          <Timeline studentId={student.id} />
          <PreviousTrajectory studentId={student.id} />
        </TabsContent>

        {canSeeWeeklySuggestions(state) && <TabsContent value="sugestoes"><StudentSuggestionsSection studentId={student.id} /></TabsContent>}
        {showPedagogy && <TabsContent value="pedagogico"><StudentPedagogyTab studentId={student.id} /></TabsContent>}
        {showDiary && <TabsContent value="diario"><DiarySettingCard studentId={student.id} /></TabsContent>}
        {showPsy && <TabsContent value="psicologa"><StudentPsySection studentId={student.id} /></TabsContent>}
        {showInclusion && <TabsContent value="inclusao"><InclusionSection studentId={student.id} /></TabsContent>}
        {showApoio && (
          <TabsContent value="apoio">
            {recs.length > 0 && (
              <section className="mb-4 rounded-xl border border-border bg-card p-5">
                <h2 className="text-lg font-semibold">Recomendações da psicóloga escolar</h2>
                <p className="mb-3 text-xs text-muted-foreground">Compartilhadas por {recs[0]!.by}. Sem pontuações e sem diagnóstico.</p>
                {recs.map((r) => <p key={r.id} className="mb-2 text-sm leading-relaxed">{r.text}</p>)}
              </section>
            )}
            {showSupport && !hasInclusionPlan && <SupportTab studentId={student.id} />}
          </TabsContent>
        )}

        {showGrades && (
          <TabsContent value="notas">
            <StudentGrades studentId={student.id} />
          </TabsContent>
        )}

        <TabsContent value="documentos">
          <DocsTab studentId={student.id} />
        </TabsContent>

        <TabsContent value="familia">
          <FamilyTab studentId={student.id} />
        </TabsContent>

        <TabsContent value="casa">
          <FamilyHomeSection studentId={student.id} />
        </TabsContent>

        {showPortal && (
          <TabsContent value="portal">
            <FamilyPortalAdmin studentId={student.id} />
          </TabsContent>
        )}

        {showTestimonials && (
          <TabsContent value="recados">
            <StudentDailyNotes studentId={student.id} />
          </TabsContent>
        )}

        {showTestimonials && (
          <TabsContent value="depoimentos">
            <TestimonialsSection studentId={student.id} />
          </TabsContent>
        )}
      </Tabs>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Todos os fatos registrados</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          {records.length} registros de julho a outubro de 2026. Somente fatos observados pela
          professora.
        </p>
        <ul className="card-calm divide-y divide-border">
          {records.slice(0, 20).map((r) => (
            <li key={r.id} className="flex flex-wrap items-start gap-3 p-4 text-sm">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CalendarDays className="size-3.5" aria-hidden />
                {formatDate(r.date)}
              </span>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                {trackLabel(r.track)}
                {r.discipline ? ` · ${r.discipline}` : ""}
              </span>
              {r.audio && (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  <Mic className="size-3" aria-hidden />
                  Áudio {Math.floor(r.audio.durationSec / 60)}:{String(r.audio.durationSec % 60).padStart(2, "0")}
                </span>
              )}
              <span className="min-w-[200px] flex-1">
                {r.text}
                {r.authorName && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Por {r.authorName}{r.authorRole ? ` · ${ROLE_LABEL[r.authorRole]}` : ""}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Timeline({ studentId }: { studentId: string }) {
  const state = useAppState();
  const records = recordsOf(state, studentId);

  return (
    <div className="space-y-5">
      {studentEvolution(state.db, studentId, [...MONTHS].reverse()).map(({ month, tracks }) => {
        if (!tracks.length) {
          return (
            <section key={month} className="card-calm p-5">
              <h2 className="text-lg font-semibold">{MONTH_LABEL[month]} de 2026</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Nenhum registro neste mês. Um alerta de ausência de registros pode ter sido aberto
                para a coordenação.
              </p>
            </section>
          );
        }
        return (
          <section key={month} className="card-calm p-5">
            <h2 className="text-lg font-semibold">{MONTH_LABEL[month]} de 2026</h2>
            <div className="mt-4 space-y-4">
              {tracks.map(({ track, items, ...t }) => {
                const facts = records.filter(
                  (r) => r.track === track && r.date.startsWith(month),
                );
                return (
                  <div key={track} className="rounded-xl border border-border bg-surface p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-semibold">{t.label}</h3>
                      <span className="text-xs text-muted-foreground">{t.description}</span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {items.map((i) => (
                        <div key={i.id} className="flex flex-wrap items-start gap-3">
                          {i.discipline && (
                            <span className="w-40 shrink-0 text-sm font-medium">{i.discipline}</span>
                          )}
                          <SituationBadge size="sm" situation={i.situation} />
                          <p className="min-w-[200px] flex-1 text-sm text-muted-foreground">
                            {i.summary}
                          </p>
                        </div>
                      ))}
                    </div>

                    {facts.length > 0 && (
                      <details className="mt-3 text-sm">
                        <summary className="focus-calm cursor-pointer font-medium text-primary">
                          Ver os {facts.length} fatos datados que sustentam este resumo
                        </summary>
                        <ul className="mt-2 space-y-1.5 border-l-2 border-border pl-3">
                          {facts.map((f) => (
                            <li key={f.id} className="text-muted-foreground">
                              <span className="font-medium text-foreground">
                                {formatDate(f.date)}
                              </span>{" "}
                              — {sanitizeForFamily(state, f.text, studentId)}
                              {isVisibleToFamily(state.db, f) && (
                                <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                                  Visível para a família
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SupportTab({ studentId }: { studentId: string }) {
  const state = useAppState();
  const plan = state.db.supportPlans.find((p) => p.studentId === studentId);
  if (!plan) {
    return (
      <EmptyState
        title="Sem plano individual registrado"
        description="A coordenação pode criar o plano individual desta criança nas configurações da escola."
        icon={<HeartHandshake className="size-6" aria-hidden />}
      />
    );
  }
  return (
    <div className="space-y-4">
      <div className="card-calm flex items-start gap-3 bg-surface p-4 text-sm">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-muted-foreground">
          Estes dados de apoio aparecem apenas para quem atende a criança. O documento é chamado{" "}
          <strong className="text-foreground">{state.db.school.planName}</strong> nesta escola.
        </p>
      </div>

      {plan.goals.map((g) => (
        <section key={g.id} className="card-calm p-5">
          <h2 className="text-base font-semibold">{g.title}</h2>

          <h3 className="mt-4 text-sm font-semibold">Estratégias que funcionaram</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {g.strategies.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>

          <h3 className="mt-4 text-sm font-semibold">Evolução da meta</h3>
          <ul className="mt-2 space-y-2">
            {g.progress.map((p) => (
              <li key={p.month} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="w-24 font-medium">{MONTH_LABEL[p.month]}</span>
                <SituationBadge size="sm" situation={p.situation} />
                <span className="min-w-[180px] flex-1 text-muted-foreground">{p.note}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DocsTab({ studentId }: { studentId: string }) {
  const state = useAppState();
  const parecer = state.db.pareceres.find((p) => p.studentId === studentId);
  const occurrences = state.db.occurrences.filter((o) => o.studentId === studentId);
  const [text, setText] = useState(parecer?.text ?? "");
  const user = currentUserName(state);

  return (
    <div className="space-y-5">
      <section className="card-calm p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Parecer descritivo em texto livre (rascunho)</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Montado a partir dos registros do período {parecer?.period}. Revise antes de assinar.
            </p>
          </div>
          {parecer?.signedBy ? (
            <Badge className="gap-1.5 bg-advanced-soft text-advanced-foreground">
              <FileSignature className="size-3.5" aria-hidden />
              Assinado por {parecer.signedBy}
            </Badge>
          ) : (
            <Badge className="bg-attention-soft text-attention-foreground">Aguardando assinatura</Badge>
          )}
        </div>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          className="mt-4 bg-surface"
          aria-label="Texto do parecer descritivo"
        />

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              saveParecer(studentId, text);
              toast.success("Rascunho salvo");
            }}
          >
            Salvar rascunho
          </Button>
          <Button
            onClick={() => {
              saveParecer(studentId, text);
              signParecer(studentId, user);
              toast.success(`Parecer assinado por ${user}`);
            }}
          >
            <FileSignature className="size-4" aria-hidden />
            Assinar
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              if (typeof window !== "undefined") window.print();
            }}
          >
            <Printer className="size-4" aria-hidden />
            Exportar em PDF
          </Button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Ocorrências</h2>
        {occurrences.length === 0 ? (
          <EmptyState
            title="Nenhuma ocorrência registrada"
            description="Ocorrências são registradas pela professora ou pela coordenação quando algo precisa de formalização."
          />
        ) : (
          <ul className="card-calm divide-y divide-border">
            {occurrences.map((o) => (
              <li key={o.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{o.title}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(o.date)}</span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {sanitizeForFamily(state, o.description, studentId)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">Registrado por {o.registeredBy}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FamilyTab({ studentId }: { studentId: string }) {
  const state = useAppState();
  const summaries = state.db.summaries
    .filter((s) => s.studentId === studentId)
    .sort((a, b) => b.month.localeCompare(a.month));

  if (!summaries.length) {
    return (
      <EmptyState
        title="Nada enviado à família ainda"
        description="Os resumos aparecem aqui depois de aprovados pela coordenação."
        icon={<Mail className="size-6" aria-hidden />}
      />
    );
  }

  return (
    <ul className="space-y-4">
      {summaries.map((s) => (
        <li key={s.id} className="card-calm p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Resumo de {MONTH_LABEL[s.month]}</h2>
            {s.status === "aguardando" ? (
              <Badge className="bg-attention-soft text-attention-foreground">
                Aguardando aprovação da coordenação
              </Badge>
            ) : s.readAt ? (
              <Badge className="gap-1.5 bg-advanced-soft text-advanced-foreground">
                <MailOpen className="size-3.5" aria-hidden />
                Lido em {formatDate(s.readAt)}
              </Badge>
            ) : (
              <Badge className="gap-1.5 bg-steady-soft text-steady-foreground">
                <Mail className="size-3.5" aria-hidden />
                Enviado, ainda não aberto
              </Badge>
            )}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {sanitizeForFamily(state, s.text, studentId)}
          </p>
          {s.familyReply && (
            <div className="mt-3 rounded-xl border border-border bg-surface p-3 text-sm">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <MessageSquare className="size-3.5" aria-hidden />
                Resposta do formulário da família
              </p>
              <p className="mt-1">{s.familyReply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
