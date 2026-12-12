import { Link } from "@tanstack/react-router";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/EmptyState";
import { ScheduleMeetingDialog } from "@/components/meeting/ScheduleMeetingDialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMinutes } from "@/data/diario";
import { CLASS_BADGE_LABEL, PANEL_MSG, type ClassCard } from "@/data/paineis";
import { getClassPanel, getFamiliesPanel, getPanelStudents, getStudentYearPanel, getTeacherPanel, useAppState } from "@/data/store";
import { cn } from "@/lib/utils";

interface Filter {
  period?: string | undefined;
  klassId?: string | undefined;
}

const show = (v: number | null, unit = "%") => (v === null ? "sem dados" : `${v}${unit}`);
const day = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "sem registro");

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string | undefined }) {
  return (
    <div className="rounded-xl bg-surface p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold leading-tight">{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

const before = (v: number | null, label: string) => (v === null ? "sem dados antes" : `antes: ${v}% (${label})`);

function MonthlyChart({ data, lines }: { data: Record<string, string | number | null>[]; lines: { key: string; name: string; color: string; unit?: string }[] }) {
  if (data.length === 0) return <p className="text-sm text-muted-foreground">Ainda sem dados mês a mês.</p>;
  return (
    <div className="h-48 w-full" role="img" aria-label={`Gráfico mês a mês: ${lines.map((l) => l.name).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="label" stroke="var(--color-muted-foreground)" fontSize={12} />
          <YAxis stroke="var(--color-muted-foreground)" fontSize={12} allowDecimals={false} />
          <Tooltip contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12, fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {lines.map((l) => (
            <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2} dot={{ r: 3 }} connectNulls isAnimationActive={false} unit={l.unit ?? ""} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- a) Turmas ----------

function ClassBadgeBlock({ badge }: { badge: ClassCard["badge"] }) {
  if (!badge) return null;
  return (
    <div className={cn("rounded-xl p-3 text-sm", badge.badge === "avancou" ? "bg-advanced-soft text-advanced-foreground" : "bg-attention-soft text-attention-foreground")}>
      <p className="font-semibold">{CLASS_BADGE_LABEL[badge.badge]}</p>
      <ul className="mt-1 space-y-0.5">
        {badge.reasons.map((r) => <li key={r}>{r}</li>)}
      </ul>
    </div>
  );
}

export function ClassesPanel({ period, klassId }: Filter) {
  const state = useAppState();
  const { cards, period: p } = getClassPanel({ period, klassId }, state);
  if (cards.length === 0) return <EmptyState title="Nenhuma turma" description="Não há turmas para este filtro." />;
  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">Turmas {PANEL_MSG.order}. Os selos mostram o que mudou em relação a {p.previous.label}.</p>
      <div className="grid gap-4 xl:grid-cols-2">
        {cards.map((c) => (
          <article key={c.klassId} className="card-calm flex flex-col gap-4 p-5" aria-label={c.name}>
            <h3 className="text-lg font-semibold">{c.name}</h3>
            <ClassBadgeBlock badge={c.badge} />
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Alunos" value={c.students} />
              <Stat label="Registros" value={c.records} />
              <Stat label="Cobertura" value={show(c.coverage)} hint="alunos com registro" />
              <Stat label="Frequência" value={show(c.frequency)} hint={before(c.frequencyBefore, p.previous.label)} />
              <Stat label="Chegaram bem" value={show(c.well)} hint={before(c.wellBefore, p.previous.label)} />
              <Stat label="Chegou triste" value={c.sadArrivals === 1 ? "1 vez" : `${c.sadArrivals} vezes`} />
              {c.averageGrade !== null && <Stat label="Nota média" value={c.averageGrade.toLocaleString("pt-BR")} hint="no ano" />}
              <Stat label="Sugestões novas" value={c.newSuggestions} />
              <Stat label="Combinados feitos" value={`${c.agreementsDone} de ${c.agreementsTotal}`} />
            </dl>
            <div>
              <h4 className="mb-1 text-sm font-semibold">Mês a mês</h4>
              <MonthlyChart
                data={c.monthly}
                lines={[
                  { key: "frequency", name: "Frequência", color: "var(--color-chart-1)", unit: "%" },
                  { key: "well", name: "Chegaram bem", color: "var(--color-chart-2)", unit: "%" },
                ]}
              />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ---------- b) Professoras ----------

export function TeachersPanel({ period, klassId }: Filter) {
  const state = useAppState();
  const { rows, note } = getTeacherPanel({ period, klassId }, state);
  return (
    <div>
      <p className="mb-3 rounded-xl bg-surface p-3 text-sm font-medium" role="note">{note}</p>
      <p className="mb-3 text-sm text-muted-foreground">Professoras {PANEL_MSG.order}.</p>
      {rows.length === 0 ? (
        <EmptyState title="Nenhuma professora" description="Não há professoras para este filtro." />
      ) : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {rows.map((t) => (
            <li key={t.teacherId} className="card-calm flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold">{t.name}</h3>
                {t.badge && (
                  <Badge className={t.badge.kind === "engajada" ? "bg-advanced-soft text-advanced-foreground" : "bg-honey text-honey-foreground"}>{t.badge.label}</Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">{t.classes.join(" · ")}</p>
              {t.badge && <p className="text-sm">{t.badge.reason}</p>}
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Registros" value={t.records} />
                <Stat label="Dias com registro" value={`${t.daysWithRecord} de ${t.schoolDays}`} hint="dias letivos" />
                <Stat label="Alunos comentados" value={show(t.coverage)} />
                <Stat label="Chamadas feitas" value={t.rollCalls} />
                <Stat label="Combinados feitos" value={t.agreementsDone} />
                <Stat label="Áudio" value={`${t.audioMinutes} min`} />
                <Stat label="Itens do diário" value={t.diaryItems} />
                <Stat label="Último registro" value={day(t.lastRecord)} />
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- c) Famílias ----------

export function FamiliesPanel({ period, klassId }: Filter) {
  const state = useAppState();
  const { rows } = getFamiliesPanel({ period, klassId }, state);
  const near = rows.filter((r) => r.toApproach.length > 0);
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-sm text-muted-foreground">Turmas {PANEL_MSG.order}.</p>
        <ul className="grid gap-4 xl:grid-cols-2">
          {rows.map((r) => (
            <li key={r.klassId} className="card-calm flex flex-col gap-3 p-5">
              <h3 className="text-lg font-semibold">{r.name}</h3>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat label="Famílias com acesso" value={`${r.withAccess} de ${r.families}`} />
                <Stat label="Acessaram no período" value={r.accessed} />
                <Stat label="Recados enviados" value={r.notes} />
                <Stat label="Depoimentos" value={r.testimonials} />
                <Stat label="Resumos enviados" value={r.summariesSent} hint={`${r.summariesRead} lidos`} />
                <Stat label="Respostas" value={r.replies} hint="ficha e resumos" />
                <Stat label="Reuniões" value={r.meetings} />
                <Stat label="Convites pendentes" value={r.pendingInvites} />
              </dl>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="aproximar">
        <h3 id="aproximar" className="text-lg font-semibold">Famílias para aproximar</h3>
        <p className="mb-3 text-sm text-muted-foreground">Sem acesso ao portal, recado ou depoimento no período. Por turma e nome da criança.</p>
        {near.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todas as famílias tiveram algum contato no período.</p>
        ) : (
          <div className="space-y-5">
            {near.map((r) => (
              <div key={r.klassId}>
                <h4 className="mb-2 text-sm font-semibold">{r.name} ({r.toApproach.length})</h4>
                <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                  {r.toApproach.map((f) => (
                    <li key={f.studentId} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <div className="min-w-0">
                        <Link to="/alunos/$id" params={{ id: f.studentId }} className="focus-calm font-semibold text-primary">{f.name}</Link>
                        <p className="truncate text-sm text-muted-foreground">Responsável: {f.guardianName}</p>
                      </div>
                      <ScheduleMeetingDialog preset={{ studentId: f.studentId, subject: "Conversa para aproximar a família" }} triggerLabel="Chamar para conversar" />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// ---------- d) Aluno ----------

export function StudentPanel({ klassId, studentId, year, onPick }: { klassId?: string | undefined; studentId?: string | undefined; year?: number | undefined; onPick: (patch: { aluno?: string; ano?: number }) => void }) {
  const state = useAppState();
  const students = getPanelStudents(klassId, state);
  const chosen = students.find((s) => s.id === studentId);
  const panel = chosen ? getStudentYearPanel(chosen.id, year, state) : null;
  const years = panel?.years ?? [2026, 2025];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
        <div>
          <label htmlFor="painel-aluno" className="mb-1 block text-sm font-medium">Aluno</label>
          <Select value={chosen?.id ?? ""} onValueChange={(v) => onPick({ aluno: v })}>
            <SelectTrigger id="painel-aluno" className="min-h-11 w-full bg-card"><SelectValue placeholder="Escolha um aluno" /></SelectTrigger>
            <SelectContent>
              {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} · {s.klassName}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="painel-ano" className="mb-1 block text-sm font-medium">Ano</label>
          <Select value={String(panel?.year ?? years[0])} onValueChange={(v) => onPick({ ano: Number(v) })}>
            <SelectTrigger id="painel-ano" className="min-h-11 w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!panel ? (
        <EmptyState title="Escolha um aluno" description="O painel mostra o ano da criança: presença, humor da chegada, registros, saúde, família e notas." />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            <Link to="/alunos/$id" params={{ id: panel.studentId }} className="focus-calm font-semibold text-primary">{panel.name}</Link> · {panel.klassName} · {panel.year}
          </p>

          <section className="card-calm p-5" aria-labelledby="pa-presenca">
            <h3 id="pa-presenca" className="mb-3 text-lg font-semibold">Presença e chegada</h3>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Presenças" value={panel.attendance.present} />
              <Stat label="Faltas" value={panel.attendance.absent} />
              <Stat label="Atrasos" value={panel.attendance.late} />
              <Stat label="Frequência" value={show(panel.attendance.frequency)} />
            </dl>
            <h4 className="mb-2 mt-4 text-sm font-semibold">Humor na chegada</h4>
            <ul className="flex flex-wrap gap-2">
              {panel.moods.map((m) => (
                <li key={m.label} className="rounded-xl bg-surface px-3 py-2 text-sm">
                  <span aria-hidden className="mr-1">{m.emoji}</span>{m.label}: <span className="font-semibold">{m.count}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card-calm p-5" aria-labelledby="pa-registros">
            <h3 id="pa-registros" className="mb-3 text-lg font-semibold">Registros por trilha</h3>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {panel.recordsByTrack.map((t) => <Stat key={t.track} label={t.track} value={t.count} />)}
            </dl>
            <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Ocorrências" value={panel.occurrences} />
              <Stat label="Sugestões aceitas" value={panel.acceptedSuggestions} />
            </dl>
          </section>

          {panel.health && (
            <section className="card-calm p-5" aria-labelledby="pa-saude">
              <h3 id="pa-saude" className="text-lg font-semibold">Saúde</h3>
              <p className="mb-3 text-sm text-muted-foreground">Visível só para a direção e a coordenação.</p>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <Stat label="Passou mal no ano" value={panel.health.sick === 1 ? "1 vez" : `${panel.health.sick} vezes`} />
                <Stat label="Avisos de saúde" value={panel.health.notices} />
                <Stat label="Afastamentos" value={panel.health.leaves} />
                <Stat label="Dias afastado" value={panel.health.leaveDays} />
                <Stat label="Remédios dados" value={panel.health.medications} />
              </dl>
            </section>
          )}

          <section className="card-calm p-5" aria-labelledby="pa-familia">
            <h3 id="pa-familia" className="mb-3 text-lg font-semibold">Interação da família</h3>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Recados" value={panel.family.notes} />
              <Stat label="Depoimentos" value={panel.family.testimonials} />
              <Stat label="Reuniões" value={panel.family.meetings} />
              <Stat label="Resumos lidos" value={`${panel.family.summariesRead} de ${panel.family.summariesSent}`} />
            </dl>
          </section>

          <section className="card-calm p-5" aria-labelledby="pa-notas">
            <h3 id="pa-notas" className="mb-3 text-lg font-semibold">Notas por etapa</h3>
            {panel.grades ? (
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {panel.grades.map((g) => <Stat key={g.stage} label={g.stage} value={g.average.toLocaleString("pt-BR")} hint="média das disciplinas" />)}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Sem notas: na Educação Infantil a avaliação é feita pelos registros.</p>
            )}
          </section>

          <section className="card-calm p-5" aria-labelledby="pa-diario">
            <h3 id="pa-diario" className="mb-3 text-lg font-semibold">Diário do integral</h3>
            {panel.diary.on || panel.diary.items > 0 ? (
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Itens lançados" value={panel.diary.items} />
                <Stat label="Sono médio por dia" value={panel.diary.averageSleepMinutes === null ? "sem dados" : formatMinutes(panel.diary.averageSleepMinutes)} />
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">O diário do integral está desligado para esta criança.</p>
            )}
          </section>

          <section className="card-calm p-5" aria-labelledby="pa-mes">
            <h3 id="pa-mes" className="mb-3 text-lg font-semibold">Mês a mês</h3>
            <MonthlyChart
              data={panel.monthly}
              lines={[
                { key: "frequency", name: "Frequência (%)", color: "var(--color-chart-1)" },
                { key: "well", name: "Chegou bem (%)", color: "var(--color-chart-2)" },
                { key: "records", name: "Registros", color: "var(--color-chart-3)" },
                ...(panel.health ? [{ key: "sick", name: "Passou mal", color: "var(--color-chart-4)" }] : []),
              ]}
            />
          </section>
        </>
      )}
    </div>
  );
}
