import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Handshake } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { MeetingStatusBadge } from "@/components/meeting/MeetingStatusBadge";
import { ScheduleMeetingDialog } from "@/components/meeting/ScheduleMeetingDialog";
import { canScheduleMeeting, formatDayTime } from "@/data/meetings";
import { getVisibleMeetings, useAppState } from "@/data/store";
import { MEETING_MODE_LABEL } from "@/data/types";

export const Route = createFileRoute("/reunioes/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Reuniões com a família — Kuida" },
      {
        name: "description",
        content:
          "Reuniões da escola com os responsáveis: consentimento para gravar, ata revisada pela coordenação e assinatura de todos.",
      },
      { property: "og:title", content: "Reuniões com a família — Kuida" },
      {
        property: "og:description",
        content: "Do agendamento à ata assinada, com o consentimento dos responsáveis em cada etapa.",
      },
    ],
  }),
  component: ReunioesPage,
});

function ReunioesPage() {
  const state = useAppState();

  if (!canScheduleMeeting(state)) {
    return (
      <div>
        <PageHeader title="Reuniões com a família" />
        <EmptyState
          icon={<Handshake className="size-6" aria-hidden />}
          title="As reuniões ficam com quem as conduz"
          description="Só a direção, a coordenação e a professora que conduziu a reunião veem esta página."
        />
      </div>
    );
  }

  const meetings = getVisibleMeetings(state);
  const student = (id: string) => state.db.students.find((s) => s.id === id);

  return (
    <div>
      <PageHeader
        title="Reuniões com a família"
        description={
          state.role === "professora"
            ? "As reuniões que você conduziu. A gravação só acontece com o sim de todos os responsáveis."
            : "Todas as reuniões da escola. A gravação só acontece com o sim de todos os responsáveis."
        }
        action={<ScheduleMeetingDialog />}
      />

      {meetings.length === 0 ? (
        <EmptyState
          icon={<Handshake className="size-6" aria-hidden />}
          title="Nenhuma reunião por aqui ainda"
          description="Agende a primeira para pedir o consentimento dos responsáveis."
        />
      ) : (
        <ul className="space-y-3">
          {meetings.map((m) => (
            <li key={m.id}>
              <Link
                to="/reunioes/$id"
                params={{ id: m.id }}
                className="card-calm focus-calm grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition-colors hover:bg-secondary/40"
              >
                <div className="min-w-0 space-y-1.5">
                  <p className="truncate font-semibold">{student(m.studentId)?.name ?? "Aluno"}</p>
                  <p className="text-sm text-foreground/90">{m.subject}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDayTime(m.scheduledAt)} · {MEETING_MODE_LABEL[m.mode]}
                  </p>
                  <MeetingStatusBadge status={m.status} />
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
