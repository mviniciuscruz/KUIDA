import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { HELP_ARTICLES } from "@/data/ajuda";

export const Route = createFileRoute("/ajuda")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Central de ajuda — Kuida" },
      { name: "description", content: "Passo a passo das funções do Kuida: áudio da turma, campos de experiência, mapa da turma, parecer com origem, mini-histórias e uso sem internet." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Central de ajuda — Kuida" },
      { property: "og:description", content: "Passo a passo das funções do Kuida para a equipe da escola." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AjudaPage,
});

function AjudaPage() {
  const groups = [...new Set(HELP_ARTICLES.map((a) => a.group))];
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Central de ajuda" description="Passo a passo curto de cada função. Toque no título para abrir." />
      {groups.map((g) => (
        <section key={g} className="mb-6" aria-label={g}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{g}</h2>
          <div className="space-y-2">
            {HELP_ARTICLES.filter((a) => a.group === g).map((a) => (
              <details key={a.id} id={a.id} className="card-calm p-4">
                <summary className="focus-calm cursor-pointer text-base font-semibold">{a.title}</summary>
                <p className="mt-2 text-xs text-muted-foreground">Para: {a.forWhom}</p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
                  {a.steps.map((s) => <li key={s}>{s}</li>)}
                </ol>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
