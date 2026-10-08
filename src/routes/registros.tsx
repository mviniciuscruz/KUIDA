import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Mic, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  saveRecords,
  splitReport,
  useAppState,
  visibleClasses,
  visibleStudents,
} from "@/data/store";
import { TRACKS, type TrackId } from "@/data/types";

export const Route = createFileRoute("/registros")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Registros — Kuida" },
      {
        name: "description",
        content:
          "Caixa de entrada dos relatos das professoras: o texto do áudio é dividido em um registro por aluno, com trilha sugerida e confirmação antes de salvar.",
      },
      { property: "og:title", content: "Registros — Kuida" },
      {
        property: "og:description",
        content: "Relatos das professoras organizados por aluno, com confirmação humana.",
      },
    ],
  }),
  component: RegistrosPage,
});

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

function RegistrosPage() {
  const state = useAppState();
  const classes = visibleClasses(state);
  const [klassFilter, setKlassFilter] = useState("todas");
  const studentIds = useMemo(() => new Set(visibleStudents(state).map((s) => s.id)), [state]);

  const records = useMemo(
    () =>
      state.db.records
        .filter((r) => studentIds.has(r.studentId))
        .filter((r) => (klassFilter === "todas" ? true : r.klassId === klassFilter))
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 60),
    [state, studentIds, klassFilter],
  );

  return (
    <div>
      <PageHeader
        title="Registros"
        description="Tudo que as professoras relataram, já separado por aluno e por trilha."
        action={<NewReportDialog />}
      />

      <div className="card-calm mb-5 flex flex-wrap items-center gap-3 p-4">
        <Select value={klassFilter} onValueChange={setKlassFilter}>
          <SelectTrigger className="w-[190px]" aria-label="Filtrar por turma">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as turmas</SelectItem>
            {classes.map((k) => (
              <SelectItem key={k.id} value={k.id}>
                {k.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          Mostrando os {records.length} registros mais recentes.
        </p>
      </div>

      {records.length === 0 ? (
        <EmptyState
          title="Nenhum relato por aqui ainda"
          description="Use o botão Novo relato para simular a transcrição de um áudio da professora."
          icon={<Mic className="size-6" aria-hidden />}
        />
      ) : (
        <ul className="card-calm divide-y divide-border">
          {records.map((r) => {
            const student = state.db.students.find((s) => s.id === r.studentId);
            const klass = state.db.classes.find((k) => k.id === r.klassId);
            return (
              <li key={r.id} className="flex flex-wrap items-start gap-3 p-4">
                <div className="w-full sm:w-56">
                  <p className="text-sm font-semibold">{student?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {klass?.name} · {formatDate(r.date)}
                  </p>
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  {TRACKS.find((t) => t.id === r.track)?.label}
                  {r.discipline ? ` · ${r.discipline}` : ""}
                </span>
                <p className="min-w-[200px] flex-1 text-sm">{r.text}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NewReportDialog() {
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
    const klass = classes.find((k) => k.id === klassId)!;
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
        <Button>
          <Mic className="size-4" aria-hidden />
          Novo relato
        </Button>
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
              <button
                type="button"
                className="focus-calm mt-2 text-xs font-semibold text-primary"
                onClick={() => setText(example)}
              >
                Usar um exemplo de relato
              </button>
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
