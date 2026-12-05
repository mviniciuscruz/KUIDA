import { HeartPulse, Target } from "lucide-react";
import { getInclusionBadges, useAppState } from "@/data/store";

/**
 * Selos discretos da ficha e da lista de alunos. Dizem só que existe plano de inclusão e/ou
 * cuidado de saúde — nunca a condição da criança.
 */
export function InclusionBadges({ studentId, className = "" }: { studentId: string; className?: string }) {
  const state = useAppState();
  const badges = getInclusionBadges(studentId, state);
  if (!badges.plan && !badges.health) return null;
  const pill = "inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground";
  return (
    <span className={`inline-flex flex-wrap gap-1.5 ${className}`}>
      {badges.plan && (
        <span className={pill}>
          <Target className="size-3" aria-hidden />
          Plano de inclusão
        </span>
      )}
      {badges.health && (
        <span className={pill}>
          <HeartPulse className="size-3" aria-hidden />
          Cuidados de saúde
        </span>
      )}
    </span>
  );
}
