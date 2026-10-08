import { useState, type ReactNode } from "react";
import { Mic, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveRecords, splitReport, useAppState, visibleClasses } from "@/data/store";
import type { TrackId } from "@/data/types";
import { TRACKS } from "@/data/types";

export function NewReportDialog({ trigger }: { trigger?: ReactNode }) {
  const state = useAppState();
  const classes = visibleClasses(state);
  const [open, setOpen] = useState(false);
  const [klassId, setKlassId] = useState(classes[0]?.id ?? "");
  const [text, setText] = useState("");
  const [step, setStep] = useState<"texto" | "confirmar">("texto");
  const [drafts, setDrafts] = useState<{ studentId: string; name: string; text: string; track: TrackId }[]>([]);

  function analyze() {
    const parts = splitReport(state, klassId, text);
    if (!parts.length) {
      toast.error("Não encontrei nomes de alunos desta turma no texto. Revise e tente novamente.");
      return;
    }
    setDrafts(parts.map((p) => ({ studentId: p.student.id, name: p.student.name, text: p.text, track: p.track })));
    setStep("confirmar");
  }

  function confirm() {
    const klass = classes.find((k) => k.id === klassId);
    if (!klass) return;
    saveRecords(
      drafts.map((d) => ({
        studentId: d.studentId,
        klassId,
        teacherId: klass.teacherId,
        date: "2026-10-10",
        text: d.text,
        track: d.track,
        isSupportData: false,
      })),
    );
    toast.success(`${drafts.length} registros salvos`);
    setOpen(false);
    setStep("texto");
    setText("");
    setDrafts([]);
  }

  const example =
    "Hoje a Alice recortou sozinha pela primeira vez, seguindo a linha do desenho. O Miguel chorou na chegada pela terceira vez na semana. No parque, o Théo empurrou um colega; conversei com os dois.";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? <Button>
          <Mic className="size-4" aria-hidden />
          Novo relato
        </Button>}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Novo relato da professora</DialogTitle>
          <DialogDescription>
            Nesta demonstração, digite ou cole o texto do áudio. O sistema identifica os nomes dos
            alunos da turma, separa um registro por criança e sugere a trilha. Nada é salvo sem a sua
            confirmação.
          </DialogDescription>
        </DialogHeader>

        {step === "texto" ? (
          <div className="space-y-4">
            <div>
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
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium" htmlFor="texto-relato">
                Transcrição do áudio
              </label>
              <Textarea
                id="texto-relato"
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={example}
              />
              <Button variant="link" size="sm"
                type="button"
                className="focus-calm mt-2 text-xs font-semibold text-primary"
                onClick={() => setText(example)}
              >
                Usar um exemplo de relato
              </Button>
            </div>
            <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground">
              Escreva apenas fatos observados. Evite rótulos, suspeitas ou diagnósticos.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Encontrei {drafts.length} criança(s) no relato. Revise a trilha sugerida antes de
              salvar.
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
                        prev.map((p, idx) => (idx === i ? { ...p, track: v as TrackId } : p)),
                      )
                    }
                  >
                    <SelectTrigger className="w-[220px] bg-card" aria-label={`Trilha de ${d.name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRACKS.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
            <p className="rounded-xl bg-surface p-3 text-xs text-muted-foreground">
              Quando um registro envolve duas crianças, cada família vê apenas o próprio filho, sem o
              nome do outro.
            </p>
          </div>
        )}

        <DialogFooter>
          {step === "texto" ? (
            <Button onClick={analyze} disabled={!text.trim() || !klassId}>
              Separar por aluno
            </Button>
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
