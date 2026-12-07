import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { ReadOnlyNotice, Section, settingsHead } from "@/components/settings/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { canEditSettings, resetDemo, updateSchool, useAppState } from "@/data/store";
import type { School } from "@/data/types";

export const Route = createFileRoute("/configuracoes/escola")({
  staticData: { sitemap: true },
  head: settingsHead("Escola", "Dados da escola, horário das mensagens às professoras e nome do plano individual."),
  component: SchoolSettings,
});

function SchoolSettings() {
  const state = useAppState();
  const { school } = state.db;
  const [form, setForm] = useState<School>(school);
  const editable = canEditSettings(state);

  const save = (patch: Partial<School>) => {
    try {
      updateSchool(patch);
      toast.success("Configurações salvas");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  return (
    <div>
      <PageHeader title="Escola" description="Dados da escola e ajustes gerais." />
      {!editable && <ReadOnlyNotice />}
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
          {editable && (
            <Button className="mt-4" onClick={() => save({ name: form.name, city: form.city, phone: form.phone })}>
              Salvar dados
            </Button>
          )}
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
          {editable && (
            <Button
              className="mt-4"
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
          )}
        </Section>

        <Section title="Plano individual" description="Nome usado nos documentos dos alunos com apoio.">
          <Select value={form.planName} disabled={!editable} onValueChange={(v) => { setForm({ ...form, planName: v as School["planName"] }); save({ planName: v as School["planName"] }); }}>
            <SelectTrigger className="w-full sm:w-64" aria-label="Nome do plano individual"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["PEI", "PDI", "Plano de AEE"] as const).map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Section>

        <Section title="Demonstração" description="Volta todos os dados fictícios ao estado inicial deste navegador.">
          <Button variant="outline" onClick={() => { resetDemo(); setForm(state.db.school); toast.success("Dados fictícios restaurados"); }}>
            Restaurar dados fictícios
          </Button>
        </Section>
      </div>
    </div>
  );
}
