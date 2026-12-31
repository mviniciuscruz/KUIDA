import { Bird, Brain, Building2, ClipboardCheck, GraduationCap, Heart, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABEL, type Role } from "@/data/types";

export const ROLE_ICON: Record<Role, LucideIcon> = {
  direcao: Building2,
  coordenacao: ClipboardCheck,
  professora: GraduationCap,
  psicologa: Brain,
  responsavel: Heart,
  aluno: Bird,
};

/** Perfis de uma pessoa, em etiquetas. */
export function RoleBadges({ roles }: { roles: Role[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {roles.map((r) => (
        <Badge key={r} variant={r === "responsavel" ? "outline" : "secondary"} className="font-medium">
          {ROLE_LABEL[r]}
        </Badge>
      ))}
    </span>
  );
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? ""}${parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : ""}`.toUpperCase();
}
