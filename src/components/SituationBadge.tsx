import { ArrowUpRight, Minus, AlertTriangle } from "lucide-react";
import { SITUATION_LABEL, type Situation } from "@/data/types";
import { cn } from "@/lib/utils";

const STYLES: Record<Situation, string> = {
  avancou: "bg-advanced-soft text-advanced-foreground border-advanced/30",
  estavel: "bg-steady-soft text-steady-foreground border-steady/30",
  atencao: "bg-attention-soft text-attention-foreground border-attention/40",
};

const ICONS: Record<Situation, typeof Minus> = {
  avancou: ArrowUpRight,
  estavel: Minus,
  atencao: AlertTriangle,
};

export function SituationBadge({
  situation,
  className,
  size = "md",
  label,
}: {
  situation: Situation;
  className?: string;
  size?: "sm" | "md";
  /** texto no lugar do padrão (o Portal da Família usa palavras mais simples) */
  label?: string;
}) {
  const Icon = ICONS[situation];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        STYLES[situation],
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {label ?? SITUATION_LABEL[situation]}
    </span>
  );
}
