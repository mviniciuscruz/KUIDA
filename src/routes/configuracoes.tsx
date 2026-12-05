import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { AcademicSystemSection } from "@/components/academic/AcademicSystemSection";
import { RecurrenceQuestions } from "@/components/round/RecurrenceQuestions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { canChangeMoodOption } from "@/data/portal";
import { updateFamilySettings, importStudentsCsv, resetDemo, setShowMoodToFamily, updateSchool, useAppState } from "@/data/store";
import { ROLE_LABEL, type School } from "@/data/types";

export const Route = createFileRoute("/configuracoes")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Configurações — Kuida" },
      {
        name: "description",
        content: "Dados da escola, turmas, importação de alunos, horário de mensagens, plano individual e perfis de acesso.",
      },
      { property: "og:title", content: "Configurações — Kuida" },
      { property: "og:description", content: "Ajuste o Kuida ao jeito da sua escola." },
    ],
  }),
  component: ConfigPage,
});

const ROLE_ACCESS: Record<string, string> = {
  direcao: "Vê tudo, inclusive o radar de rematrícula. Aprova resumos e assina pareceres.",
  coordenacao: "Vê todas as turmas e o radar. Aprova resumos, encerra alertas e assina pareceres.",
  psicologa: "Vê e registra o caderno de avaliação, com sigilo. Não vê o radar de rematrícula.",
  professora: "Vê apenas as próprias turmas. Registra relatos. Não vê o radar de rematrícula.",
};

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mb-4 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

function ConfigPage() {
  const state = useAppState();
  const { school, classes, teachers, students } = state.db;
  const [form, setForm] = useState<School>(school);
  const [csv, setCsv] = useState("");
  const teacherName = (id?: string) => teachers.find((t) => t.id === id)?.name ?? "—";
  const editable = state.role !== "professora";
  const canFamily = state.role === "direcao" || state.role === "coordenacao";
  const fs = state.db.familyForm.settings;

  const save = (patch: Partial<School>) => {
    updateSchool(patch);
    toast.success("Configurações salvas");
  };

  return (
    <div>
      <PageHeader title="Configurações" description="Ajuste o Kuida ao jeito da sua escola." />
      {!editable && (
        <p className="mb-4 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Apenas Direção e Coordenação podem alterar as configurações.
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Dados da escola">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="nome">Nome</Label>
              <Input id="nome" value={form.name} disabled={!editable} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="cidade">Cidade</Label>
              <Input id="cidade" value={form.city} disabled={!editable} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="tel">Telefone</Label>
              <Input id="tel" value={form.phone} disabled={!editable} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <Button className="mt-4" disabled={!editable} onClick={() => save({ name: form.name, city: form.city, phone: form.phone })}>
            Salvar dados
          </Button>
        </Section>

        <Section title="Mensagens às professoras" description="O assistente só envia mensagens às professoras dentro desta janela.">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ini">Início</Label>
              <Input id="ini" type="time" value={form.messageWindowStart} disabled={!editable} onChange={(e) => setForm({ ...form, messageWindowStart: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="fim">Fim</Label>
              <Input id="fim" type="time" value={form.messageWindowEnd} disabled={!editable} onChange={(e) => setForm({ ...form, messageWindowEnd: e.target.value })} />
            </div>
          </div>
          <Button
            className="mt-4"
            disabled={!editable}
            onClick={() => {
              if (form.messageWindowStart >= form.messageWindowEnd) {
                toast.error("O início precisa ser antes do fim.");
                return;
              }
              save({ messageWindowStart: form.messageWindowStart, messageWindowEnd: form.messageWindowEnd });
            }}
          >
            Salvar horário
          </Button>
        </Section>

        <Section title="Ficha da família" description="Quando e como o link da ficha mensal chega às famílias. Responder é sempre opcional.">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="ff-dia">Dia do envio</Label>
              <Input id="ff-dia" type="number" min={1} max={28} value={fs.sendDay} disabled={!canFamily}
                onChange={(e) => { const n = Math.min(28, Math.max(1, Number(e.target.value) || 1)); updateFamilySettings({ sendDay: n }); }} />
            </div>
            <div>
              <Label>Canal</Label>
              <Select value={fs.channel} disabled>
                <SelectTrigger aria-label="Canal"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="whatsapp">WhatsApp (simulado)</SelectItem></SelectContent>
              </Select>
            </div>
            <div>
              <Label>Lembretes</Label>
              <Select value={String(fs.reminders)} disabled={!canFamily} onValueChange={(v) => { updateFamilySettings({ reminders: Number(v) as 0 | 1 | 2 }); toast.success("Configurações salvas"); }}>
                <SelectTrigger aria-label="Quantidade de lembretes"><SelectValue /></SelectTrigger>
                <SelectContent>{[0, 1, 2].map((n) => <SelectItem key={n} value={String(n)}>{n === 0 ? "Nenhum" : n === 1 ? "1 lembrete" : "2 lembretes"}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          {!canFamily && <p className="mt-3 text-sm text-muted-foreground">Só Direção e Coordenação alteram este bloco.</p>}
        </Section>

        <Section title="Portal da família" description="O que os responsáveis veem no portal, além do que a coordenação libera registro a registro.">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <Label htmlFor="humor-familia" className="text-sm font-medium leading-snug">
              Mostrar à família o humor da chegada
              <span className="mt-1 block text-sm font-normal text-muted-foreground">
                A família vê uma linha de carinhas por dia, sem contagens. Desligado por padrão.
              </span>
            </Label>
            <Switch
              id="humor-familia"
              checked={!!school.showArrivalMoodToFamily}
              disabled={!canChangeMoodOption(state)}
              onCheckedChange={(on) => {
                try {
                  setShowMoodToFamily(on);
                  toast.success(on ? "A família passa a ver o humor da chegada." : "A família não vê mais o humor da chegada.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
                }
              }}
            />
          </div>
          {!canChangeMoodOption(state) && <p className="mt-3 text-sm text-muted-foreground">Só a Direção altera esta opção.</p>}
        </Section>

        <RecurrenceQuestions />

        <AcademicSystemSection />

        <Section title="Plano individual" description="Nome usado nos documentos dos alunos com apoio.">
          <Select value={form.planName} disabled={!editable} onValueChange={(v) => { setForm({ ...form, planName: v as School["planName"] }); save({ planName: v as School["planName"] }); }}>
            <SelectTrigger className="w-full sm:w-64"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["PEI", "PDI", "Plano de AEE"] as const).map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Section>

        <Section title="Importar alunos (CSV)" description="Uma linha por aluno: nome, turma, responsável. Ex.: Ana Souza, Infantil 4, Carla Souza">
          <Textarea rows={5} value={csv} disabled={!editable} onChange={(e) => setCsv(e.target.value)} placeholder={"nome,turma,responsavel\nAna Souza,Infantil 4,Carla Souza"} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Input
              type="file"
              accept=".csv,text/csv"
              disabled={!editable}
              className="max-w-xs"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setCsv(await f.text());
              }}
            />
            <Button
              disabled={!editable || !csv.trim()}
              onClick={() => {
                const r = importStudentsCsv(csv);
                if (r.added) toast.success(`${r.added} aluno(s) importado(s)`);
                if (r.errors.length) toast.error(r.errors.slice(0, 3).join(" · "));
                if (r.added) setCsv("");
              }}
            >
              Importar
            </Button>
          </div>
        </Section>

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

        <Section title="Perfis de acesso">
          <ul className="space-y-3 text-sm">
            {(Object.keys(ROLE_LABEL) as (keyof typeof ROLE_LABEL)[]).map((r) => (
              <li key={r}>
                <p className="font-medium">{ROLE_LABEL[r]}</p>
                <p className="text-muted-foreground">{ROLE_ACCESS[r]}</p>
                <p className="text-xs text-muted-foreground">
                  {teachers.filter((t) => t.role === r).map((t) => t.name).join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <div className="mt-8">
        <Button variant="outline" onClick={() => { resetDemo(); setForm(state.db.school); toast.success("Dados fictícios restaurados"); }}>
          Restaurar dados fictícios
        </Button>
      </div>
    </div>
  );
}
