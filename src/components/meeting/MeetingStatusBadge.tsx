import {
  CalendarClock,
  CheckCircle2,
  CircleSlash,
  FileSearch,
  Hourglass,
  Loader,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import { MEETING_STATUS_LABEL, type MeetingStatus } from "@/data/types";
import { cn } from "@/lib/utils";

const WAIT = "bg-attention-soft text-attention-foreground border-attention/40";
const CALM = "bg-steady-soft text-steady-foreground border-steady/30";
const DONE = "bg-advanced-soft text-advanced-foreground border-advanced/30";

const LOOK: Record<MeetingStatus, { style: string; icon: LucideIcon }> = {
  agendada: { style: CALM, icon: CalendarClock },
  aguardando_consentimento: { style: WAIT, icon: Hourglass },
  pronta: { style: CALM, icon: CalendarClock },
  processando: { style: CALM, icon: Loader },
  ata_em_revisao: { style: WAIT, icon: FileSearch },
  ata_aprovada: { style: DONE, icon: CheckCircle2 },
  em_assinatura: { style: WAIT, icon: PenLine },
  assinada: { style: DONE, icon: CheckCircle2 },
  cancelada: { style: "bg-muted text-muted-foreground border-border", icon: CircleSlash },
};

/** Situação da reunião: sempre com ícone e texto, nunca só cor. */
export function MeetingStatusBadge({ status, className }: { status: MeetingStatus; className?: string }) {
  const { style, icon: Icon } = LOOK[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
        style,
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {MEETING_STATUS_LABEL[status]}
    </span>
  );
}

/** Selo das ações que, no produto real, são feitas por outra pessoa ou outro sistema. */
export function DemoTag() {
  return (
    <span className="inline-flex shrink-0 rounded-full bg-honey px-2 py-0.5 text-[11px] font-semibold text-honey-foreground">
      Demonstração
    </span>
  );
}
