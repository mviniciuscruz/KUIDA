import { createFileRoute } from "@tanstack/react-router";
import { KuidaLogo } from "@/components/KuidaLogo";
import { UserMenu } from "@/components/UserMenu";
import { HELP_CONTACTS, VOO_DEMO_SAFETY, VOO_TAGLINE, VOO_TRUST } from "@/data/voo";

export const Route = createFileRoute("/voo")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pouso — Kuida Voo" },
      { name: "description", content: "Pouso: o espaço do aluno do ensino médio no Kuida Voo. Demonstração com dados fictícios." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Pouso — Kuida Voo" },
      { property: "og:description", content: "O ninho continua aqui. Agora o voo é seu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PousoPage,
});

function PousoPage() {
  return (
    <div className="min-h-screen bg-background">
      <div role="note" className="bg-attention-soft px-4 py-3 text-sm font-medium text-attention-foreground">
        <p>{VOO_DEMO_SAFETY}</p>
        <p className="mt-2 flex flex-wrap gap-2">
          {HELP_CONTACTS.map((c) => (
            <a key={c.number} href={`tel:${c.number}`} className="focus-calm inline-flex min-h-11 items-center rounded-full bg-card px-4 font-semibold text-foreground underline underline-offset-4">
              Ligar {c.number} ({c.name})
            </a>
          ))}
        </p>
      </div>
      <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3">
        <KuidaLogo size="sm" />
        <div className="ml-auto"><UserMenu /></div>
      </header>
      <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 pb-16 pt-6">
        <div>
          <h1 className="text-2xl font-semibold text-primary">Pouso</h1>
          <p className="text-sm text-muted-foreground">{VOO_TAGLINE}</p>
        </div>
        <section className="card-calm p-5" aria-labelledby="combinado">
          <h2 id="combinado" className="text-lg font-semibold">Combinado de confiança</h2>
          <p className="mt-2 text-sm">{VOO_TRUST}</p>
        </section>
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
          As outras partes do Pouso ainda estão sendo montadas nesta demonstração.
        </p>
      </main>
    </div>
  );
}
