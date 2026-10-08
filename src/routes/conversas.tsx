import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Bot, MessageCircle, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { escalateConversation, useAppState, visibleStudents } from "@/data/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/conversas")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Conversas com famílias — Kuida" },
      {
        name: "description",
        content:
          "Simulação do assistente virtual no WhatsApp: responde só com conteúdo aprovado e encaminha para a coordenação.",
      },
      { property: "og:title", content: "Conversas com famílias — Kuida" },
      {
        property: "og:description",
        content: "O assistente se identifica, usa apenas conteúdo aprovado e chama uma pessoa quando precisa.",
      },
    ],
  }),
  component: ConversasPage,
});

function ConversasPage() {
  const state = useAppState();
  const ids = new Set(visibleStudents(state).map((s) => s.id));
  const convs = state.db.conversations.filter((c) => ids.has(c.studentId));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = convs.find((c) => c.id === selectedId) ?? convs[0];
  const student = (id: string) => state.db.students.find((s) => s.id === id);

  return (
    <div>
      <PageHeader
        title="Conversas"
        description="Visualização simulada do assistente virtual no WhatsApp com as famílias."
      />

      <div className="mb-6 flex gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          O assistente sempre se apresenta como assistente virtual e responde apenas com conteúdo
          aprovado pela coordenação. Qualquer pedido fora disso vai para uma pessoa.
        </p>
      </div>

      {convs.length === 0 || !selected ? (
        <EmptyState icon={<MessageCircle className="size-6" aria-hidden />} title="Nenhuma conversa" description="As conversas com as famílias das suas turmas aparecem aqui." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <ul className="flex max-h-[600px] flex-col gap-1 overflow-y-auto rounded-xl border border-border bg-card p-2">
            {convs.map((c) => {
              const st = student(c.studentId);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "focus-calm w-full rounded-lg px-3 py-2 text-left text-sm",
                      c.id === selected.id ? "bg-secondary" : "hover:bg-muted",
                    )}
                  >
                    <span className="block font-medium">{st?.guardianName}</span>
                    <span className="flex items-center justify-between text-xs text-muted-foreground">
                      Família de {st?.name.split(" ")[0]}
                      {c.escalated && <span>• Com a coordenação</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <section className="flex flex-col rounded-xl border border-border bg-card">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
              <div>
                <h2 className="font-semibold">{student(selected.studentId)?.guardianName}</h2>
                <p className="text-xs text-muted-foreground">Responsável por {student(selected.studentId)?.name}</p>
              </div>
              {selected.escalated ? (
                <Badge variant="secondary">Encaminhada para a coordenação</Badge>
              ) : (
                <Button
                  size="sm"
                  onClick={() => {
                    escalateConversation(selected.id);
                    toast.success("Conversa encaminhada para a coordenação");
                  }}
                >
                  Encaminhar para a coordenação
                </Button>
              )}
            </header>
            <div className="flex flex-col gap-3 bg-muted/40 p-4">
              {selected.messages.map((m) => {
                const bot = m.from === "assistente";
                return (
                  <div key={m.id} className={cn("flex max-w-[85%] flex-col gap-1", bot ? "self-start" : "self-end items-end")}>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {bot ? <Bot className="size-3" aria-hidden /> : <UserRound className="size-3" aria-hidden />}
                      {bot ? "Assistente virtual" : "Família"} · {m.at.slice(11)}
                    </span>
                    <p className={cn("rounded-2xl px-4 py-2 text-sm", bot ? "bg-card border border-border" : "bg-primary text-primary-foreground")}>
                      {m.text}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="border-t border-border p-3 text-center text-xs text-muted-foreground">
              Simulação — nenhuma mensagem é enviada de verdade.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
