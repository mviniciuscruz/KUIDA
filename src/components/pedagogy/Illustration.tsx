// Ilustrações simples do próprio Kuida para o portfólio da demonstração.
// Nunca foto de criança e nunca arquivo enviado: só estes desenhos, nas cores do tema.
import { cn } from "@/lib/utils";

const LABEL: Record<string, string> = {
  desenho: "Ilustração de um desenho com giz",
  pintura: "Ilustração de uma pintura com as mãos",
  massinha: "Ilustração de figuras de massinha",
  blocos: "Ilustração de uma torre de blocos",
};

export const ILLUSTRATION_LABEL = LABEL;

export function Illustration({ id, className }: { id: string; className?: string }) {
  const shapes: Record<string, React.ReactNode> = {
    desenho: (
      <>
        <rect x="14" y="14" width="92" height="62" rx="6" fill="var(--card)" stroke="var(--border)" />
        <circle cx="42" cy="38" r="9" fill="var(--honey)" />
        <path d="M24 66 L44 48 L60 62 L76 44 L98 66 Z" fill="var(--mint-foreground)" opacity="0.7" />
        <path d="M70 26 q8 -8 16 0" stroke="var(--primary)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>
    ),
    pintura: (
      <>
        <rect x="14" y="14" width="92" height="62" rx="6" fill="var(--card)" stroke="var(--border)" />
        <circle cx="40" cy="44" r="14" fill="var(--honey)" opacity="0.85" />
        <circle cx="62" cy="38" r="14" fill="var(--peach-foreground)" opacity="0.35" />
        <circle cx="80" cy="52" r="13" fill="var(--mint-foreground)" opacity="0.6" />
      </>
    ),
    massinha: (
      <>
        <rect x="14" y="60" width="92" height="12" rx="6" fill="var(--border)" />
        <circle cx="38" cy="48" r="13" fill="var(--honey)" />
        <rect x="56" y="38" width="20" height="24" rx="8" fill="var(--mint-foreground)" opacity="0.7" />
        <path d="M84 62 l10 -22 l10 22 z" fill="var(--primary)" opacity="0.6" />
      </>
    ),
    blocos: (
      <>
        <rect x="26" y="52" width="24" height="24" rx="3" fill="var(--honey)" />
        <rect x="50" y="52" width="24" height="24" rx="3" fill="var(--mint-foreground)" opacity="0.7" />
        <rect x="38" y="28" width="24" height="24" rx="3" fill="var(--primary)" opacity="0.6" />
        <rect x="74" y="52" width="20" height="24" rx="3" fill="var(--peach-foreground)" opacity="0.35" />
      </>
    ),
  };
  return (
    <svg viewBox="0 0 120 90" role="img" aria-label={LABEL[id] ?? "Ilustração"} className={cn("h-24 w-32 shrink-0 rounded-xl bg-mint", className)}>
      {shapes[id] ?? shapes["desenho"]}
    </svg>
  );
}
