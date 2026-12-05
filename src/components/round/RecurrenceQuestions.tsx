import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Lightbulb, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { TrackBadge } from "@/components/round/TrackBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  PER_STUDENT_MAX,
  PER_STUDENT_MIN,
  QUESTION_MAX,
  QUESTION_TIP,
  QUESTION_TRACKS,
  ROUND_TITLE,
  canEditQuestions,
  clampPerStudent,
} from "@/data/rounds";
import {
  addSchoolQuestion,
  editSchoolQuestion,
  moveSchoolQuestion,
  removeSchoolQuestion,
  toggleSchoolQuestion,
  updateQuestionSettings,
  useAppState,
} from "@/data/store";
import {
  CYCLE_LABEL,
  SUGGESTED_QUESTIONS,
  type QuestionTrack,
  type RecurrenceCycle,
  type SchoolQuestion,
} from "@/data/types";

const CYCLES: RecurrenceCycle[] = ["diario", "semanal", "quinzenal", "mensal"];

function TrackSelect({
  value,
  onChange,
  id,
}: {
  value: QuestionTrack;
  onChange: (t: QuestionTrack) => void;
  id?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as QuestionTrack)}>
      <SelectTrigger id={id} className="min-h-11 w-full sm:w-48" aria-label="Trilha da pergunta">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {QUESTION_TRACKS.map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {t.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function QuestionRow({
  q,
  index,
  count,
  canEdit,
}: {
  q: SchoolQuestion;
  index: number;
  count: number;
  canEdit: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(q.text);
  const [track, setTrack] = useState<QuestionTrack>(q.track);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const r = editSchoolQuestion(q.id, text, track);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setEditing(false);
    toast.success("Pergunta atualizada");
  };

  if (editing) {
    return (
      <li className="space-y-3 p-3">
        <Label htmlFor={`edit-${q.id}`} className="sr-only">
          Texto da pergunta
        </Label>
        <Textarea
          id={`edit-${q.id}`}
          rows={2}
          value={text}
          maxLength={QUESTION_MAX}
          aria-invalid={!!error}
          aria-describedby={error ? `edit-err-${q.id}` : undefined}
          onChange={(e) => setText(e.target.value)}
        />
        {error && (
          <p id={`edit-err-${q.id}`} role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <TrackSelect value={track} onChange={setTrack} />
          <Button className="min-h-11" onClick={save}>
            <Check className="size-4" aria-hidden />
            Salvar
          </Button>
          <Button
            variant="ghost"
            className="min-h-11"
            onClick={() => {
              setEditing(false);
              setText(q.text);
              setTrack(q.track);
              setError(null);
            }}
          >
            <X className="size-4" aria-hidden />
            Cancelar
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
      <div className="min-w-0 flex-1 basis-56">
        <TrackBadge track={q.track} />
        <p className={`mt-1 text-sm ${q.active ? "" : "text-muted-foreground"}`}>{q.text}</p>
      </div>
      <div className="flex items-center gap-1">
        <label className="mr-1 flex min-h-11 items-center gap-2 text-xs text-muted-foreground">
          <Switch
            checked={q.active}
            disabled={!canEdit}
            onCheckedChange={(v) => toggleSchoolQuestion(q.id, v)}
            aria-label={`Pergunta ativa: ${q.text}`}
          />
          Ativa
        </label>
        {canEdit && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              disabled={index === 0}
              aria-label={`Subir pergunta: ${q.text}`}
              onClick={() => moveSchoolQuestion(q.id, -1)}
            >
              <ArrowUp className="size-4" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              disabled={index === count - 1}
              aria-label={`Descer pergunta: ${q.text}`}
              onClick={() => moveSchoolQuestion(q.id, 1)}
            >
              <ArrowDown className="size-4" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label={`Editar pergunta: ${q.text}`}
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-4" aria-hidden />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={`Excluir pergunta: ${q.text}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir esta pergunta?</AlertDialogTitle>
                  <AlertDialogDescription>
                    “{q.text}” deixa de aparecer para as professoras. Os áudios já enviados
                    continuam guardados.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Manter</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      removeSchoolQuestion(q.id);
                      toast.success("Pergunta excluída");
                    }}
                  >
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </div>
    </li>
  );
}

export function RecurrenceQuestions() {
  const state = useAppState();
  const canEdit = canEditQuestions(state);
  const settings = state.db.questionSettings;
  const questions = [...state.db.schoolQuestions].sort((a, b) => a.order - b.order);
  const active = questions.filter((q) => q.active);
  const preview = active.slice(0, clampPerStudent(settings.perStudent));
  const added = new Set(questions.map((q) => q.suggestionId).filter(Boolean));

  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [track, setTrack] = useState<QuestionTrack>("aprendizagem");
  const [error, setError] = useState<string | null>(null);

  const add = () => {
    const r = addSchoolQuestion(text, track);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setError(null);
    setText("");
    setAdding(false);
    toast.success("Pergunta adicionada");
  };

  return (
    <section
      className="rounded-xl border border-border bg-card p-5 xl:col-span-2"
      aria-labelledby="recorrencia-titulo"
    >
      <h2 id="recorrencia-titulo" className="text-lg font-semibold">
        Perguntas de recorrência
      </h2>
      <p className="mb-4 text-sm text-muted-foreground">
        As perguntas que inspiram a professora na rodada de áudios, e de quanto em quanto tempo cada
        criança é comentada.
      </p>
      {!canEdit && (
        <p className="mb-4 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
          Só Direção e Coordenação alteram este bloco. Você está vendo em modo leitura.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ciclo">Ciclo de recorrência</Label>
              <Select
                value={settings.cycle}
                disabled={!canEdit}
                onValueChange={(v) => {
                  updateQuestionSettings({ cycle: v as RecurrenceCycle });
                  toast.success("Configurações salvas");
                }}
              >
                <SelectTrigger id="ciclo" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CYCLES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {CYCLE_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                Cada criança precisa ser comentada pela professora pelo menos uma vez em cada ciclo.
              </p>
            </div>
            <div>
              <Label htmlFor="por-aluno">Perguntas por aluno</Label>
              <Input
                id="por-aluno"
                type="number"
                className="min-h-11"
                min={PER_STUDENT_MIN}
                max={PER_STUDENT_MAX}
                value={settings.perStudent}
                disabled={!canEdit}
                onChange={(e) => {
                  if (e.target.value === "") return;
                  updateQuestionSettings({ perStudent: clampPerStudent(Number(e.target.value)) });
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Quantas perguntas aparecem no celular da professora a cada áudio. Elas vão se
                revezando.
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-base font-semibold">Perguntas da escola</h3>
            <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {QUESTION_TIP}
            </p>
            {questions.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                Nenhuma pergunta ainda. Adicione uma sugestão do Kuida ou escreva a sua.
              </p>
            ) : (
              <ol className="mt-3 divide-y divide-border rounded-lg border border-border">
                {questions.map((q, i) => (
                  <QuestionRow
                    key={q.id}
                    q={q}
                    index={i}
                    count={questions.length}
                    canEdit={canEdit}
                  />
                ))}
              </ol>
            )}

            {canEdit &&
              (adding ? (
                <div className="mt-3 space-y-3 rounded-lg border border-border p-3">
                  <div>
                    <Label htmlFor="nova-pergunta">Pergunta própria</Label>
                    <Textarea
                      id="nova-pergunta"
                      rows={2}
                      value={text}
                      maxLength={QUESTION_MAX}
                      placeholder="Ex.: Como foi a hora da história hoje?"
                      aria-invalid={!!error}
                      aria-describedby={error ? "nova-pergunta-erro" : undefined}
                      onChange={(e) => setText(e.target.value)}
                    />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {text.trim().length} de {QUESTION_MAX} caracteres
                    </p>
                    {error && (
                      <p
                        id="nova-pergunta-erro"
                        role="alert"
                        className="mt-1 text-sm font-medium text-destructive"
                      >
                        {error}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <TrackSelect value={track} onChange={setTrack} />
                    <Button className="min-h-11" onClick={add}>
                      Adicionar
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => {
                        setAdding(false);
                        setError(null);
                      }}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" className="mt-3 min-h-11" onClick={() => setAdding(true)}>
                  <Plus className="size-4" aria-hidden />
                  Adicionar pergunta própria
                </Button>
              ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-lg bg-gradient-calm p-4">
            <h3 className="text-base font-semibold">Sugestões do Kuida</h3>
            <div className="mt-3 space-y-4">
              {QUESTION_TRACKS.map((t) => (
                <div key={t.id}>
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t.label}
                  </h4>
                  <ul className="mt-1 space-y-1">
                    {SUGGESTED_QUESTIONS.filter((s) => s.track === t.id).map((s) => {
                      const isAdded = added.has(s.id);
                      return (
                        <li
                          key={s.id}
                          className="flex items-center gap-2 rounded-md bg-card/80 py-1 pl-3 pr-1"
                        >
                          <span className="flex-1 text-sm">{s.text}</span>
                          <Button
                            variant={isAdded ? "ghost" : "outline"}
                            size="sm"
                            className="min-h-11 shrink-0"
                            disabled={!canEdit || isAdded}
                            aria-label={
                              isAdded ? `Já adicionada: ${s.text}` : `Adicionar sugestão: ${s.text}`
                            }
                            onClick={() => {
                              const r = addSchoolQuestion(s.text, s.track, s.id);
                              if (r.ok) toast.success("Pergunta adicionada");
                              else toast.error(r.error);
                            }}
                          >
                            {isAdded ? "Adicionada" : "Adicionar"}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-base font-semibold">Prévia</h3>
            <p className="text-sm text-muted-foreground">
              Como a professora vê as perguntas da vez no celular.
            </p>
            <div
              className="mx-auto mt-3 w-full max-w-[260px] rounded-[2rem] border-4 border-foreground/80 bg-background p-3 shadow-raised"
              role="img"
              aria-label={`Prévia do celular da professora com ${preview.length} pergunta(s) da vez`}
            >
              <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-foreground/20" />
              <p className="text-[11px] font-medium text-muted-foreground">
                {ROUND_TITLE[settings.cycle]}
              </p>
              <p className="text-lg font-semibold text-primary">Ana Clara</p>
              <ul className="mt-2 space-y-2">
                {preview.length === 0 && (
                  <li className="rounded-lg border border-dashed border-border p-2 text-xs text-muted-foreground">
                    Sem perguntas ativas. A professora fala livremente.
                  </li>
                )}
                {preview.map((q) => (
                  <li key={q.id} className="rounded-lg bg-card p-2 text-xs shadow-sm">
                    <TrackBadge track={q.track} />
                    <p className="mt-1">{q.text}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-col items-center gap-1 pb-2">
                <div className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <span className="size-3 rounded-full bg-primary-foreground" />
                </div>
                <p className="text-[11px] text-muted-foreground">Gravar áudio</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
