import { useEffect, useRef, useState } from "react";
import { Keyboard, Mic, MicOff, RotateCcw, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_AUDIO_SECONDS } from "@/data/rounds";
import { cn } from "@/lib/utils";

export type RoundPayload = { kind: "audio"; durationSec: number } | { kind: "texto"; text: string };

type Phase = "idle" | "recording" | "recorded" | "blocked";

function clock(sec: number) {
  return `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}

const MIN_TEXT = 5;

/**
 * Gravador da rodada. O áudio fica só na memória do navegador (blob URL) para a
 * professora ouvir antes de enviar; a demonstração não guarda o arquivo.
 */
export function AudioRecorder({
  studentName,
  sendDisabledReason,
  onSend,
  maxSeconds = MAX_AUDIO_SECONDS,
  recordLabel,
  idleHint,
  writePrompt,
}: {
  studentName: string;
  /** limite da gravação em segundos (padrão: o da rodada) */
  maxSeconds?: number;
  /** rótulo do botão de gravar, quando não é um áudio da rodada */
  recordLabel?: string;
  /** texto embaixo do botão antes de gravar */
  idleHint?: string;
  /** pergunta do campo de texto, quando não há microfone */
  writePrompt?: string;
  /** quando preenchido, o envio fica desligado e o motivo aparece na tela */
  sendDisabledReason?: string;
  onSend: (payload: RoundPayload) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [blockedReason, setBlockedReason] = useState("");
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [announce, setAnnounce] = useState("");

  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const urlRef = useRef<string | null>(null);
  const discard = useRef(false);

  const stopTimer = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  };
  const releaseMic = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  const dropUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setUrl(null);
  };

  useEffect(() => {
    discard.current = false;
    return () => {
      discard.current = true;
      stopTimer();
      if (recorder.current?.state === "recording") recorder.current.stop();
      releaseMic();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  const block = (reason: string) => {
    setBlockedReason(reason);
    setPhase("blocked");
    setAnnounce(`${reason} Você pode escrever em vez de falar.`);
  };

  const stop = () => {
    stopTimer();
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      block("Este aparelho ou navegador não tem microfone disponível.");
      return;
    }
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      block(
        name === "NotFoundError" || name === "OverconstrainedError"
          ? "Não encontramos um microfone neste aparelho."
          : "O microfone não foi liberado para o Kuida.",
      );
      return;
    }
    if (discard.current) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    dropUrl();
    stream.current = media;
    chunks.current = [];
    const rec = new MediaRecorder(media);
    recorder.current = rec;
    rec.ondataavailable = (ev) => {
      if (ev.data.size) chunks.current.push(ev.data);
    };
    rec.onstop = () => {
      releaseMic();
      if (discard.current) return;
      const total = Math.min(
        maxSeconds,
        Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
      );
      const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
      urlRef.current = URL.createObjectURL(blob);
      setUrl(urlRef.current);
      setSeconds(total);
      setPhase("recorded");
      setAnnounce(`Gravação concluída, ${clock(total)}. Você pode ouvir, regravar ou enviar.`);
    };
    startedAt.current = Date.now();
    setSeconds(0);
    rec.start();
    setPhase("recording");
    setAnnounce(`Gravação iniciada. O limite é de ${Math.round(maxSeconds / 60)} minutos.`);
    timer.current = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt.current) / 1000;
      setSeconds(Math.min(maxSeconds, Math.floor(elapsed)));
      if (elapsed >= maxSeconds) stop();
    }, 250);
  };

  const redo = () => {
    dropUrl();
    setSeconds(0);
    setPhase("idle");
    setAnnounce("Gravação descartada. Pronto para gravar de novo.");
  };

  const sendNote = sendDisabledReason && (
    <p className="rounded-lg bg-secondary p-3 text-center text-sm text-secondary-foreground">
      {sendDisabledReason}
    </p>
  );

  if (writing) {
    const ok = text.trim().length >= MIN_TEXT;
    return (
      <div className="space-y-3">
        <Label htmlFor="rodada-texto" className="text-base">
          {writePrompt ?? `O que você viu ${studentName} fazer ou dizer?`}
        </Label>
        <Textarea
          id="rodada-texto"
          rows={5}
          value={text}
          maxLength={1000}
          className="text-base"
          onChange={(e) => setText(e.target.value)}
        />
        {sendNote}
        <Button
          size="lg"
          className="min-h-12 w-full text-base"
          disabled={!ok || !!sendDisabledReason}
          onClick={() => onSend({ kind: "texto", text })}
        >
          <Send className="size-5" aria-hidden />
          Enviar
        </Button>
        <Button
          variant="ghost"
          className="min-h-11 w-full"
          onClick={() => {
            setWriting(false);
            setPhase("idle");
          }}
        >
          <Mic className="size-4" aria-hidden />
          Tentar gravar áudio
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>

      {phase === "blocked" ? (
        <div className="w-full space-y-3">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-border bg-attention-soft p-4"
          >
            <MicOff className="mt-0.5 size-5 shrink-0 text-attention-foreground" aria-hidden />
            <div className="text-sm text-attention-foreground">
              <p className="font-semibold">{blockedReason}</p>
              <p className="mt-1">
                Libere o microfone nas permissões do navegador e tente de novo, ou escreva o que
                você observou.
              </p>
            </div>
          </div>
          <Button size="lg" className="min-h-12 w-full text-base" onClick={() => setWriting(true)}>
            <Keyboard className="size-5" aria-hidden />
            Escrever em vez de falar
          </Button>
          <Button variant="outline" className="min-h-11 w-full" onClick={start}>
            <Mic className="size-4" aria-hidden />
            Tentar o microfone de novo
          </Button>
        </div>
      ) : (
        <>
          <p
            className="font-display text-3xl font-semibold tabular-nums text-primary"
            role="timer"
            aria-live="off"
          >
            {clock(seconds)}
            <span className="text-base font-normal text-muted-foreground">
              {" "}
              / {clock(maxSeconds)}
            </span>
          </p>

          {phase !== "recorded" && (
            <>
              <button
                type="button"
                onClick={phase === "recording" ? stop : start}
                aria-pressed={phase === "recording"}
                aria-label={
                  phase === "recording" ? "Parar gravação" : (recordLabel ?? `Gravar áudio sobre ${studentName}`)
                }
                className={cn(
                  "focus-calm flex size-24 items-center justify-center rounded-full shadow-raised transition-transform active:scale-95",
                  phase === "recording"
                    ? "bg-destructive text-destructive-foreground motion-safe:animate-pulse"
                    : "bg-primary text-primary-foreground",
                )}
              >
                {phase === "recording" ? (
                  <Square className="size-9 fill-current" aria-hidden />
                ) : (
                  <Mic className="size-10" aria-hidden />
                )}
              </button>
              <p className="text-sm text-muted-foreground" aria-hidden>
                {phase === "recording"
                  ? "Gravando… toque para parar"
                  : (idleHint ?? "Toque para gravar (até 2 minutos)")}
              </p>
            </>
          )}

          {phase === "recorded" && url && (
            <div className="w-full space-y-3">
              <audio
                controls
                src={url}
                className="w-full"
                aria-label={`Ouvir a gravação sobre ${studentName}`}
              />
              {sendNote}
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" size="lg" className="min-h-12 text-base" onClick={redo}>
                  <RotateCcw className="size-5" aria-hidden />
                  Regravar
                </Button>
                <Button
                  size="lg"
                  className="min-h-12 text-base"
                  disabled={!!sendDisabledReason}
                  onClick={() => onSend({ kind: "audio", durationSec: seconds })}
                >
                  <Send className="size-5" aria-hidden />
                  Enviar
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
