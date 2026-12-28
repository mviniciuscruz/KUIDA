// "Áudio da turma": um áudio só que fala de várias crianças (tela da professora, celular primeiro).
// As regras ficam em src/data/audio-turma.ts; aqui só a tela.
import { Link } from "@tanstack/react-router";
import { AudioLines, Check, HelpCircle, Lock, PenLine } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { OfflineSwitch } from "@/components/pedagogy/Pedagogy";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CLASS_AUDIO_MAX_TEXT, CLASS_AUDIO_MSG, type DoubtView, type SegmentView } from "@/data/audio-turma";
import { answerClassAudioDoubt, getClassAudioClasses, getClassAudioExample, getClassAudioView, getOpenDoubts, submitClassAudio, useAppState } from "@/data/store";
import { cn } from "@/lib/utils";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível enviar.");
const STEPS = ["Ouvindo", "Separando por criança", "Conferindo com o Guardião", "Pronto"] as const;
const STEP_MS = 700;

/** A pergunta do Kuida para um trecho em dúvida, com um botão por criança. */
export function DoubtCard({ doubt }: { doubt: DoubtView }) {
  const [chosen, setChosen] = useState("");
  const answer = (studentId: string | null) => {
    try {
      const res = answerClassAudioDoubt(doubt.id, studentId);
      if (res.restricted) toast.success(CLASS_AUDIO_MSG.restrictedThanks);
      else if (studentId) toast.success(`Registro de ${doubt.options.find((o) => o.id === studentId)?.name ?? "criança"} enviado para aprovação.`);
      else toast.success("Trecho descartado. Nada foi gravado.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <div className="rounded-xl border border-border bg-honey/15 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="gap-1 bg-honey text-honey-foreground"><HelpCircle className="size-3.5" aria-hidden />Em dúvida</Badge>
        {doubt.klassName && <span className="text-xs text-muted-foreground">{doubt.klassName}</span>}
      </div>
      <p className="mt-2 text-sm">“{doubt.excerpt}”</p>
      <p className="mt-3 font-semibold">{doubt.question}</p>
      {doubt.restricted && (
        <p className="mt-1 text-sm text-muted-foreground">A direção já foi avisada deste trecho. Nada vai para a ficha de ninguém até você confirmar.</p>
      )}
      {doubt.wholeClass ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <div>
            <Label htmlFor={`crianca-${doubt.id}`}>Escolher na lista</Label>
            <Select value={chosen} onValueChange={setChosen}>
              <SelectTrigger id={`crianca-${doubt.id}`} className="mt-1 min-h-11"><SelectValue placeholder="Criança da turma" /></SelectTrigger>
              <SelectContent>
                {doubt.options.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button className="min-h-11" disabled={!chosen} onClick={() => answer(chosen)}>Confirmar criança</Button>
          <Button variant="outline" className="min-h-11" onClick={() => answer(null)}>Descartar trecho</Button>
        </div>
      ) : (
        <div className="mt-3 grid gap-2">
          {doubt.options.map((o) => (
            <Button key={o.id} variant="secondary" className="h-auto min-h-12 justify-start whitespace-normal text-left text-base" onClick={() => answer(o.id)}>
              {o.name}
            </Button>
          ))}
          <Button variant="outline" className="min-h-11" onClick={() => answer(null)}>Não é nenhuma delas</Button>
        </div>
      )}
    </div>
  );
}

/** "Perguntas para você" na Visão geral: dúvidas guardadas até a pessoa responder. */
export function QuestionsForYou() {
  const state = useAppState();
  const doubts = getOpenDoubts(state);
  if (!doubts.length) return null;
  return (
    <section className="card-calm mb-6 p-5" aria-labelledby="perguntas-para-voce">
      <h2 id="perguntas-para-voce" className="text-lg font-semibold">Perguntas para você ({doubts.length})</h2>
      <p className="mt-1 text-sm text-muted-foreground">Trechos do áudio da turma que o Kuida não soube de quem são. {CLASS_AUDIO_MSG.goldenRule}</p>
      <div className="mt-4 space-y-3">
        {doubts.map((d) => <DoubtCard key={d.id} doubt={d} />)}
      </div>
    </section>
  );
}

function SegmentCard({ segment }: { segment: SegmentView }) {
  if (segment.doubt) return <DoubtCard doubt={segment.doubt} />;
  if (segment.outcome === "restrito") {
    return (
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          {segment.studentName && <span className="font-semibold">{segment.studentName}</span>}
          <Badge className="gap-1 bg-secondary text-secondary-foreground"><Lock className="size-3.5" aria-hidden />Restrito</Badge>
        </div>
        <p className="mt-2 text-sm">“{segment.text}”</p>
        <p className="mt-2 text-sm font-medium">{CLASS_AUDIO_MSG.restrictedThanks}</p>
        <p className="mt-1 text-xs text-muted-foreground">Só a direção e você enxergam este trecho.</p>
      </div>
    );
  }
  if (segment.outcome === "descartado") {
    return (
      <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        <p>“{segment.text}”</p>
        <p className="mt-1 font-medium">Trecho descartado. Nada foi gravado.</p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        {segment.studentId ? (
          <Link to="/alunos/$id" params={{ id: segment.studentId }} className="focus-calm font-semibold underline-offset-4 hover:underline">{segment.studentName}</Link>
        ) : null}
        <Badge variant="outline">Aguardando aprovação</Badge>
      </div>
      <p className="mt-2 text-sm">“{segment.text}”</p>
      {segment.alerts.length > 0 && (
        <p className="mt-2 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
          O Guardião pediu para a coordenação conferir este trecho: {segment.alerts.join(", ")}. Da próxima vez, conte só o que você viu a criança fazer ou dizer.
        </p>
      )}
    </div>
  );
}

export function ClassAudioFlow() {
  const state = useAppState();
  const classes = getClassAudioClasses(state);
  const [klassId, setKlassId] = useState(classes[0]?.id ?? "");
  const [mode, setMode] = useState<"exemplo" | "texto">("exemplo");
  const [text, setText] = useState("");
  const [audioId, setAudioId] = useState<string | null>(null);
  const [phase, setPhase] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!audioId || phase >= STEPS.length - 1) return;
    const t = window.setTimeout(() => setPhase((p) => p + 1), STEP_MS);
    return () => window.clearTimeout(t);
  }, [audioId, phase]);

  if (!classes.length) {
    return <EmptyState title="Nenhuma turma por aqui" description="Você ainda não tem turmas para enviar o áudio da turma." />;
  }
  const klass = classes.find((k) => k.id === klassId) ?? classes[0]!;
  const example = getClassAudioExample(klass.id, state);
  const view = audioId ? getClassAudioView(audioId, state) : null;
  const done = phase >= STEPS.length - 1;

  const send = () => {
    try {
      const audio = submitClassAudio({ klassId: klass.id, text: mode === "exemplo" ? example.text : text, source: mode });
      setError("");
      if (!audio) {
        // sem internet (simulado): fica guardado e sai quando a conexão voltar
        toast.message("Sem internet: o áudio da turma ficou aguardando conexão.");
        setText("");
        return;
      }
      setPhase(0);
      setAudioId(audio.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const restart = () => {
    setAudioId(null);
    setPhase(0);
    setText("");
  };

  return (
    <div className="space-y-5">
      <p className="card-calm bg-mint p-4 text-base font-semibold text-mint-foreground">{CLASS_AUDIO_MSG.goldenRule}</p>

      <OfflineSwitch />

      {!audioId && (
        <section className="card-calm space-y-4 p-5" aria-label="Enviar o áudio da turma">
          <div>
            <Label htmlFor="audio-turma-turma">Turma</Label>
            <Select value={klass.id} onValueChange={setKlassId}>
              <SelectTrigger id="audio-turma-turma" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                {classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Como você quer contar">
            <Button type="button" variant={mode === "exemplo" ? "default" : "outline"} aria-pressed={mode === "exemplo"} className="h-auto min-h-14 justify-start whitespace-normal text-left" onClick={() => setMode("exemplo")}>
              <AudioLines className="size-5 shrink-0" aria-hidden />
              Usar o áudio de exemplo
            </Button>
            <Button type="button" variant={mode === "texto" ? "default" : "outline"} aria-pressed={mode === "texto"} className="h-auto min-h-14 justify-start whitespace-normal text-left" onClick={() => setMode("texto")}>
              <PenLine className="size-5 shrink-0" aria-hidden />
              Escrever ou colar o texto
            </Button>
          </div>
          {mode === "exemplo" ? (
            <div>
              <p className="text-sm font-semibold">Áudio de exemplo · {example.durationSec} segundos</p>
              <p className="mt-2 rounded-xl bg-surface p-3 text-sm"><span className="font-semibold">Transcrição: </span>{example.text}</p>
            </div>
          ) : (
            <div>
              <Label htmlFor="audio-turma-texto">O que você quer contar sobre a turma</Label>
              <Textarea id="audio-turma-texto" rows={6} maxLength={CLASS_AUDIO_MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" placeholder="Uma frase por criança, com o nome dela." />
            </div>
          )}
          <p className="text-xs text-muted-foreground">{CLASS_AUDIO_MSG.demoNote}</p>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
          <Button size="lg" className="min-h-12 w-full text-base sm:w-auto" onClick={send}>
            {mode === "exemplo" ? "Enviar o áudio de exemplo" : "Separar por criança"}
          </Button>
        </section>
      )}

      {audioId && (
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Andamento" aria-live="polite">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === phase ? "step" : undefined}
              className={cn("flex min-h-12 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm", i < phase || (done && i === phase) ? "bg-mint font-semibold text-mint-foreground" : i === phase ? "bg-honey/25 font-semibold" : "text-muted-foreground")}
            >
              {i < phase || done ? <Check className="size-4 shrink-0" aria-hidden /> : <span className="w-4 shrink-0 text-center text-xs">{i + 1}</span>}
              {label}
            </li>
          ))}
        </ol>
      )}

      {view && done && (
        <section aria-labelledby="trechos-separados" className="space-y-3">
          <h2 id="trechos-separados" className="text-lg font-semibold">Trechos separados ({view.segments.length})</h2>
          <p className="text-sm text-muted-foreground">
            {view.klassName}
            {view.durationSec ? ` · áudio de ${view.durationSec} segundos` : " · texto escrito"}. Cada registro segue para a coordenação aprovar; nada vai para a família sem isso.
          </p>
          {view.segments.map((s) => <SegmentCard key={s.id} segment={s} />)}
          <Button variant="outline" className="min-h-11" onClick={restart}>Enviar outro áudio</Button>
        </section>
      )}
    </div>
  );
}
