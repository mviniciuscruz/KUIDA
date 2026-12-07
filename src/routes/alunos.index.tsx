import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, HeartHandshake, ChevronRight, Mic } from "lucide-react";
import { NewReportDialog } from "@/components/NewReportDialog";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { DailyNoteEnvelope } from "@/components/notes/DailyNotes";
import { InclusionBadges } from "@/components/inclusion/InclusionBadges";
import { ClassEmergencyCards } from "@/components/inclusion/EmergencyCard";
import { SituationBadge } from "@/components/SituationBadge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { canSeeSupport, studentSituation, useAppState, visibleClasses, visibleStudents } from "@/data/store";
import { TRACKS } from "@/data/types";

export const Route = createFileRoute("/alunos/")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { turma?: string } => ({
    turma: typeof search.turma === "string" ? search.turma : undefined,
  }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Alunos — Kuida" },
      {
        name: "description",
        content:
          "Busque alunos por nome e veja a situação do mês em cada trilha: aprendizagem, emocional, comportamental, social e casa.",
      },
      { property: "og:title", content: "Alunos — Kuida" },
      {
        property: "og:description",
        content: "Situação do mês de cada aluno nas cinco trilhas de acompanhamento.",
      },
    ],
  }),
  component: AlunosPage,
});

const MONTH = "2026-10";

function AlunosPage() {
  const state = useAppState();
  const { turma } = Route.useSearch();
  const classes = visibleClasses(state);
  const [q, setQ] = useState("");
  const [klassId, setKlassId] = useState(turma ?? "todas");
  const [onlySupport, setOnlySupport] = useState("todos");

  const students = useMemo(() => {
    const base = visibleStudents(state);
    return base
      .filter((s) => (klassId === "todas" ? true : s.klassId === klassId))
      .filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()))
      .filter((s) =>
        onlySupport === "apoio" ? canSeeSupport(state, s) : onlySupport === "sem" ? !s.support : true,
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [state, klassId, q, onlySupport]);

  return (
    <div>
      <PageHeader
        title="Alunos"
        description="Cada criança é acompanhada em relação a ela mesma ao longo do tempo."
      />

      <div className="card-calm mb-5 flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome do aluno"
            aria-label="Buscar aluno por nome"
            className="pl-9"
          />
        </div>
        <Select value={klassId} onValueChange={setKlassId}>
          <SelectTrigger className="w-[170px]" aria-label="Filtrar por turma">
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
        <Select value={onlySupport} onValueChange={setOnlySupport}>
          <SelectTrigger className="w-[190px]" aria-label="Filtrar por perfil de apoio">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os alunos</SelectItem>
            <SelectItem value="apoio">Com perfil de apoio</SelectItem>
            <SelectItem value="sem">Sem perfil de apoio</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {klassId !== "todas" && <ClassEmergencyCards klassId={klassId} />}
      {students.length === 0 ? (
        <EmptyState
          title="Nenhum aluno encontrado"
          description="Tente outro nome ou limpe os filtros de turma e perfil de apoio."
        />
      ) : (
        <ul className="grid gap-3">
          {students.map((s) => {
            const klass = state.db.classes.find((k) => k.id === s.klassId);
            return (
              <li key={s.id} className="flex items-center gap-2">
                <Link
                  to="/alunos/$id"
                  params={{ id: s.id }}
                  className="focus-calm card-calm flex min-w-0 flex-1 flex-col gap-3 p-4 transition-shadow hover:shadow-raised sm:flex-row sm:items-center"
                >
                  <div className="min-w-[200px] sm:w-56">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {klass?.name} · Responsável: {s.guardianName}
                    </p>
                    <InclusionBadges studentId={s.id} className="mt-1.5" />
                    {canSeeSupport(state, s) && !state.db.inclusionPlans.some((p) => p.studentId === s.id) && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                        <HeartHandshake className="size-3" aria-hidden />
                        Perfil de apoio
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-wrap gap-2">
                    {TRACKS.map((t) => {
                      const sit = studentSituation(state, s.id, t.id, MONTH);
                      return (
                        <div key={t.id} className="min-w-[120px]">
                          <p className="text-[11px] font-medium text-muted-foreground">{t.label}</p>
                          {sit ? (
                            <SituationBadge size="sm" situation={sit} className="mt-1" />
                          ) : (
                            <p className="mt-1 text-[11px] text-muted-foreground">Sem registro</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <ChevronRight className="hidden size-5 shrink-0 text-muted-foreground sm:block" aria-hidden />
                </Link>
                <NewReportDialog
                  student={s}
                  startWith="audio"
                  trigger={
                    <Button className="min-h-12 shrink-0 flex-col gap-0.5 px-3 text-[11px] sm:flex-row sm:gap-2 sm:text-sm" aria-label={`Gravar relato sobre ${s.name}`}>
                      <Mic className="size-5 sm:size-4" aria-hidden />
                      Gravar
                    </Button>
                  }
                />
                <DailyNoteEnvelope studentId={s.id} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
