import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { scheduleMeeting, useAppState, visibleStudents } from "@/data/store";
import { MEETING_MODE_LABEL, type MeetingMode } from "@/data/types";

type Guardian = { name: string; whatsapp: string; email: string };
const EMPTY: Guardian = { name: "", whatsapp: "", email: "" };

/** `preset` abre o agendamento já com o aluno e o assunto (ex.: revisão do plano de inclusão). */
export function ScheduleMeetingDialog({ preset, triggerLabel }: { preset?: { studentId: string; subject: string }; triggerLabel?: string } = {}) {
  const state = useAppState();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [studentId, setStudentId] = useState(preset?.studentId ?? "");
  const [subject, setSubject] = useState(preset?.subject ?? "");
  const [when, setWhen] = useState("");
  const [mode, setMode] = useState<MeetingMode>("presencial");
  const [guardians, setGuardians] = useState<Guardian[]>([{ ...EMPTY }]);
  const [error, setError] = useState("");

  const students = [...visibleStudents(state)].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const klassName = (id: string) => state.db.classes.find((k) => k.id === id)?.name ?? "";

  const reset = () => {
    setStudentId(preset?.studentId ?? "");
    setSubject(preset?.subject ?? "");
    setWhen("");
    setMode("presencial");
    setGuardians([{ ...EMPTY }]);
    setError("");
  };

  const pickStudent = (id: string) => {
    setStudentId(id);
    const guardian = students.find((s) => s.id === id)?.guardianName ?? "";
    setGuardians((list) => list.map((g, i) => (i === 0 && !g.whatsapp && !g.email ? { ...g, name: guardian } : g)));
  };

  const setGuardian = (i: number, patch: Partial<Guardian>) =>
    setGuardians((list) => list.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  const save = () => {
    try {
      const id = scheduleMeeting({ studentId, subject, scheduledAt: when, mode, guardians });
      toast.success("Reunião agendada. O pedido de consentimento foi enviado aos responsáveis.");
      setOpen(false);
      reset();
      void navigate({ to: "/reunioes/$id", params: { id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível agendar a reunião.");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
        else if (preset) pickStudent(preset.studentId);
      }}
    >
      <DialogTrigger asChild>
        <Button className="min-h-11">
          <CalendarPlus className="size-4" aria-hidden />
          {triggerLabel ?? "Agendar reunião"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Agendar reunião</DialogTitle>
          <DialogDescription>
            Ao salvar, os responsáveis recebem o pedido para gravar a reunião. Ela só é gravada se
            todos disserem sim.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reuniao-aluno">Aluno</Label>
            <Select value={studentId} onValueChange={pickStudent}>
              <SelectTrigger id="reuniao-aluno" className="min-h-11 w-full">
                <SelectValue placeholder="Escolha o aluno" />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} · {klassName(s.klassId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reuniao-assunto">Assunto</Label>
            <Input
              id="reuniao-assunto"
              className="min-h-11"
              value={subject}
              maxLength={120}
              placeholder="Ex.: adaptação à rotina da tarde"
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="reuniao-quando">Data e hora</Label>
              <Input
                id="reuniao-quando"
                type="datetime-local"
                className="min-h-11"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reuniao-formato">Formato</Label>
              <Select value={mode} onValueChange={(v) => setMode(v as MeetingMode)}>
                <SelectTrigger id="reuniao-formato" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(MEETING_MODE_LABEL) as MeetingMode[]).map((m) => (
                    <SelectItem key={m} value={m}>
                      {MEETING_MODE_LABEL[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Responsáveis</legend>
            <p className="text-xs text-muted-foreground">
              Pelo menos um precisa ter WhatsApp ou e-mail para receber o pedido.
            </p>
            {guardians.map((g, i) => (
              <div key={i} className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">Responsável {i + 1}</p>
                  {guardians.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={`Remover responsável ${i + 1}`}
                      onClick={() => setGuardians((list) => list.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`resp-nome-${i}`}>Nome</Label>
                  <Input
                    id={`resp-nome-${i}`}
                    className="min-h-11"
                    value={g.name}
                    onChange={(e) => setGuardian(i, { name: e.target.value })}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`resp-whats-${i}`}>WhatsApp</Label>
                    <Input
                      id={`resp-whats-${i}`}
                      type="tel"
                      className="min-h-11"
                      value={g.whatsapp}
                      placeholder="(19) 90000-0000"
                      onChange={(e) => setGuardian(i, { whatsapp: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`resp-email-${i}`}>E-mail</Label>
                    <Input
                      id={`resp-email-${i}`}
                      type="email"
                      className="min-h-11"
                      value={g.email}
                      onChange={(e) => setGuardian(i, { email: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            ))}
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setGuardians((list) => [...list, { ...EMPTY }])}
            >
              <Plus className="size-4" aria-hidden />
              responsável
            </Button>
          </fieldset>

          {error && (
            <p role="alert" className="rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button className="min-h-11" onClick={save}>
            Salvar e pedir consentimento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
