import { cn } from "@/lib/utils";

type KuidaLogoProps = {
  /** Background: auto follows the app theme; escura is for dark/colored surfaces. */
  variant?: "auto" | "clara" | "escura";
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function KuidaLogo({ variant = "auto", size = "md", className }: KuidaLogoProps) {
  return (
    <span className={cn("kuida-logo", `kuida-logo--${variant}`, `kuida-logo--${size}`, className)}>
      <svg viewBox="0 0 120 120" role="img" aria-label="Kuida" className="kuida-logo-symbol">
        <circle cx="60" cy="40" r="22" fill="var(--kuida-bird)" />
        <path d="M80 34 L94 40 L80 46 Z" fill="var(--kuida-beak)" />
        <circle cx="68" cy="35" r="3" fill="var(--kuida-ink)" />
        <path d="M12 54 A48 48 0 0 0 108 54 Z" fill="var(--kuida-logo-color)" />
        <path d="M30 72 Q60 86 90 72" fill="none" stroke="var(--kuida-logo-detail)" strokeOpacity="var(--kuida-logo-detail-opacity)" strokeWidth="4" strokeLinecap="round" />
        <path d="M42 87 Q60 94 78 87" fill="none" stroke="var(--kuida-logo-detail)" strokeOpacity="var(--kuida-logo-detail-opacity)" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <span className="kuida-logo-name" aria-hidden="true">kuida</span>
    </span>
  );
}