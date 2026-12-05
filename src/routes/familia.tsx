import { createFileRoute } from "@tanstack/react-router";
import { Construction } from "lucide-react";
import { initialsOf } from "@/components/people/roles";
import { currentPerson, useAppState } from "@/data/store";

export const Route = createFileRoute("/familia")({
  // área da família: mostra nomes de crianças, fica fora do sitemap
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Portal da Família — Kuida" },
      { name: "description", content: "Área dos responsáveis no Kuida, com o que a escola compartilha sobre cada criança." },
      { property: "og:title", content: "Portal da Família — Kuida" },
      { property: "og:description", content: "Área dos responsáveis no Kuida, com o que a escola compartilha sobre cada criança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FamilyPortal,
});

function FamilyPortal() {
  const state = useAppState();
  const person = currentPerson(state);
  const children = (person?.children ?? []).flatMap((c) => {
    const student = state.db.students.find((s) => s.id === c.studentId);
    if (!student) return [];
    const klass = state.db.classes.find((k) => k.id === student.klassId);
    return [{ id: student.id, name: student.name, klass: klass?.name ?? "", relation: c.relation }];
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold text-primary">Portal da Família</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {person ? `Olá, ${person.name.split(" ")[0]}. ` : ""}Aqui você vai acompanhar o que a escola compartilha sobre
          {children.length > 1 ? " cada criança" : " a criança"}.
        </p>
      </div>

      <div role="status" className="flex gap-3 rounded-xl border border-border bg-gradient-calm p-4 text-sm">
        <Construction className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p>
          <span className="font-semibold">Em construção.</span> O portal completo chega em breve. Por enquanto, veja as
          crianças ligadas à sua conta.
        </p>
      </div>

      <section aria-labelledby="criancas">
        <h2 id="criancas" className="mb-3 text-base font-semibold">
          {children.length > 1 ? "Suas crianças" : "Sua criança"}
        </h2>
        {children.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma criança ligada a esta conta. Fale com a escola.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {children.map((c) => (
              <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-border bg-card p-4">
                <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {initialsOf(c.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold">{c.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {c.klass} · você é {c.relation}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
