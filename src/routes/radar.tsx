import { createFileRoute, Link } from "@tanstack/react-router";
import { HeartHandshake, Info, Lock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { canSeeRetention, setRetentionStatus, useAppState, visibleStudents } from "@/data/store";
import type { RetentionItem } from "@/data/types";

export const Route = createFileRoute("/radar")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Radar de rematrícula — Kuida" },
      {
        name: "description",
        content:
          "Famílias que merecem atenção, com os sinais observados e a ação sugerida. Sem dados financeiros e sem ranking de crianças.",
      },
      { property: "og:title", content: "Radar de rematrícula — Kuida" },
      {
        property: "og:description",
        content: "Sinais pedagógicos e de relacionamento que ajudam a direção a cuidar das famílias.",
      },
    ],
  }),
  component: RadarPage,
});

const STATUS_LABEL: Record<RetentionItem["status"], string> = {
  atencao: "Em atenção",
  acompanhando: "Acompanhando",
  resolvido: "Resolvido",
};

function RadarPage() {
  const state = useAppState();

  if (!canSeeRetention(state)) {
    return (
      <EmptyState
        icon={<Lock className="size-6" aria-hidden />}
        title="Área da direção e coordenação"
        description="O radar de rematrícula é visível apenas para Direção e Coordenação."
      />
    );
  }

  const ids = new Set(visibleStudents(state).map((s) => s.id));
  const nameOf = (id: string) => state.db.students.find((s) => s.id === id);
  // ordem alfabética: o radar não ranqueia crianças
  const items = state.db.retention
    .filter((r) => ids.has(r.studentId))
    .sort((a, b) => (nameOf(a.studentId)?.name ?? "").localeCompare(nameOf(b.studentId)?.name ?? ""));
  const active = items.filter((r) => r.status !== "resolvido");
  const resolved = items.filter((r) => r.status === "resolvido");

  return (
    <div>
      <PageHeader
        title="Radar de rematrícula"
        description="Famílias que podem precisar de uma conversa. Listadas em ordem alfabética — não há pontuação nem ranking."
      />

      <div className="mb-6 flex gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          Os sinais vêm apenas de registros pedagógicos, ocorrências, leitura dos resumos e faltas.
          Nenhum dado financeiro é usado. A decisão sobre o que fazer é sempre de uma pessoa.
        </p>
      </div>

      {active.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake className="size-6" aria-hidden />}
          title="Nenhuma família em atenção"
          description="Quando surgirem sinais, eles aparecem aqui com a ação sugerida."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.map((r) => (
            <RadarCard key={r.id} item={r} studentName={nameOf(r.studentId)?.name ?? ""} guardian={nameOf(r.studentId)?.guardianName ?? ""} />
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold">Resolvidos</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {resolved.map((r) => (
              <RadarCard key={r.id} item={r} studentName={nameOf(r.studentId)?.name ?? ""} guardian={nameOf(r.studentId)?.guardianName ?? ""} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function RadarCard({ item, studentName, guardian }: { item: RetentionItem; studentName: string; guardian: string }) {
  return (
    <article className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Família de {studentName}</h3>
          <p className="text-sm text-muted-foreground">Responsável: {guardian}</p>
        </div>
        <Badge variant={item.status === "atencao" ? "destructive" : "secondary"}>{STATUS_LABEL[item.status]}</Badge>
      </div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sinais observados</p>
      <ul className="mb-4 list-disc space-y-1 pl-5 text-sm">
        {item.signals.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ação sugerida</p>
      <p className="mb-4 text-sm">{item.suggestedAction}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/alunos/$id" params={{ id: item.studentId }}>Ver aluno</Link>
        </Button>
        {item.status === "atencao" && (
          <Button size="sm" variant="secondary" onClick={() => { setRetentionStatus(item.id, "acompanhando"); toast.success("Marcado como acompanhando"); }}>
            Estou acompanhando
          </Button>
        )}
        {item.status !== "resolvido" && (
          <Button size="sm" onClick={() => { setRetentionStatus(item.id, "resolvido"); toast.success("Marcado como resolvido"); }}>
            Marcar como resolvido
          </Button>
        )}
      </div>
    </article>
  );
}
