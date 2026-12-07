import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Section, settingsHead } from "@/components/settings/Section";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { canChangeMoodOption } from "@/data/portal";
import { canEditFamilyTemplate, setShowMoodToFamily, updateFamilySettings, useAppState } from "@/data/store";

export const Route = createFileRoute("/configuracoes/comunicacao-com-familias")({
  staticData: { sitemap: true },
  head: settingsHead("Comunicação com famílias", "Envio da ficha da família e o que o portal mostra aos responsáveis."),
  component: FamilyCommSettings,
});

function FamilyCommSettings() {
  const state = useAppState();
  const { school } = state.db;
  const canFamily = canEditFamilyTemplate(state);
  const fs = state.db.familyForm.settings;
  const tryRun = (run: () => void, ok: string) => {
    try {
      run();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  return (
    <div>
      <PageHeader title="Comunicação com famílias" description="Como e quando a escola fala com as famílias pelo Kuida." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Ficha da família" description="Quando e como o link da ficha mensal chega às famílias. Responder é sempre opcional.">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="ff-dia">Dia do envio</Label>
              <Input id="ff-dia" type="number" min={1} max={28} value={fs.sendDay} disabled={!canFamily}
                onChange={(e) => { const n = Math.min(28, Math.max(1, Number(e.target.value) || 1)); tryRun(() => updateFamilySettings({ sendDay: n }), "Configurações salvas"); }} />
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
              <Select value={String(fs.reminders)} disabled={!canFamily} onValueChange={(v) => tryRun(() => updateFamilySettings({ reminders: Number(v) as 0 | 1 | 2 }), "Configurações salvas")}>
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
              onCheckedChange={(on) => tryRun(() => setShowMoodToFamily(on), on ? "A família passa a ver o humor da chegada." : "A família não vê mais o humor da chegada.")}
            />
          </div>
          {!canChangeMoodOption(state) && <p className="mt-3 text-sm text-muted-foreground">Só a Direção altera esta opção.</p>}
        </Section>
      </div>
    </div>
  );
}
