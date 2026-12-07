import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BellRing, Check, Eye, Info, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { ScheduleMeetingDialog } from "@/components/meeting/ScheduleMeetingDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CASE_STUDY_STEPS,
  NO_EXTRA_FEE,
  formatInclusionDay,
  type InclusionPlanView,
  type PeiGoalInput,
} from "@/data/inclusao";
import {
  addInclusionReview,
  canSharePeiWithFamily,
  concludeCaseStudy,
  generateDeviceOpinion,
  releasePeiToFamily,
  saveCaseStudy,
  saveInclusionSupports,
  savePei,
  signDeviceOpinion,
  startInclusionPlan,
  useAppState,
  withdrawPeiFromFamily,
} from "@/data/store";
import {
  ASSESSMENT_ADAPTATIONS,
  ASSESSMENT_ADAPTATION_LABEL,
  CASE_PARTICIPANT_LABEL,
  PEI_AREAS,
  PEI_AREA_LABEL,
  SUPPORT_FIELDS,
  SUPPORT_FIELD_LABEL,
  type CaseParticipant,
  type PeiArea,
  type PeiVersion,
} from "@/data/types";
import { cn } from "@/lib/utils";
import { FamilyPeiCard } from "./FamilyPeiCard";
import { SupportLibraryDialog } from "./SupportLibrary";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const run = (fn: () => void, ok: string) => {
  try {
    fn();
    toast.success(ok);
  } catch (e) {
    toast.error(errorText(e));
  }
};
const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...new Set([...list, item])] : list.filter((x) => x !== item));

const STEPS = ["Estudo de caso", "PEI / PAEE", "Apoios e adaptações", "Acompanhamento"];

function CheckRow({ id, label, checked, disabled, onChange }: { id: string; label: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label htmlFor={id} className="flex min-h-11 items-center gap-2 text-sm">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  );
}

export function PlanBlock({ studentId, view, canManage }: { studentId: string; view: InclusionPlanView | null; canManage: boolean }) {
  const firstOpen = view ? view.stepsDone.findIndex((d) => !d) : 0;
  const [step, setStep] = useState(firstOpen === -1 ? 3 : firstOpen);

  if (!view) {
    return (
      <EmptyState
        title="Sem plano de inclusão"
        description={
          canManage
            ? "O plano começa pelo estudo de caso, feito com a família. Não é preciso laudo."
            : "A coordenação inicia o plano de inclusão pelo estudo de caso, junto com a família."
        }
        action={
          canManage ? (
            <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => startInclusionPlan(studentId), "Estudo de caso iniciado.")}>
              Iniciar estudo de caso
            </Button>
          ) : undefined
        }
      />
    );
  }

  const done = view.stepsDone.filter(Boolean).length;
  return (
    <div className="space-y-4">
      <section className="card-calm p-4" aria-label="Passos do plano de inclusão">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold">{view.phase}</span>
          <span className="text-muted-foreground">{done} de 4 passos</span>
        </div>
        <Progress value={(done / 4) * 100} className="h-2" aria-label={`${done} de 4 passos concluídos`} />
        <ol className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {STEPS.map((label, i) => (
            <li key={label}>
              <Button
                variant="ghost"
                type="button"
                onClick={() => setStep(i)}
                aria-current={step === i ? "step" : undefined}
                className={cn(
                  "focus-calm grid min-h-12 h-auto whitespace-normal w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm",
                  step === i ? "border-primary bg-secondary font-semibold" : "border-border bg-surface",
                )}
              >
                <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-semibold", view.stepsDone[i] ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground")}>
                  {view.stepsDone[i] ? <Check className="size-3.5" aria-label="concluído" /> : i + 1}
                </span>
                <span>{label}</span>
              </Button>
            </li>
          ))}
        </ol>
      </section>

      {view.reminder && (
        <p role="status" className="flex gap-2 rounded-xl bg-honey/40 p-3 text-sm">
          <BellRing className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{view.reminder}</span>
        </p>
      )}

      {step === 0 && <CaseStudyStep key={view.plan.updatedAt} studentId={studentId} view={view} canManage={canManage} />}
      {step === 1 && <PeiStep studentId={studentId} view={view} canManage={canManage} />}
      {step === 2 && <SupportsStep key={view.plan.updatedAt} studentId={studentId} view={view} canManage={canManage} />}
      {step === 3 && <FollowStep studentId={studentId} view={view} canManage={canManage} />}
    </div>
  );
}

type StepProps = { studentId: string; view: InclusionPlanView; canManage: boolean };

// ---------- 1. estudo de caso ----------

function CaseStudyStep({ studentId, view, canManage }: StepProps) {
  const cs = view.plan.caseStudy;
  const [steps, setSteps] = useState(cs.steps);
  const [participants, setParticipants] = useState<CaseParticipant[]>(cs.participants);
  const input = { steps, participants };
  return (
    <section className="card-calm space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">Estudo de caso</h3>
          <p className="text-sm text-muted-foreground">Quatro etapas do Decreto 12.686/2025, art. 11. Escreva fatos observados, sem rótulos.</p>
        </div>
        {cs.concludedAt ? (
          <Badge className="bg-advanced-soft text-advanced-foreground">Concluído em {formatInclusionDay(cs.concludedAt)} por {cs.concludedBy}</Badge>
        ) : (
          <Badge className="bg-attention-soft text-attention-foreground">Em andamento</Badge>
        )}
      </div>

      {CASE_STUDY_STEPS.map((s, i) => (
        <div key={s.id} className="space-y-1.5">
          <Label htmlFor={`caso-${s.id}`} className="text-sm font-semibold">
            {String.fromCharCode(97 + i)}) {s.title}
          </Label>
          <ul className="text-xs text-muted-foreground">
            {s.guide.map((g) => (
              <li key={g}>• {g}</li>
            ))}
          </ul>
          <Textarea
            id={`caso-${s.id}`}
            rows={4}
            value={steps[s.id]}
            readOnly={!canManage}
            onChange={(e) => setSteps((prev) => ({ ...prev, [s.id]: e.target.value }))}
            className="bg-surface"
          />
        </div>
      ))}

      <fieldset>
        <legend className="text-sm font-semibold">Quem participou</legend>
        <div className="mt-1 grid gap-x-4 sm:grid-cols-2">
          {(Object.keys(CASE_PARTICIPANT_LABEL) as CaseParticipant[]).map((p) => (
            <CheckRow
              key={p}
              id={`part-${p}`}
              label={CASE_PARTICIPANT_LABEL[p]}
              checked={participants.includes(p)}
              disabled={!canManage}
              onChange={(on) => setParticipants((list) => toggle(list, p, on))}
            />
          ))}
        </div>
        {!participants.includes("familia") && (
          <p className="mt-1 text-xs text-muted-foreground">O estudo de caso só é concluído com a participação da família.</p>
        )}
      </fieldset>

      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => saveCaseStudy(studentId, input), "Estudo de caso salvo.")}>
            Salvar
          </Button>
          {!cs.concludedAt && (
            <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => concludeCaseStudy(studentId, input), "Estudo de caso concluído.")}>
              Concluir estudo de caso
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

// ---------- 2. PEI / PAEE ----------

function GoalCard({ goal }: { goal: PeiVersion["goals"][number] }) {
  const row = (label: string, value: string) =>
    value ? (
      <p className="text-sm">
        <span className="font-medium">{label}: </span>
        <span className="text-muted-foreground">{value}</span>
      </p>
    ) : null;
  return (
    <li className="rounded-xl border border-border bg-surface p-4">
      <p className="text-xs font-semibold text-primary">
        {PEI_AREA_LABEL[goal.area]}
        {goal.component ? ` · ${goal.component}` : ""}
      </p>
      <p className="mt-0.5 font-medium">{goal.objective}</p>
      <div className="mt-2 space-y-1">
        {row("Estratégias", goal.strategies)}
        {row("Recursos", goal.resources)}
        {row("Quem faz", goal.who)}
        {row("Como acompanhar", goal.howToTrack)}
        {row("Revisão", formatInclusionDay(goal.reviewDate))}
      </div>
    </li>
  );
}

function PeiStep({ studentId, view, canManage }: StepProps) {
  const canShare = canSharePeiWithFamily(useAppState());
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState(false);
  const { current, plan, familyVersion } = view;
  const old = plan.versions.filter((v) => v.status === "substituida").sort((a, b) => b.version - a.version);
  const releasedCurrent = !!current && plan.familyRelease?.version === current.version;

  if (!plan.caseStudy.concludedAt) {
    return (
      <section className="card-calm p-5 text-sm text-muted-foreground">
        O PEI/PAEE nasce do estudo de caso. Conclua o estudo de caso, com a família, para escrever as metas.
      </section>
    );
  }
  return (
    <section className="card-calm space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{current ? `${current.kind} — versão ${current.version}` : "PEI / PAEE"}</h3>
          <p className="text-sm text-muted-foreground">
            {current ? `Salva em ${formatInclusionDay(current.createdAt)} por ${current.createdBy}. Editar gera uma versão nova e guarda esta.` : "Documento individualizado, com metas por área."}
          </p>
        </div>
        {canManage && (
          <Button className="min-h-11 h-auto whitespace-normal" onClick={() => setEditing(true)}>
            {current ? `Editar (gera a versão ${current.version + 1})` : "Escrever o documento"}
          </Button>
        )}
      </div>

      {current && (
        <>
          <ul className="space-y-3">
            {current.goals.map((g) => (
              <GoalCard key={g.id} goal={g} />
            ))}
          </ul>
          {current.agreements && (
            <div>
              <h4 className="text-sm font-semibold">Combinados com a família</h4>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{current.agreements}</p>
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-4">
            <h4 className="text-sm font-semibold">Versão para a família</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              {familyVersion
                ? `A família vê a versão ${familyVersion.version} no Portal da Família${releasedCurrent ? "" : " — a versão atual ainda não foi liberada"}: só metas e combinados, sem o estudo de caso.`
                : "Nada foi liberado. A família só vê metas e combinados depois que a coordenação libera."}
            </p>
            {canManage && !canShare && (
              <p className="mt-3 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
                Seu perfil não tem permissão para liberar o plano para a família. Você ainda pode recolher o que já foi liberado; para liberar, fale com a direção.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {familyVersion && (
                <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => setPreview(true)}>
                  <Eye className="size-4" aria-hidden />
                  Ver como a família
                </Button>
              )}
              {canManage && canShare && !releasedCurrent && (
                <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => releasePeiToFamily(studentId), "Versão liberada para a família.")}>
                  Liberar a versão {current.version} para a família
                </Button>
              )}
              {canManage && familyVersion && (
                <Button variant="ghost" className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => withdrawPeiFromFamily(studentId), "Versão recolhida.")}>
                  Recolher
                </Button>
              )}
            </div>
          </div>
        </>
      )}

      {old.length > 0 && (
        <details className="text-sm">
          <summary className="focus-calm cursor-pointer font-medium text-primary">Versões anteriores ({old.length})</summary>
          <div className="mt-2 space-y-4">
            {old.map((v) => (
              <div key={v.version}>
                <p className="text-xs font-semibold text-muted-foreground">
                  {v.kind} — versão {v.version} · {formatInclusionDay(v.createdAt)} · {v.createdBy} · substituída
                </p>
                <ul className="mt-2 space-y-2">
                  {v.goals.map((g) => (
                    <GoalCard key={g.id} goal={g} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}

      {editing && <PeiEditor studentId={studentId} current={current} onClose={() => setEditing(false)} />}

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Plano de inclusão — versão para a família</DialogTitle>
            <DialogDescription>Exatamente o que aparece no Portal da Família.</DialogDescription>
          </DialogHeader>
          {familyVersion && <FamilyPeiCard view={familyVersion} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

const newGoal = (): PeiGoalInput => ({ area: "comunicacao", objective: "", strategies: "", resources: "", who: "", howToTrack: "", reviewDate: "" });

function PeiEditor({ studentId, current, onClose }: { studentId: string; current: PeiVersion | null; onClose: () => void }) {
  const [kind, setKind] = useState<"PEI" | "PAEE">(current?.kind ?? "PEI");
  const [goals, setGoals] = useState<PeiGoalInput[]>(current?.goals.length ? current.goals.map((g) => ({ ...g })) : [newGoal()]);
  const [agreements, setAgreements] = useState(current?.agreements ?? "");
  const [error, setError] = useState("");
  const patch = (i: number, p: Partial<PeiGoalInput>) => setGoals((list) => list.map((g, j) => (j === i ? { ...g, ...p } : g)));

  const save = () => {
    try {
      const v = savePei(studentId, { kind, goals, agreements });
      toast.success(`Versão ${v.version} salva. A anterior ficou guardada.`);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{current ? `Nova versão do ${current.kind}` : "Escrever o PEI / PAEE"}</DialogTitle>
          <DialogDescription>Cada meta descreve algo que dá para observar: o que a criança faz, e em que situação.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pei-tipo">Documento</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as "PEI" | "PAEE")}>
              <SelectTrigger id="pei-tipo" className="min-h-11 w-full sm:w-72">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PEI">PEI — Plano Educacional Individualizado</SelectItem>
                <SelectItem value="PAEE">PAEE — Plano de Atendimento Educacional Especializado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {goals.map((g, i) => (
            <fieldset key={g.id ?? `nova-${i}`} className="space-y-3 rounded-xl border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <legend className="text-sm font-semibold">Meta {i + 1}</legend>
                {goals.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" className="min-h-9" onClick={() => setGoals((list) => list.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" aria-hidden />
                    Remover
                  </Button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`meta-area-${i}`}>Área</Label>
                  <Select value={g.area} onValueChange={(v) => patch(i, { area: v as PeiArea })}>
                    <SelectTrigger id={`meta-area-${i}`} className="min-h-11 w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PEI_AREAS.map((a) => (
                        <SelectItem key={a} value={a}>
                          {PEI_AREA_LABEL[a]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {g.area === "aprendizagem" && (
                  <div className="space-y-1.5">
                    <Label htmlFor={`meta-comp-${i}`}>Componente</Label>
                    <Input id={`meta-comp-${i}`} className="min-h-11 bg-card" value={g.component ?? ""} placeholder="Ex.: Matemática" onChange={(e) => patch(i, { component: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`meta-obj-${i}`}>Objetivo observável</Label>
                <Textarea id={`meta-obj-${i}`} rows={2} className="bg-card" value={g.objective} onChange={(e) => patch(i, { objective: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor={`meta-est-${i}`}>Estratégias</Label>
                  <SupportLibraryDialog
                    label="Sugestões de estratégias (DUA)"
                    onInsert={(text) => {
                      patch(i, { strategies: g.strategies ? `${g.strategies.trimEnd()}\n${text}` : text });
                      toast.success("Sugestão inserida nas estratégias.");
                    }}
                  />
                </div>
                <Textarea id={`meta-est-${i}`} rows={3} className="bg-card" value={g.strategies} onChange={(e) => patch(i, { strategies: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`meta-rec-${i}`}>Recursos</Label>
                  <Input id={`meta-rec-${i}`} className="min-h-11 bg-card" value={g.resources} onChange={(e) => patch(i, { resources: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`meta-quem-${i}`}>Quem faz</Label>
                  <Input id={`meta-quem-${i}`} className="min-h-11 bg-card" value={g.who} onChange={(e) => patch(i, { who: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`meta-como-${i}`}>Como acompanhar</Label>
                  <Input id={`meta-como-${i}`} className="min-h-11 bg-card" value={g.howToTrack} onChange={(e) => patch(i, { howToTrack: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`meta-rev-${i}`}>Data de revisão</Label>
                  <Input id={`meta-rev-${i}`} type="date" className="min-h-11 bg-card" value={g.reviewDate} onChange={(e) => patch(i, { reviewDate: e.target.value })} />
                </div>
              </div>
            </fieldset>
          ))}

          <Button type="button" variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => setGoals((list) => [...list, newGoal()])}>
            <Plus className="size-4" aria-hidden />
            Adicionar meta
          </Button>

          <div className="space-y-1.5">
            <Label htmlFor="pei-combinados">Combinados com a família</Label>
            <Textarea id="pei-combinados" rows={3} value={agreements} onChange={(e) => setAgreements(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-attention-soft p-3 text-sm text-attention-foreground">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="min-h-11 h-auto whitespace-normal" onClick={save}>
            Salvar como nova versão
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- 3. apoios e adaptações razoáveis ----------

function SupportsStep({ studentId, view, canManage }: StepProps) {
  const state = useAppState();
  const [s, setS] = useState(view.plan.supports);
  const sp = s.supportProfessional;
  const opinion = view.plan.supports.deviceOpinion;
  const text = (id: string, label: string, key: "curriculum" | "material" | "environment" | "assistiveTech", placeholder: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea id={id} rows={2} className="bg-surface" readOnly={!canManage} placeholder={canManage ? placeholder : ""} value={s[key]} onChange={(e) => setS((p) => ({ ...p, [key]: e.target.value }))} />
    </div>
  );
  return (
    <section className="card-calm space-y-4 p-5">
      <h3 className="text-lg font-semibold">Apoios e adaptações razoáveis</h3>
      <p className="flex gap-2 rounded-xl bg-secondary p-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>{NO_EXTRA_FEE}</span>
      </p>

      <fieldset className="space-y-2 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Profissional de apoio escolar (Decreto 12.686/2025, art. 14)</legend>
        <CheckRow id="apoio-precisa" label="O estudo de caso indicou profissional de apoio escolar" checked={sp.needed} disabled={!canManage} onChange={(on) => setS((p) => ({ ...p, supportProfessional: { ...p.supportProfessional, needed: on } }))} />
        {sp.needed && (
          <>
            <p className="text-xs text-muted-foreground">Em quais campos:</p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {SUPPORT_FIELDS.map((f) => (
                <CheckRow key={f} id={`apoio-${f}`} label={SUPPORT_FIELD_LABEL[f]} checked={sp.fields.includes(f)} disabled={!canManage} onChange={(on) => setS((p) => ({ ...p, supportProfessional: { ...p.supportProfessional, fields: toggle(p.supportProfessional.fields, f, on) } }))} />
              ))}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="apoio-nome">Profissional designado</Label>
              <Input id="apoio-nome" className="min-h-11 h-auto whitespace-normal" readOnly={!canManage} placeholder={canManage ? "Deixe em branco enquanto não houver" : "Ainda não designado"} value={sp.assignedName ?? ""} onChange={(e) => setS((p) => ({ ...p, supportProfessional: { ...p.supportProfessional, assignedName: e.target.value } }))} />
            </div>
          </>
        )}
      </fieldset>

      {text("adapt-curriculo", "Adaptações de currículo", "curriculum", "Ex.: mesmos objetivos da turma, com textos mais curtos")}
      <fieldset>
        <legend className="text-sm font-medium">Adaptações de avaliação</legend>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {ASSESSMENT_ADAPTATIONS.map((x) => (
            <CheckRow key={x} id={`aval-${x}`} label={ASSESSMENT_ADAPTATION_LABEL[x]} checked={s.assessment.includes(x)} disabled={!canManage} onChange={(on) => setS((p) => ({ ...p, assessment: toggle(p.assessment, x, on) }))} />
          ))}
        </div>
      </fieldset>
      {text("adapt-material", "Adaptações de material", "material", "Ex.: fonte ampliada, material concreto")}
      {text("adapt-ambiente", "Adaptações de ambiente", "environment", "Ex.: lugar perto da professora, canto calmo")}
      {text("adapt-ta", "Tecnologia assistiva", "assistiveTech", "Ex.: prancha de comunicação, leitor de tela, tablet")}

      {canManage && (
        <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => saveInclusionSupports(studentId, s), "Apoios e adaptações salvos.")}>
          Salvar apoios e adaptações
        </Button>
      )}

      <div className="rounded-xl border border-border bg-surface p-4">
        <h4 className="text-sm font-semibold">Parecer pedagógico autorizando dispositivo digital</h4>
        <p className="mt-1 text-sm text-muted-foreground">Decreto 12.686/2025, art. 12, §4º. O texto é montado a partir do plano, para a coordenação assinar.</p>
        {opinion ? (
          <>
            <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-card p-3 font-sans text-sm">{opinion.text}</pre>
            <p className="mt-2 text-xs text-muted-foreground">
              {opinion.signedBy ? `Assinado por ${opinion.signedBy} em ${formatInclusionDay(opinion.signedAt ?? "")}` : `Gerado por ${opinion.generatedBy}. Aguardando a assinatura da coordenação.`}
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Nenhum parecer gerado.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {canManage && (
            <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => generateDeviceOpinion(studentId), "Parecer gerado.")}>
              <Sparkles className="size-4" aria-hidden />
              {opinion ? "Gerar de novo" : "Gerar parecer"}
            </Button>
          )}
          {opinion && !opinion.signedBy && state.role === "coordenacao" && (
            <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => signDeviceOpinion(studentId), "Parecer assinado.")}>
              Assinar
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------- 4. acompanhamento ----------

const KIND_LABEL = { registro: "Registro", audio: "Rodada", revisao: "Revisão", reuniao: "Reunião", versao: "Documento" } as const;

function FollowStep({ studentId, view, canManage }: StepProps) {
  const state = useAppState();
  const [note, setNote] = useState("");
  const canSchedule = state.role !== "psicologa";
  return (
    <section className="card-calm space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Acompanhamento</h3>
          <p className="text-sm text-muted-foreground">
            {view.nextReview ? `Próxima revisão: ${formatInclusionDay(view.nextReview)}.` : "Sem data de revisão: escreva o PEI/PAEE."} A professora liga o registro à meta escolhendo a trilha
            “Plano de inclusão” no novo relato ou na rodada de áudios.
          </p>
        </div>
        {canSchedule && <ScheduleMeetingDialog preset={{ studentId, subject: "Revisão do plano de inclusão" }} triggerLabel="Agendar revisão com a família" />}
      </div>

      {canManage && (
        <div className="space-y-1.5 rounded-xl border border-border bg-surface p-4">
          <Label htmlFor="revisao-nota">Registrar revisão</Label>
          <Textarea id="revisao-nota" rows={2} className="bg-card" value={note} placeholder="O que foi revisto com a família e com a professora" onChange={(e) => setNote(e.target.value)} />
          <Button
            variant="secondary"
            className="min-h-11 h-auto whitespace-normal"
            onClick={() =>
              run(() => {
                addInclusionReview(studentId, note);
                setNote("");
              }, "Revisão registrada. Para mudar metas ou datas, edite o documento.")
            }
          >
            Registrar revisão
          </Button>
        </div>
      )}

      {view.timeline.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ainda não há registros, revisões ou reuniões ligados a este plano.</p>
      ) : (
        <ol className="space-y-3 border-l-2 border-border pl-4">
          {view.timeline.map((item) => (
            <li key={`${item.kind}-${item.id}`} className="text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{formatInclusionDay(item.date)}</span>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">{KIND_LABEL[item.kind]}</span>
                <span className="text-muted-foreground">{item.title}</span>
              </p>
              <p className="mt-0.5">{item.text}</p>
              {item.goal && <p className="mt-0.5 text-xs text-muted-foreground">Meta: {item.goal}</p>}
              {item.meetingId && (
                <Link to="/reunioes/$id" params={{ id: item.meetingId }} className="focus-calm text-xs font-semibold text-primary">
                  Abrir a reunião
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
