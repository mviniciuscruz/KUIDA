import { useState, type ReactNode } from "react";
import { Keyboard, Mic, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { AudioRecorder, type RoundPayload } from "@/components/round/AudioRecorder";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { currentUserName, getSimulatedTranscription, saveRecords, splitReport, suggestTrack, useAppState, visibleClasses } from "@/data/store";
import { canWriteReport } from "@/data/relatos";
import { ROLE_LABEL, TRACKS, type RecordTrack, type Student } from "@/data/types";
import { getEmergencyCard, getInclusionGoals, guardRecordText, getInclusionBadges } from "@/data/store";
import { EmergencyCardView } from "@/components/inclusion/EmergencyCard";

type Step = "modo" | "audio" | "texto" | "confirmar";

/**
 * Novo relato, escrito ou em áudio. Com `student`, o relato já nasce ligado àquela criança
 * (botão "Gravar relato" da ficha e da lista), sem escolher turma nem aluno.
 * O áudio fica só na memória do navegador (AudioRecorder); salvamos texto e metadados.
 */
export function NewReportDialog({
  trigger,
  student,
  startWith = "modo",
}: {
  trigger?: ReactNode;
  student?: Pick<Student, "id" | "name" | "klassId">;
  /** "audio" abre direto no gravador */
  startWith?: "modo" | "audio";
}) {
  const state = useAppState();
  const classes = visibleClasses(state);
  const [open, setOpen] = useState(false);
  const [klassChoice, setKlassId] = useState(classes[0]?.id ?? "");
  const klassId = student?.klassId ?? klassChoice;
  const [text, setText] = useState("");
  const [step, setStep] = useState<Step>(startWith);
  /** duração do áudio gravado; null = relato escrito */
  const [audioSec, setAudioSec] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<{ studentId: string; name: string; text: string; track: RecordTrack; inclusionGoalId?: string }[]>([]);

  const [crisisIds, setCrisisIds] = useState<string[]>([]);

  function reset() {
    setCrisisIds([]);
    setStep(startWith);
    setText("");
    setAudioSec(null);
    setDrafts([]);
  }

  function recorded(payload: RoundPayload) {
    if (payload.kind === "audio") {
      setAudioSec(payload.durationSec);
      setText(getSimulatedTranscription({ klassId, ...(student ? { studentId: student.id } : {}) }));
    } else {
      setAudioSec(null);
      setText(payload.text);
    }
    setStep("texto");
  }

  function analyze() {
    const blocked = guardRecordText(text);
    if (blocked) { toast.error(blocked); return; }
    if (student) {
      setDrafts([{ studentId: student.id, name: student.name, text: text.trim(), track: suggestTrack(text) }]);
      setStep("confirmar");
      return;
    }
    const parts = splitReport(state, klassId, text);
    if (!parts.length) {
      toast.error("Não encontrei nomes de alunos desta turma no texto. Revise e tente novamente.");
      return;
    }
    setDrafts(parts.map((p) => ({ studentId: p.student.id, name: p.student.name, text: p.text, track: p.track })));
    setStep("confirmar");
  }

  function confirm() {
    const klass = state.db.classes.find((k) => k.id === klassId);
    if (!klass) return;
    try {
    const result = saveRecords(
      drafts.map((d) => ({
        studentId: d.studentId,
        klassId,
        teacherId: klass.teacherId,
        date: "2026-10-10",
        text: d.text,
        track: d.track,
        isSupportData: d.track === "inclusao",
        ...(d.inclusionGoalId ? { inclusionGoalId: d.inclusionGoalId } : {}),
        ...(audioSec !== null ? { audio: { durationSec: audioSec } } : {}),
      })),
    );
    toast.success(
      student
        ? `Relato ${audioSec !== null ? "em áudio " : ""}salvo no histórico de ${student.name.split(" ")[0]}`
        : `${drafts.length} registros salvos`,
    );
    if (result.crisisStudentIds.length) { setCrisisIds(result.crisisStudentIds); return; }
    setOpen(false);
    reset();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
  }

  if (!canWriteReport(state.role) || (!student && !classes.length)) return null;
  if (student && !classes.some((k) => k.id === student.klassId)) return null;

  const example =
    "Hoje a Alice recortou sozinha pela primeira vez, seguindo a linha do desenho. O Miguel chorou na chegada pela terceira vez na semana. No parque, o Théo empurrou um colega; conversei com os dois.";

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        {trigger ?? <Button>
          <Mic className="size-4" aria-hidden />
          Novo relato
        </Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{student ? `Novo relato sobre ${student.name}` : "Novo relato"}</DialogTitle>
          <DialogDescription>
            Registrado por {currentUserName(state)} · {ROLE_LABEL[state.role]}. Nada é salvo sem a sua
            confirmação, e nada vai para a família sem a liberação da coordenação.
          </DialogDescription>
        </DialogHeader>

        {crisisIds.length ? <div className="space-y-3"><p role="status">Registro salvo. O Guardião abriu um alerta para a coordenação sobre uma possível crise de saúde.</p>{crisisIds.map((id) => { const card = getEmergencyCard(id, state); return card ? <EmergencyCardView key={id} card={card} /> : <p key={id}>Sem cartão de emergência cadastrado. Em urgência, ligue 192 e avise a família.</p>; })}</div> : step === "modo" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => { setAudioSec(null); setStep("texto"); }} className="focus-calm card-calm flex min-h-24 items-center gap-3 p-4 text-left transition-shadow hover:shadow-raised">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><Keyboard className="size-6" aria-hidden /></span>
              <span><span className="block font-semibold">Escrever</span><span className="text-sm text-muted-foreground">Digite o que você observou</span></span>
            </button>
            <button type="button" onClick={() => setStep("audio")} className="focus-calm card-calm flex min-h-24 items-center gap-3 p-4 text-left transition-shadow hover:shadow-raised">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Mic className="size-6" aria-hidden /></span>
              <span><span className="block font-semibold">Gravar áudio</span><span className="text-sm text-muted-foreground">Fale por até 2 minutos</span></span>
            </button>
          </div>
        ) : step === "audio" ? (
          <div className="space-y-4">
            {!student && classes.length > 1 && (
              <div>
                <label className="mb-1.5 block text-sm font-medium" htmlFor="turma-audio">Turma</label>
                <Select value={klassId} onValueChange={setKlassId}>
                  <SelectTrigger id="turma-audio"><SelectValue /></SelectTrigger>
                  <SelectContent>{classes.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <AudioRecorder
              studentName={student ? student.name.split(" ")[0] ?? student.name : "a turma"}
              recordLabel={student ? `Gravar relato sobre ${student.name}` : "Gravar relato da turma"}
              writePrompt={student ? `O que você viu ${student.name.split(" ")[0]} fazer ou dizer?` : "O que você observou? Cite o nome de cada criança."}
              onSend={recorded}
            />
            <p className="rounded-xl bg-surface p-3 text-center text-xs text-muted-foreground">
              O áudio não fica guardado: depois de enviar, você revisa a transcrição antes de salvar.
            </p>
          </div>
        ) : step === "texto" ? (
          <div className="space-y-4">
            {!student && <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="turma-relato">
                Turma
              </label>
              <Select value={klassId} onValueChange={setKlassId}>
                <SelectTrigger id="turma-relato">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>}
            <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="texto-relato">
                {audioSec !== null ? "Transcrição do áudio (simulada na demonstração)" : student ? `O que você viu ${student.name.split(" ")[0]} fazer ou dizer?` : "Seu relato"}
              </label>
              {audioSec !== null && (
                <p className="mb-2 text-xs text-muted-foreground">
                  Áudio de {Math.floor(audioSec / 60)}:{String(audioSec % 60).padStart(2, "0")} recebido. Revise e corrija o texto antes de salvar.
                </p>
              )}
              <Textarea
                id="texto-relato"
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={student ? "" : example}
              />
              {!student && audioSec === null && <Button variant="link" size="sm"
                type="button"
                className="focus-calm mt-2 text-xs font-semibold text-primary"
                onClick={() => setText(example)}
              >
                Usar um exemplo de relato
              </Button>}
            </div>
            <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground">
              Escreva apenas fatos observados. Evite rótulos, suspeitas ou diagnósticos.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {student ? "Revise o texto e a trilha sugerida antes de salvar." : `Encontrei ${drafts.length} criança(s) no relato. Revise a trilha sugerida antes de salvar.`}
            </p>
            {drafts.map((d, i) => (
              <div key={d.studentId} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{d.name}</p>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Sparkles className="size-3.5" aria-hidden />
                    Trilha sugerida
                  </span>
                </div>
                <Textarea
                  className="mt-2 bg-card"
                  rows={3}
                  value={d.text}
                  aria-label={`Texto do registro de ${d.name}`}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDrafts((prev) => prev.map((p, idx) => (idx === i ? { ...p, text: v } : p)));
                  }}
                />
                <div className="mt-2">
                  <Select
                    value={d.track}
                    onValueChange={(v) =>
                      setDrafts((prev) =>
                        prev.map((p, idx) => (idx === i ? { ...p, track: v as RecordTrack } : p)),
                      )
                    }
                  >
                    <SelectTrigger className="w-[220px] bg-card" aria-label={`Trilha de ${d.name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getInclusionBadges(d.studentId, state).plan && <SelectItem value="inclusao">Plano de inclusão</SelectItem>}
                      {TRACKS.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {d.track === "inclusao" && <Select value={d.inclusionGoalId ?? "sem"} onValueChange={(v) => setDrafts((list) => list.map((p, idx) => idx === i ? { ...p, inclusionGoalId: v === "sem" ? undefined : v } : p))}><SelectTrigger className="mt-2 w-full" aria-label={`Meta de ${d.name}`}><SelectValue placeholder="Meta (opcional)" /></SelectTrigger><SelectContent><SelectItem value="sem">Sem meta específica</SelectItem>{getInclusionGoals(d.studentId, state).map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent></Select>}
              </div>
            ))}
            <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground">
              Quando um registro envolve duas crianças, cada família vê apenas o próprio filho, sem o
              nome do outro.
            </p>
          </div>
        )}

        <DialogFooter>
          {crisisIds.length ? <Button onClick={() => { setOpen(false); reset(); }}>Concluir</Button> : step === "modo" ? null : step === "audio" ? (
            <Button variant="outline" onClick={() => { setAudioSec(null); setStep("texto"); }}>
              <Keyboard className="size-4" aria-hidden />
              Prefiro escrever
            </Button>
          ) : step === "texto" ? (
            <>
              <Button variant="outline" onClick={() => { setAudioSec(null); setText(""); setStep(student ? "audio" : "modo"); }}>
                {student ? <><Mic className="size-4" aria-hidden />Gravar áudio</> : "Voltar"}
              </Button>
              <Button onClick={analyze} disabled={!text.trim() || !klassId}>
                {student ? "Revisar e salvar" : "Separar por aluno"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep("texto")}>
                Voltar
              </Button>
              <Button onClick={confirm}>
                <Check className="size-4" aria-hidden />
                Confirmar e salvar
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
