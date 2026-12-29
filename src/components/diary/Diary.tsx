import { Link } from "@tanstack/react-router";
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  DIARY_AMOUNTS,
  DIARY_AMOUNT_LABEL,
  DIARY_ITEMS,
  DIARY_MEALS,
  DIARY_MEAL_LABEL,
  DIARY_MSG,
  DIARY_PERIODS,
  DIARY_PERIOD_LABEL,
  SICK_NOTE_MAX,
  SICK_NOTICE,
  diaryItemDef,
  diaryPeriodOf,
  formatMinutes,
  suggestedDiaryItems,
  type DiaryDayView,
  type DiaryStudentRow,
} from "@/data/diario";
import { addDiaryItem, canConfigureDiary, canWriteDiary, enableClassDiary, getDiaryOffCount, getDiarySetting, saveDiarySetting, undoDiaryItem, useAppState } from "@/data/store";
import type { DiaryAmount, DiaryItem, DiaryMeal, DiaryPeriod } from "@/data/types";
import { cn } from "@/lib/utils";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const brDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

// ---------- ficha do aluno: ligar o diário ----------

function ItemChecks({ idPrefix, value, onChange }: { idPrefix: string; value: DiaryItem[]; onChange: (next: DiaryItem[]) => void }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-3">
      {DIARY_ITEMS.map((i) => {
        const id = `${idPrefix}-${i.id}`;
        return (
          <li key={i.id} className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3">
            <Checkbox id={id} checked={value.includes(i.id)} onCheckedChange={(v) => onChange(v === true ? [...value, i.id] : value.filter((x) => x !== i.id))} />
            <Label htmlFor={id} className="flex-1 cursor-pointer py-2 text-sm">
              <span aria-hidden className="mr-1">{i.emoji}</span>
              {i.label}
            </Label>
          </li>
        );
      })}
    </ul>
  );
}

function PeriodPicker({ id, value, onChange }: { id: string; value: DiaryPeriod; onChange: (p: DiaryPeriod) => void }) {
  return (
    <div>
      <Label htmlFor={id}>Período</Label>
      <Select value={value} onValueChange={(v) => onChange(v as DiaryPeriod)}>
        <SelectTrigger id={id} className="mt-1 min-h-11 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          {DIARY_PERIODS.map((p) => <SelectItem key={p} value={p}>{DIARY_PERIOD_LABEL[p]}</SelectItem>)}
        </SelectContent>
      </Select>
      <p className="mt-1 text-xs text-muted-foreground">O período só sugere os itens. Você pode marcar ou desmarcar qualquer um.</p>
    </div>
  );
}

/** Interruptor "Diário do dia", o período e os itens ligados. Só direção e coordenação. */
export function DiarySettingCard({ studentId }: { studentId: string }) {
  const state = useAppState();
  const setting = getDiarySetting(studentId, state);
  const [period, setPeriod] = useState<DiaryPeriod>(diaryPeriodOf(setting));
  if (!canConfigureDiary(state)) return null;

  const save = (enabled: boolean, next: DiaryItem[], p: DiaryPeriod = period) => {
    try {
      saveDiarySetting(studentId, { enabled, items: next, period: p });
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  // o período só sugere: ao trocar, os itens voltam para a sugestão dele e seguem editáveis
  const changePeriod = (p: DiaryPeriod) => {
    setPeriod(p);
    if (setting.enabled) save(true, suggestedDiaryItems(p), p);
  };

  return (
    <section className="card-calm p-5" aria-labelledby="diario-config">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div>
          <h2 id="diario-config" className="text-lg font-semibold">Diário do dia</h2>
          <p className="text-sm text-muted-foreground">
            Para o integral e para o horário normal: a professora e a auxiliar lançam refeição, água e cuidados com um toque, e a família vê em "Como foi o dia". Desligado por padrão.
          </p>
        </div>
        <Switch
          checked={setting.enabled}
          onCheckedChange={(on) => save(on, on && !setting.items.length ? suggestedDiaryItems(period) : setting.items)}
          aria-label="Diário do dia"
          className="mt-1"
        />
      </div>

      <div className="mt-4 max-w-xs">
        <PeriodPicker id="diario-periodo" value={period} onChange={changePeriod} />
      </div>

      {setting.enabled && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-semibold">Itens ligados</legend>
          <ItemChecks idPrefix="diario-item" value={setting.items} onChange={(next) => save(true, next)} />
          <p className="mt-3 text-sm">
            <Link to="/diario" search={{ aluno: studentId }} className="focus-calm font-semibold text-primary">Abrir o diário de hoje</Link>
          </p>
        </fieldset>
      )}
    </section>
  );
}

/** "Ligar para a turma toda" em /diario: só direção e coordenação, com uma turma escolhida. */
export function EnableClassDiary({ klassId }: { klassId: string }) {
  const state = useAppState();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<DiaryPeriod>("normal");
  const [items, setItems] = useState<DiaryItem[]>(suggestedDiaryItems("normal"));
  if (!canConfigureDiary(state)) return null;
  const off = getDiaryOffCount(klassId, state);
  const klassName = state.db.classes.find((k) => k.id === klassId)?.name ?? "turma";
  const confirm = () => {
    try {
      const n = enableClassDiary(klassId, { period, items });
      toast.success(`Diário ligado para ${n} ${n === 1 ? "criança" : "crianças"} da turma ${klassName}.`);
      setOpen(false);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <div className="mb-4">
      <Button variant="outline" className="min-h-11" disabled={off === 0} onClick={() => setOpen(true)}>Ligar para a turma toda</Button>
      {off === 0 && <span className="ml-2 text-sm text-muted-foreground">Todas as crianças desta turma já estão com o diário ligado.</span>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ligar o Diário do dia para a turma toda</DialogTitle>
            <DialogDescription>
              {off === 1 ? "1 criança será ligada" : `${off} crianças serão ligadas`} na turma {klassName}. Quem já está com o diário ligado não muda.
            </DialogDescription>
          </DialogHeader>
          <PeriodPicker id="turma-periodo" value={period} onChange={(p) => { setPeriod(p); setItems(suggestedDiaryItems(p)); }} />
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Itens</legend>
            <ItemChecks idPrefix="turma-item" value={items} onChange={setItems} />
          </fieldset>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="min-h-11" onClick={confirm}>{off === 1 ? "Ligar para 1 criança" : `Ligar para ${off} crianças`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------- tela do diário: uma criança ----------

type Pending = { item: "sono" | "refeicao" | "passou_mal" } | null;

export function DiaryStudentPanel({ row }: { row: DiaryStudentRow }) {
  const state = useAppState();
  const canWrite = canWriteDiary(state);
  const [pending, setPending] = useState<Pending>(null);

  const quick = (item: DiaryItem) => {
    try {
      addDiaryItem(row.studentId, { item });
      toast.success(`${diaryItemDef(item).label} registrado.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const undo = (id: string) => {
    try {
      undoDiaryItem(id);
      toast.success("Lançamento desfeito.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <div className="space-y-5">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {row.items.map((id) => {
          const def = diaryItemDef(id);
          const count = row.day.counts[id];
          return (
            <li key={id}>
              <button
                type="button"
                disabled={!canWrite}
                onClick={() => (def.quick ? quick(id) : setPending({ item: id as "sono" | "refeicao" | "passou_mal" }))}
                aria-label={`${def.label}: ${count} hoje`}
                className={cn(
                  "focus-calm flex min-h-24 w-full flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-card p-3 text-center shadow-sm transition active:scale-[0.98] disabled:opacity-60",
                  id === "passou_mal" && "bg-attention-soft text-attention-foreground",
                )}
              >
                <span aria-hidden className="text-3xl leading-none">{def.emoji}</span>
                <span className="text-base font-semibold">
                  {def.label} <span className="rounded-full bg-secondary px-2 py-0.5 text-sm text-secondary-foreground">{count}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby={`linha-${row.studentId}`}>
        <h3 id={`linha-${row.studentId}`} className="mb-2 text-lg font-semibold">Linha do tempo de hoje</h3>
        <DiaryTimeline day={row.day} onUndo={canWrite ? undo : undefined} empty="Nada lançado hoje ainda. Toque em um botão acima." />
      </section>

      {pending && <DiaryEntryDialog key={pending.item} studentId={row.studentId} item={pending.item} onClose={() => setPending(null)} />}
    </div>
  );
}

export function DiaryTimeline({ day, onUndo, empty }: { day: DiaryDayView; onUndo?: ((id: string) => void) | undefined; empty: string }) {
  if (day.timeline.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ol className="divide-y divide-border rounded-xl border border-border bg-card">
      {day.timeline.map((t) => (
        <li key={t.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-sm">
          <span className="font-semibold tabular-nums">{t.time}</span>
          <span className="min-w-0">
            <span aria-hidden className="mr-1">{t.emoji}</span>
            <span className="font-medium">{t.label}</span>
            {t.detail && <span className="block text-muted-foreground">{t.detail}</span>}
          </span>
          {onUndo && (
            <Button variant="ghost" className="min-h-11" onClick={() => onUndo(t.id)} aria-label={`Desfazer ${t.label} das ${t.time}`}>
              <Undo2 className="size-4" aria-hidden />
              Desfazer
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}

function DiaryEntryDialog({ studentId, item, onClose }: { studentId: string; item: "sono" | "refeicao" | "passou_mal"; onClose: () => void }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [which, setWhich] = useState<DiaryMeal | undefined>();
  const [amount, setAmount] = useState<DiaryAmount | undefined>();
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const def = diaryItemDef(item);

  const submit = () => {
    try {
      addDiaryItem(studentId, {
        item,
        ...(item === "sono" ? { sleep: { from, to } } : {}),
        ...(item === "refeicao" ? { meal: { ...(which ? { which } : {}), ...(amount ? { amount } : {}) } } : {}),
        ...(item === "passou_mal" ? { note } : {}),
      });
      toast.success(item === "passou_mal" ? "Registrado. A coordenação foi avisada." : `${def.label} registrado.`);
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const choice = <T extends string>(legend: string, options: readonly T[], labels: Record<T, string>, value: T | undefined, pick: (v: T) => void) => (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={value === o}
            onClick={() => pick(o)}
            className={cn("focus-calm min-h-12 rounded-xl border border-border px-3 text-sm font-semibold", value === o ? "bg-primary text-primary-foreground" : "bg-card")}
          >
            {labels[o]}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle><span aria-hidden className="mr-1">{def.emoji}</span>{def.label}</DialogTitle>
          <DialogDescription>
            {item === "sono" ? "Informe os horários; o Kuida calcula os minutos." : item === "refeicao" ? "Qual refeição e quanto comeu." : "Conte o que aconteceu, com fatos."}
          </DialogDescription>
        </DialogHeader>

        {item === "sono" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sono-de">Dormiu às</Label>
              <Input id="sono-de" type="time" className="mt-1 min-h-12" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sono-ate">Acordou às</Label>
              <Input id="sono-ate" type="time" className="mt-1 min-h-12" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        )}

        {item === "refeicao" && (
          <div className="space-y-4">
            {choice("Qual refeição", DIARY_MEALS, DIARY_MEAL_LABEL, which, setWhich)}
            {choice("Quanto comeu", DIARY_AMOUNTS, DIARY_AMOUNT_LABEL, amount, setAmount)}
          </div>
        )}

        {item === "passou_mal" && (
          <div className="space-y-3">
            <p className="rounded-xl bg-attention-soft p-3 text-sm font-medium text-attention-foreground" role="note">{SICK_NOTICE}</p>
            <div>
              <Label htmlFor="mal-obs">Observação (obrigatória)</Label>
              <Textarea id="mal-obs" rows={4} maxLength={SICK_NOTE_MAX} className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: reclamou de dor de barriga depois do almoço e ficou deitado." />
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- portal da família: "Como foi o dia" ----------

/** Recebe só o que o painel da família devolveu; nunca lê os dados da escola. */
export function FamilyDayCard({ days, firstName }: { days: DiaryDayView[]; firstName: string }) {
  const [index, setIndex] = useState(0);
  const day = days[index];
  const show = (i: DiaryItem) => !day?.items || day.items.includes(i);
  if (!day) {
    return <p className="text-sm text-muted-foreground">Quando a escola lançar o dia de {firstName}, ele aparece aqui.</p>;
  }
  const counted: DiaryItem[] = ["xixi", "coco", "banho", "agua", "fralda", "escovacao"];
  const chips = counted.filter((i) => day.counts[i] > 0);
  return (
    <div className="space-y-3">
      {days.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Escolher o dia">
          {days.map((d, i) => (
            <button
              key={d.date}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn("focus-calm min-h-11 rounded-full border border-border px-3 text-sm font-semibold", i === index ? "bg-primary text-primary-foreground" : "bg-card")}
            >
              {d.isToday ? "Hoje" : brDay(d.date)}
            </button>
          ))}
        </div>
      )}
      {day.isToday && day.timeline.length === 0 && (
        <p role="status" className="rounded-xl bg-surface p-3 text-sm font-medium">{DIARY_MSG.emptyToday}</p>
      )}
      <dl className={cn("grid grid-cols-2 gap-2", day.isToday && day.timeline.length === 0 && "hidden")}>
        {show("sono") && <div className="rounded-xl bg-surface p-3">
          <dt className="text-xs text-muted-foreground">😴 Sono total</dt>
          <dd className="text-lg font-semibold">{day.sleepMinutes ? formatMinutes(day.sleepMinutes) : "não dormiu"}</dd>
        </div>}
        <div className={cn("rounded-xl bg-surface p-3", !show("refeicao") && "hidden")}>
          <dt className="text-xs text-muted-foreground">🍽️ Refeições</dt>
          <dd className="text-sm">
            {day.meals.length === 0 ? "nenhuma lançada" : (
              <ul>
                {day.meals.map((m) => <li key={`${m.time}-${m.which}`}><span className="font-semibold">{m.which}:</span> {m.amount.toLowerCase()}</li>)}
              </ul>
            )}
          </dd>
        </div>
      </dl>
      {chips.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {chips.map((i) => (
            <li key={i} className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">
              <span aria-hidden className="mr-1">{diaryItemDef(i).emoji}</span>
              {diaryItemDef(i).label} {day.counts[i]}
            </li>
          ))}
        </ul>
      )}
      <details className="rounded-xl border border-border bg-card">
        <summary className="focus-calm min-h-11 cursor-pointer px-3 py-2.5 text-sm font-semibold text-primary">Ver a linha do tempo do dia</summary>
        <div className="p-3 pt-0">
          <DiaryTimeline day={day} empty="Nada lançado neste dia." />
        </div>
      </details>
    </div>
  );
}
