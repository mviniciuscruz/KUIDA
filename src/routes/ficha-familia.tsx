import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Bell, HeartHandshake, Info, Plus, RotateCcw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { KuidaLogo } from "@/components/KuidaLogo";
import { FamilyAnswerList } from "@/components/family/FamilyAnswerList";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  EVENT_TYPES, FREQ_OPTIONS, LONG_FORM_LIMIT, NEXT_TEMPLATE_MONTH_LABEL, QUESTION_TYPE_LABEL,
  activeQuestions, canBeRequired, canEditTemplate, canSeeTalkBoard, estimateMinutes, talkSignals,
  visibleResponses, type EventVisibility, type FamilyAnswer, type FamilyQuestion, type FamilyResponse,
  type QuestionType,
} from "@/data/family-form";
import {
  restoreFamilyTemplate, submitFamilyResponse, updateFamilyTemplate, useAppState, visibleClasses,
  visibleStudents,
} from "@/data/store";
import { MONTHS, MONTH_LABEL } from "@/data/types";

export const Route = createFileRoute("/ficha-familia")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Ficha da família — Kuida" },
      { name: "description", content: "Questionário mensal opcional em que a família conta como a criança está em casa, com modelo personalizável pela escola." },
      { property: "og:title", content: "Ficha da família — Kuida" },
      { property: "og:description", content: "Respostas das famílias, modelo da ficha e pré-visualização no celular." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FichaPage,
});

const CURRENT_MONTH = "2026-10";

function FichaPage() {
  return (
    <div>
      <PageHeader
        title="Ficha da família"
        description="Uma vez por mês, a família conta como a criança está em casa. Responder é opcional e não afeta notas."
      />
      <Tabs defaultValue="respostas">
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          <TabsTrigger value="respostas">Respostas</TabsTrigger>
          <TabsTrigger value="modelo">Modelo da ficha</TabsTrigger>
          <TabsTrigger value="familia">Como a família vê</TabsTrigger>
        </TabsList>
        <TabsContent value="respostas"><Responses /></TabsContent>
        <TabsContent value="modelo"><TemplateBuilder /></TabsContent>
        <TabsContent value="familia"><FamilyPreview /></TabsContent>
      </Tabs>
    </div>
  );
}

// ---------- Respostas ----------

function Responses() {
  const state = useAppState();
  const classes = visibleClasses(state);
  const students = visibleStudents(state);
  const [month, setMonth] = useState(CURRENT_MONTH);
  const [klassId, setKlassId] = useState("todas");
  const [open, setOpen] = useState<FamilyResponse | null>(null);

  const responses = visibleResponses(state, state.db.familyForm.responses).filter((r) => r.month === month);
  const shownClasses = classes.filter((k) => klassId === "todas" || k.id === klassId);
  const shownStudents = students.filter((s) => shownClasses.some((k) => k.id === s.klassId));
  const answered = shownStudents.filter((s) => responses.some((r) => r.studentId === s.id));
  const signals = canSeeTalkBoard(state)
    ? talkSignals(state.db.familyForm.responses, month, shownStudents.map((s) => s.id))
    : [];
  const name = (id: string) => state.db.students.find((s) => s.id === id)?.name ?? "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-[150px] bg-card" aria-label="Mês"><SelectValue /></SelectTrigger>
          <SelectContent>{MONTHS.map((m) => <SelectItem key={m} value={m}>{MONTH_LABEL[m]}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={klassId} onValueChange={setKlassId}>
          <SelectTrigger className="w-[170px] bg-card" aria-label="Turma"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as turmas</SelectItem>
            {classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <section aria-label="Resumo do mês" className="bg-gradient-calm px-5 py-5">
        <h2 className="text-lg font-semibold">Resumo de {MONTH_LABEL[month]}</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shownClasses.map((k) => {
            const ids = students.filter((s) => s.klassId === k.id).map((s) => s.id);
            const n = responses.filter((r) => ids.includes(r.studentId)).length;
            return (
              <li key={k.id} className="rounded-lg border border-border bg-card p-4">
                <p className="font-medium">{k.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{n} de {ids.length} famílias responderam</p>
                <Progress value={ids.length ? (n / ids.length) * 100 : 0} className="mt-3 h-2" aria-label={`Respostas da turma ${k.name}`} />
              </li>
            );
          })}
        </ul>
        <Button variant="outline" className="mt-4 bg-card" onClick={() => toast.success("Lembrete simulado enviado às famílias que ainda não responderam. Responder continua opcional.")}>
          <Bell className="size-4" aria-hidden />Enviar lembrete
        </Button>
      </section>

      {canSeeTalkBoard(state) && (
        <section aria-label="Vale uma conversa" className="rounded-lg border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><HeartHandshake className="size-5 text-primary" aria-hidden />Vale uma conversa</h2>
          <p className="mt-1 text-sm text-muted-foreground">São sinais para iniciar uma conversa, não conclusões. A decisão é sempre de uma pessoa.</p>
          {signals.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Nenhum sinal neste mês.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {signals.map((s, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <span><span className="font-medium">{name(s.studentId)}</span> — {s.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold">Fichas recebidas</h2>
        {answered.length === 0 ? (
          <div className="mt-3"><EmptyState title="Nenhuma ficha neste mês" description="Quando as famílias responderem, as fichas aparecem aqui." /></div>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {answered.map((s) => {
              const r = responses.find((x) => x.studentId === s.id)!;
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpen(r)} className="focus-calm w-full rounded-lg border border-border bg-card p-3 text-left text-sm hover:bg-surface">
                    <span className="block font-medium">{s.name}</span>
                    <span className="text-muted-foreground">{state.db.classes.find((k) => k.id === s.klassId)?.name} · recebida em {r.submittedAt.split("-").reverse().join("/")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{open && name(open.studentId)} — {open && MONTH_LABEL[open.month]}</DialogTitle>
            <DialogDescription>Relato da família. Compare a criança apenas com ela mesma.</DialogDescription>
          </DialogHeader>
          {open && <FamilyAnswerList response={open} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- Modelo da ficha ----------

const NEW_DEFAULTS: Record<QuestionType, string[]> = {
  frequencia: FREQ_OPTIONS,
  unica: ["Opção 1", "Opção 2"],
  multipla: ["Opção 1", "Opção 2"],
  simnao: ["Sim", "Não"],
  texto: [],
};

function TemplateBuilder() {
  const state = useAppState();
  const editable = canEditTemplate(state);
  const t = state.db.familyForm.template;
  const active = activeQuestions(t).length;
  const [newType, setNewType] = useState<QuestionType>("unica");

  const edit = (fn: Parameters<typeof updateFamilyTemplate>[0]) => updateFamilyTemplate(fn);
  const patchQ = (id: string, patch: Partial<FamilyQuestion>) =>
    edit((tt) => { const q = tt.questions.find((x) => x.id === id); if (q) Object.assign(q, patch); });
  const move = (id: string, dir: -1 | 1) =>
    edit((tt) => {
      const q = tt.questions.find((x) => x.id === id)!;
      const same = tt.questions.filter((x) => x.blockId === q.blockId);
      const pos = same.indexOf(q);
      const other = same[pos + dir];
      if (!other) return;
      const i = tt.questions.indexOf(q), j = tt.questions.indexOf(other);
      [tt.questions[i], tt.questions[j]] = [tt.questions[j]!, tt.questions[i]!];
    });

  return (
    <div className="space-y-5">
      <div className="sticky top-8 z-10 rounded-lg border border-border bg-mint px-4 py-3 text-sm text-mint-foreground">
        <p className="flex gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />Pergunte só o que a escola precisa para acolher a criança. Não peça diagnóstico, renda, religião nem nome de outras crianças.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">{active} perguntas ativas, cerca de {estimateMinutes(active)} minutos</p>
          <p className="text-sm text-muted-foreground">Alterações valem a partir de {NEXT_TEMPLATE_MONTH_LABEL}. Os meses já respondidos mantêm as perguntas da época.</p>
          {active > LONG_FORM_LIMIT && <p className="mt-1 text-sm text-peach-foreground"><span className="rounded bg-peach px-2 py-0.5">Fichas longas têm menos respostas.</span></p>}
          {!editable && <p className="mt-1 text-sm text-muted-foreground">Somente leitura: só Direção e Coordenação editam o modelo.</p>}
        </div>
        {editable && (
          <Button variant="outline" onClick={() => { restoreFamilyTemplate(); toast.success("Modelo padrão restaurado"); }}>
            <RotateCcw className="size-4" aria-hidden />Restaurar modelo padrão
          </Button>
        )}
      </div>

      {t.blocks.map((b) => {
        const qs = t.questions.filter((x) => x.blockId === b.id);
        return (
          <section key={b.id} className="rounded-lg border border-border bg-card p-4">
            <Input
              aria-label="Nome do bloco"
              value={b.title}
              disabled={!editable}
              onChange={(e) => edit((tt) => { const bb = tt.blocks.find((x) => x.id === b.id); if (bb) bb.title = e.target.value; })}
              className="font-display text-base font-semibold"
            />
            <ul className="mt-3 space-y-3">
              {qs.map((q, i) => (
                <li key={q.id} className={`rounded-md border border-border p-3 ${q.enabled ? "" : "opacity-70"}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <Switch checked={q.enabled} disabled={!editable} onCheckedChange={(v) => patchQ(q.id, { enabled: v })} />
                      {q.enabled ? "Ligada" : "Desligada"}
                    </label>
                    <span className="text-xs text-muted-foreground">{QUESTION_TYPE_LABEL[q.type]}</span>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch
                        checked={q.required}
                        disabled={!editable || !canBeRequired(q)}
                        onCheckedChange={(v) => patchQ(q.id, { required: v })}
                      />
                      {canBeRequired(q) ? (q.required ? "Obrigatória" : "Opcional") : "Sempre opcional"}
                    </label>
                    {editable && (
                      <span className="ml-auto flex gap-1">
                        <Button size="icon" variant="ghost" aria-label="Subir pergunta" disabled={i === 0} onClick={() => move(q.id, -1)}><ArrowUp className="size-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Descer pergunta" disabled={i === qs.length - 1} onClick={() => move(q.id, 1)}><ArrowDown className="size-4" /></Button>
                      </span>
                    )}
                  </div>
                  <Input aria-label="Texto da pergunta" className="mt-2" value={q.text} disabled={!editable} onChange={(e) => patchQ(q.id, { text: e.target.value })} />
                  {q.type !== "texto" && q.special !== "evento" && (
                    <Textarea
                      aria-label="Opções de resposta, uma por linha"
                      className="mt-2 min-h-20 text-sm"
                      value={q.options.join("\n")}
                      disabled={!editable || q.type === "simnao"}
                      onChange={(e) => patchQ(q.id, { options: e.target.value.split("\n") })}
                    />
                  )}
                  {q.special === "evento" && (
                    <p className="mt-2 text-xs text-muted-foreground">Se a família responder “Sim”, abre o tipo do acontecimento, um texto opcional e a escolha de quem pode ver o relato.</p>
                  )}
                </li>
              ))}
            </ul>
            {editable && (
              <Button
                variant="ghost"
                className="mt-2"
                onClick={() => edit((tt) => tt.questions.push({
                  id: `q-${Date.now()}`, blockId: b.id, text: "Nova pergunta", type: newType,
                  options: [...NEW_DEFAULTS[newType]], enabled: true, required: false,
                  scale: newType === "frequencia" ? "ordenada" : "neutra",
                }))}
              >
                <Plus className="size-4" aria-hidden />Adicionar pergunta ({QUESTION_TYPE_LABEL[newType].toLowerCase()})
              </Button>
            )}
          </section>
        );
      })}

      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={newType} onValueChange={(v) => setNewType(v as QuestionType)}>
            <SelectTrigger className="w-[190px] bg-card" aria-label="Tipo da nova pergunta"><SelectValue /></SelectTrigger>
            <SelectContent>{(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((k) => <SelectItem key={k} value={k}>{QUESTION_TYPE_LABEL[k]}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={() => edit((tt) => tt.blocks.push({ id: `b-${Date.now()}`, title: "Novo bloco" }))}>
            <Plus className="size-4" aria-hidden />Adicionar bloco
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------- Como a família vê ----------

function FamilyPreview() {
  const state = useAppState();
  const students = visibleStudents(state);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, FamilyAnswer>>({});
  const [call, setCall] = useState(false);
  const t = state.db.familyForm.template;
  const screens = useMemo(
    () => t.blocks.map((b) => ({ block: b, qs: t.questions.filter((q) => q.blockId === b.id && q.enabled) })).filter((x) => x.qs.length),
    [t],
  );
  const student = students.find((s) => s.id === studentId);
  const first = student?.name.split(" ")[0] ?? "";
  const total = screens.length + 1;
  const finished = step > screens.length;

  const setA = (id: string, patch: Partial<FamilyAnswer>) => setAnswers((a) => ({ ...a, [id]: { ...a[id], ...patch } }));
  const reset = (id: string) => { setStudentId(id); setStep(0); setAnswers({}); setCall(false); };
  const send = (callRequest: boolean) => submitFamilyResponse({ studentId, month: CURRENT_MONTH, answers, callRequest });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
      <div className="space-y-3">
        <Label htmlFor="aluno-preview">Aluno fictício</Label>
        <Select value={studentId} onValueChange={reset}>
          <SelectTrigger id="aluno-preview" className="w-full max-w-xs bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>{students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
        <p className="flex gap-2 text-sm text-muted-foreground"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />Assim o responsável abre o link recebido no WhatsApp, sem login. Ao concluir, a ficha entra nos dados fictícios de {MONTH_LABEL[CURRENT_MONTH].toLowerCase()} do aluno escolhido.</p>
      </div>

      <div className="mx-auto w-[340px] rounded-[2.2rem] border-8 border-foreground/80 bg-background shadow-xl" aria-label="Pré-visualização no celular">
        <div className="flex h-[620px] flex-col overflow-hidden rounded-[1.6rem]">
          <div className="px-5 pt-5">
            {step > 0 && !finished && <Progress value={(step / total) * 100} className="h-2" aria-label="Progresso da ficha" />}
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {step === 0 && (
              <div className="space-y-4 text-center">
                <div className="flex justify-center pt-4"><KuidaLogo size="lg" /></div>
                <p className="text-sm text-muted-foreground">{state.db.school.name}</p>
                <h2 className="font-display text-2xl font-semibold text-primary">Ficha de {MONTH_LABEL[CURRENT_MONTH].toLowerCase()} — {first}</h2>
                <p className="text-base leading-relaxed">Leva cerca de {estimateMinutes(activeQuestions(t).length)} minutos. Não existe resposta certa. Suas respostas ajudam a escola a acolher melhor seu filho, não afetam notas e você pode pular qualquer pergunta.</p>
                <p className="rounded-lg bg-mint px-3 py-2 text-sm text-mint-foreground">Quem vê: a coordenação e a professora da turma. O relato sobre acontecimentos em casa só é visto por quem você escolher.</p>
              </div>
            )}
            {step > 0 && !finished && screens[step - 1] && (
              <div className="space-y-6">
                <h2 className="font-display text-xl font-semibold text-primary">{screens[step - 1]!.block.title}</h2>
                {screens[step - 1]!.qs.map((q) => <PreviewQuestion key={q.id} q={q} a={answers[q.id] ?? {}} set={(p) => setA(q.id, p)} />)}
              </div>
            )}
            {finished && (
              <div className="space-y-5 pt-10 text-center">
                <HeartHandshake className="mx-auto size-10 text-primary" aria-hidden />
                <h2 className="font-display text-2xl font-semibold text-primary">Obrigado. A escola recebeu sua ficha.</h2>
                <label className="flex items-center justify-center gap-3 rounded-lg border border-border p-4 text-base">
                  <Checkbox checked={call} onCheckedChange={(v) => { setCall(!!v); send(!!v); }} />
                  Quero que a coordenação me ligue
                </label>
                <Button variant="ghost" onClick={() => reset(studentId)}>Começar outra pré-visualização</Button>
              </div>
            )}
          </div>
          {!finished && (
            <div className="flex gap-2 border-t border-border p-4">
              {step > 0 && <Button variant="outline" className="h-12 flex-1 text-base" onClick={() => setStep(step - 1)}>Voltar</Button>}
              <Button
                className="h-12 flex-1 text-base"
                disabled={!student}
                onClick={() => {
                  if (step === screens.length) { send(false); toast.success(`Ficha de ${first} salva em ${MONTH_LABEL[CURRENT_MONTH]}`); }
                  setStep(step + 1);
                }}
              >
                {step === 0 ? "Começar" : step === screens.length ? "Enviar ficha" : "Continuar"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OptionButton({ selected, children, onClick }: { selected: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`focus-calm w-full rounded-xl border px-4 py-3 text-left text-base transition-colors ${selected ? "border-primary bg-mint font-semibold text-mint-foreground" : "border-border bg-card hover:bg-surface"}`}
    >
      {selected ? "✓ " : ""}{children}
    </button>
  );
}

function PreviewQuestion({ q, a, set }: { q: FamilyQuestion; a: FamilyAnswer; set: (p: Partial<FamilyAnswer>) => void }) {
  const toggle = (arr: string[] | undefined, v: string) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-base font-medium">{q.text}{q.required && <span className="text-muted-foreground"> (obrigatória)</span>}</legend>
      {q.type === "texto" ? (
        <Textarea value={a.text ?? ""} onChange={(e) => set({ text: e.target.value })} placeholder="Escreva se quiser" className="text-base" />
      ) : q.type === "multipla" ? (
        q.options.filter(Boolean).map((o) => <OptionButton key={o} selected={!!a.values?.includes(o)} onClick={() => set({ values: toggle(a.values, o) })}>{o}</OptionButton>)
      ) : (
        q.options.filter(Boolean).map((o) => <OptionButton key={o} selected={a.value === o} onClick={() => set({ value: a.value === o ? undefined : o })}>{o}</OptionButton>)
      )}
      {q.extraText && q.type !== "texto" && (
        <Textarea value={a.text ?? ""} onChange={(e) => set({ text: e.target.value })} placeholder={q.extraText} aria-label={q.extraText} className="text-base" />
      )}
      {q.special === "evento" && a.value === "Sim" && (
        <div className="space-y-3 rounded-xl bg-peach p-3 text-peach-foreground">
          <p className="text-sm font-medium">O que aconteceu?</p>
          {EVENT_TYPES.map((o) => <OptionButton key={o} selected={!!a.eventTypes?.includes(o)} onClick={() => set({ eventTypes: toggle(a.eventTypes, o) })}>{o}</OptionButton>)}
          <Textarea value={a.text ?? ""} onChange={(e) => set({ text: e.target.value })} placeholder="Conte só o que se sentir à vontade para contar" className="bg-card text-base" />
          <p className="text-sm font-medium">Quem pode ver este relato?</p>
          {([["coordenacao", "Só a coordenação"], ["coordenacao_professora", "Coordenação e professora"]] as [EventVisibility, string][]).map(([v, l]) => (
            <OptionButton key={v} selected={(a.visibility ?? "coordenacao") === v} onClick={() => set({ visibility: v })}>{l}</OptionButton>
          ))}
        </div>
      )}
    </fieldset>
  );
}
