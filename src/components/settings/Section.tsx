import type { ReactNode } from "react";

/** Bloco de uma tela de Configurações. */
export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mb-4 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

/** Aviso de que o perfil em uso só consulta esta tela. */
export function ReadOnlyNotice() {
  return (
    <p className="mb-4 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
      Seu perfil pode consultar esta tela, mas não alterar. Quem define isso é a direção, em Configurações &gt; Permissões.
    </p>
  );
}

export function settingsHead(title: string, description: string) {
  return () => ({
    meta: [
      { title: `${title} — Configurações — Kuida` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — Configurações — Kuida` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  });
}
