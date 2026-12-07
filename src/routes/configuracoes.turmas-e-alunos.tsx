import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { ReadOnlyNotice, Section, settingsHead } from "@/components/settings/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { canEditSettings, importStudentsCsv, useAppState } from "@/data/store";

export const Route = createFileRoute("/configuracoes/turmas-e-alunos")({
  staticData: { sitemap: true },
  head: settingsHead("Turmas e alunos", "Turmas, professoras de cada uma e importação de alunos por planilha."),
  component: ClassesSettings,
});

function ClassesSettings() {
  const state = useAppState();
  const { classes, teachers, students } = state.db;
  const [csv, setCsv] = useState("");
  const editable = canEditSettings(state);
  const teacherName = (id?: string) => teachers.find((t) => t.id === id)?.name ?? "—";

  return (
    <div>
      <PageHeader title="Turmas e alunos" description="As turmas da escola e a importação de alunos." />
      {!editable && <ReadOnlyNotice />}
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Turmas">
          <ul className="divide-y divide-border text-sm">
            {classes.map((k) => (
              <li key={k.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="font-medium">{k.name} <span className="font-normal text-muted-foreground">· {k.stage}, {k.ageRange}</span></span>
                <span className="text-muted-foreground">
                  {teacherName(k.teacherId)}
                  {k.assistantTeacherId ? ` e ${teacherName(k.assistantTeacherId)}` : ""} · {students.filter((s) => s.klassId === k.id).length} alunos
                </span>
              </li>
            ))}
          </ul>
        </Section>

        {editable && (
          <Section title="Importar alunos (CSV)" description="Uma linha por aluno: nome, turma, responsável. Ex.: Ana Souza, Infantil 4, Carla Souza">
            <Textarea rows={5} value={csv} aria-label="Linhas da planilha" onChange={(e) => setCsv(e.target.value)} placeholder={"nome,turma,responsavel\nAna Souza,Infantil 4,Carla Souza"} />
            <div className="mt-3 flex flex-wrap gap-2">
              <Input
                type="file"
                accept=".csv,text/csv"
                aria-label="Arquivo CSV"
                className="max-w-xs"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setCsv(await f.text());
                }}
              />
              <Button
                disabled={!csv.trim()}
                onClick={() => {
                  try {
                    const r = importStudentsCsv(csv);
                    if (r.added) toast.success(`${r.added} aluno(s) importado(s)`);
                    if (r.errors.length) toast.error(r.errors.slice(0, 3).join(" · "));
                    if (r.added) setCsv("");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Não foi possível importar.");
                  }
                }}
              >
                Importar
              </Button>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}
