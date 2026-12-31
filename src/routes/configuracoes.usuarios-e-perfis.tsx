import { Link, createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { ROLE_ICON } from "@/components/people/roles";
import { Section, settingsHead } from "@/components/settings/Section";
import { Button } from "@/components/ui/button";
import { PERMISSION_ROLES } from "@/data/permissoes";
import { can, canOpen, useAppState } from "@/data/store";
import { ROLE_LABEL, type Role } from "@/data/types";

export const Route = createFileRoute("/configuracoes/usuarios-e-perfis")({
  staticData: { sitemap: true },
  head: settingsHead("Usuários e perfis", "O que cada perfil faz no Kuida e quem tem cada um."),
  component: ProfilesSettings,
});

const ROLE_ACCESS: Record<Role, string> = {
  direcao: "Vê tudo, inclusive o radar de rematrícula. Aprova resumos, assina pareceres e define as permissões.",
  coordenacao: "Vê todas as turmas e o radar. Aprova resumos, encerra alertas e assina pareceres.",
  professora: "Vê apenas as próprias turmas. Registra relatos. Não vê o radar de rematrícula.",
  psicologa: "Vê e registra o caderno de avaliação, com sigilo. Não vê o radar de rematrícula.",
  responsavel: "Vê só o Portal da Família, com o que a escola aprovou e liberou sobre os próprios filhos.",
  aluno: "Só no ensino médio: abre apenas o Pouso, o espaço dele no Kuida Voo. Não vê nenhuma tela da escola.",
};

function ProfilesSettings() {
  const state = useAppState();
  const people = state.db.people.filter((p) => p.active);
  return (
    <div>
      <PageHeader title="Usuários e perfis" description="A mesma pessoa pode ter vários perfis; vale a soma do que cada um permite." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Perfis de acesso" description="Resumo do padrão de cada perfil.">
          <ul className="space-y-4 text-sm">
            {PERMISSION_ROLES.map((r) => {
              const Icon = ROLE_ICON[r];
              const names = people.filter((p) => p.roles.includes(r)).map((p) => p.name);
              return (
                <li key={r} className="flex gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block font-medium">{ROLE_LABEL[r]}</span>
                    <span className="block text-muted-foreground">{ROLE_ACCESS[r]}</span>
                    {r !== "responsavel" && names.length > 0 && <span className="mt-0.5 block text-xs text-muted-foreground">{names.join(", ")}</span>}
                    {r === "responsavel" && <span className="mt-0.5 block text-xs text-muted-foreground">{names.length} {names.length === 1 ? "responsável com acesso" : "responsáveis com acesso"}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Onde ajustar" description="O cadastro de pessoas e a matriz de permissões ficam em telas próprias.">
          <div className="flex flex-wrap gap-2">
            {canOpen("/pessoas", state) && (
              <Button asChild variant="outline" className="min-h-11"><Link to="/pessoas">Pessoas da escola e convites</Link></Button>
            )}
            {can("permissoes", "ver", state) && (
              <Button asChild variant="outline" className="min-h-11"><Link to="/configuracoes/permissoes">Permissões por perfil</Link></Button>
            )}
          </div>
          {!canOpen("/pessoas", state) && !can("permissoes", "ver", state) && (
            <p className="text-sm text-muted-foreground">Convites e permissões são cuidados pela direção e pela coordenação.</p>
          )}
        </Section>
      </div>
    </div>
  );
}
