import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { settingsHead } from "@/components/settings/Section";
import { ClassesRegistry } from "@/components/registry/Classes";

export const Route = createFileRoute("/configuracoes/turmas-e-alunos")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { turma?: string; q?: string } => ({ ...(typeof s["turma"] === "string" ? {turma:s["turma"]} : {}), ...(typeof s["q"] === "string" ? {q:s["q"]} : {}) }),
  head: settingsHead("Turmas e alunos", "Cadastro de alunos, pessoas ligadas, turmas editáveis e importação de planilhas."),
  component: ClassesSettings,
});
function ClassesSettings() {
  const {turma,q}=Route.useSearch(); const navigate=Route.useNavigate();
  return <div><PageHeader title="Turmas e alunos" description="Cadastro, responsáveis e turmas. Só dados fictícios nesta demonstração."/><ClassesRegistry klassId={turma??""} search={q??""} onClass={(v)=>void navigate({to:".",search:(old)=>({...old,turma:v}),replace:true})} onSearch={(v)=>void navigate({to:".",search:(old)=>({...old,q:v}),replace:true})}/></div>;
}
