import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { SETTINGS_SECTIONS } from "@/components/settings/sections";
import { can, useAppState } from "@/data/store";

export const Route = createFileRoute("/configuracoes/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Configurações — Kuida" },
      { name: "description", content: "Dados da escola, turmas, usuários, permissões, perguntas de recorrência, integrações e comunicação com famílias." },
      { property: "og:title", content: "Configurações — Kuida" },
      { property: "og:description", content: "Ajuste o Kuida ao jeito da sua escola." },
    ],
  }),
  component: SettingsIndex,
});

function SettingsIndex() {
  const state = useAppState();
  const sections = SETTINGS_SECTIONS.filter((x) => can(x.module, "ver", state));
  return (
    <div>
      <PageHeader title="Configurações" description="Ajuste o Kuida ao jeito da sua escola. Escolha um assunto." />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((x) => (
          <li key={x.to}>
            <Link to={x.to} className="focus-calm flex h-full min-h-24 items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:bg-surface">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <x.icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{x.label}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{x.description}</span>
              </span>
              <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
