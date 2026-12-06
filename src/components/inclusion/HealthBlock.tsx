import { useState } from "react";
import { FileText, Info, Lock, Pill, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  EXAMPLE_NOTICE,
  FOOD_EVENTS_WARNING,
  HEALTH_MODELS,
  INCLUSION_MSG,
  INCLUSION_DEMO_DAY,
  NO_MEDICATION_WITHOUT_PAPERS,
  SCHOOL_DOES_NOT_DIAGNOSE,
  formatInclusionDay,
  type HealthCareView,
  type MedicationView,
} from "@/data/inclusao";
import {
  addHealthLeave,
  addMedicalDocument,
  logMedicalDocumentRead,
  registerAdministration,
  saveEmergencyPlan,
  saveFoodCare,
  saveHealthCondition,
  saveMedication,
  simulateMedicationAuthorization,
} from "@/data/store";
import { HEALTH_LEAVE_LABEL, MEDICAL_DOC_LABEL, type HealthLeaveKind, type MedicalDocKind } from "@/data/types";
import { EmergencyCardView } from "./EmergencyCard";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const run = (fn: () => void, ok: string) => {
  try {
    fn();
    toast.success(ok);
    return true;
  } catch (e) {
    toast.error(errorText(e));
    return false;
  }
};
const moment = (iso: string) => `${formatInclusionDay(iso)} às ${iso.slice(11, 16)}`;

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl bg-secondary p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card-calm space-y-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function HealthBlock({ studentId, view, canManage }: { studentId: string; view: HealthCareView | null; canManage: boolean }) {
  return (
    <div className="space-y-4">
      <Notice>{SCHOOL_DOES_NOT_DIAGNOSE}</Notice>
      <ConditionSection key={view?.conditionByFamily ?? "novo"} studentId={studentId} view={view} canManage={canManage} />
      {view && (
        <>
          <DocumentsSection studentId={studentId} view={view} />
          <EmergencySection studentId={studentId} view={view} />
          <MedicationSection studentId={studentId} view={view} />
          <FoodSection key={JSON.stringify(view.food)} studentId={studentId} view={view} />
          <LeavesSection studentId={studentId} view={view} />
        </>
      )}
    </div>
  );
}

function ConditionSection({ studentId, view, canManage }: { studentId: string; view: HealthCareView | null; canManage: boolean }) {
  const [text, setText] = useState(view?.conditionByFamily ?? "");
  const [consent, setConsent] = useState(!!view?.familyConsentAt);
  if (!view && !canManage) {
    return (
      <Section title="Cuidados de saúde">
        <p className="text-sm text-muted-foreground">Nenhum cuidado de saúde foi informado pela família para este estudante.</p>
      </Section>
    );
  }
  return (
    <Section title="Condição informada pela família" hint="Texto livre, com as palavras da família. A escola nunca escolhe um diagnóstico numa lista.">
      {canManage ? (
        <>
          <Textarea aria-label="Condição informada pela família" rows={3} className="bg-surface" value={text} placeholder="Ex.: A família informou que…" onChange={(e) => setText(e.target.value)} />
          <label htmlFor="saude-consentimento" className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox id="saude-consentimento" checked={consent} onCheckedChange={(v) => setConsent(v === true)} />
            A família consentiu que a escola guarde estes dados de saúde (LGPD, art. 11 e art. 14)
          </label>
          <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => saveHealthCondition(studentId, { conditionByFamily: text, familyConsent: consent }), "Condição informada salva.")}>
            Salvar
          </Button>
        </>
      ) : (
        <p className="text-sm">{view?.conditionByFamily}</p>
      )}
      {view?.familyConsentAt && <p className="text-xs text-muted-foreground">Consentimento da família registrado em {formatInclusionDay(view.familyConsentAt)}.</p>}
    </Section>
  );
}

function validity(validUntil: string | undefined | null) {
  if (!validUntil) return null;
  const expired = validUntil < INCLUSION_DEMO_DAY;
  return (
    <Badge className={expired ? "bg-attention-soft text-attention-foreground" : "bg-secondary text-secondary-foreground"}>
      {expired ? "Venceu em" : "Válido até"} {formatInclusionDay(validUntil)}
    </Badge>
  );
}

function DocumentsSection({ studentId, view }: { studentId: string; view: HealthCareView }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<MedicalDocKind>("relatorio_medico");
  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [validUntil, setValidUntil] = useState("");
  if (!view.documents) {
    return (
      <Section title="Documentos do médico">
        <p className="flex gap-2 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {INCLUSION_MSG.onlyDocs}
        </p>
      </Section>
    );
  }
  const save = () => {
    if (run(() => addMedicalDocument(studentId, { kind, title, fileName, ...(validUntil ? { validUntil } : {}) }), "Documento anexado.")) {
      setAdding(false);
      setTitle("");
      setFileName("");
      setValidUntil("");
    }
  };
  return (
    <Section
      title="Documentos do médico"
      hint="Relatório ou plano do médico é obrigatório para medicação e para o plano de emergência. Só a coordenação e a direção abrem."
      action={
        <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => setAdding(true)}>
          <Plus className="size-4" aria-hidden />
          Anexar documento
        </Button>
      }
    >
      {view.documents.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum documento anexado.</p>
      ) : (
        <ul className="space-y-2">
          {view.documents.map((d) => (
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-border bg-surface p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{d.title}</p>
                <p className="text-xs text-muted-foreground">
                  {MEDICAL_DOC_LABEL[d.kind]} · {d.fileName} · anexado por {d.addedBy}
                </p>
                <div className="mt-1">{validity(d.validUntil)}</div>
              </div>
              <Button
                variant="ghost"
                className="min-h-11 h-auto whitespace-normal"
                onClick={() => {
                  logMedicalDocumentRead(studentId, d.id);
                  toast.info("Na demonstração o arquivo não é guardado. A abertura ficou no histórico de acessos.");
                }}
              >
                <FileText className="size-4" aria-hidden />
                Abrir
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Anexar documento do médico</DialogTitle>
            <DialogDescription>Na demonstração só o nome do arquivo é guardado.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field id="doc-tipo" label="Tipo">
              <Select value={kind} onValueChange={(v) => setKind(v as MedicalDocKind)}>
                <SelectTrigger id="doc-tipo" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(MEDICAL_DOC_LABEL) as MedicalDocKind[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {MEDICAL_DOC_LABEL[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="doc-titulo" label="Título">
              <Input id="doc-titulo" className="min-h-11 h-auto whitespace-normal" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field id="doc-arquivo" label="Arquivo">
              <Input id="doc-arquivo" type="file" className="min-h-11 h-auto whitespace-normal" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")} />
            </Field>
            <Field id="doc-validade" label={kind === "laudo" ? "Validade (opcional)" : "Validade"}>
              <Input id="doc-validade" type="date" className="min-h-11 h-auto whitespace-normal" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </Field>
          </div>
          <DialogFooter>
            <Button className="min-h-11 h-auto whitespace-normal" onClick={save}>
              Anexar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

const toLines = (text: string) => text.split("\n");

function EmergencySection({ studentId, view }: { studentId: string; view: HealthCareView }) {
  const plan = view.emergencyPlan;
  const [editing, setEditing] = useState(false);
  const [isExample, setIsExample] = useState(!!plan?.isExample);
  const docs = (view.documents ?? []).filter((d) => d.kind === "plano_medico" || d.kind === "relatorio_medico");
  const [form, setForm] = useState({
    warningSigns: plan?.warningSigns.join("\n") ?? "",
    steps: plan?.steps.join("\n") ?? "",
    dontDo: plan?.dontDo.join("\n") ?? "",
    rescueMedication: plan?.rescueMedication ?? "",
    rescueLocation: plan?.rescueLocation ?? "",
    contacts: (plan?.contacts ?? [{ label: "SAMU", phone: "192" }]).map((c) => `${c.label} — ${c.phone}`).join("\n"),
    documentId: plan?.documentId ?? docs[0]?.id ?? "",
  });
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));
  const useModel = (id: string) => {
    const m = HEALTH_MODELS.find((x) => x.id === id);
    if (m) setIsExample(true);
    if (m) set({ warningSigns: m.warningSigns.join("\n"), steps: m.steps.join("\n"), dontDo: m.dontDo.join("\n"), rescueMedication: m.rescueMedication });
  };
  const save = () => {
    const contacts = toLines(form.contacts).map((l) => {
      const [label, phone] = l.split("—").map((x) => x.trim());
      return { label: label ?? "", phone: phone ?? "" };
    });
    const ok = run(
      () => saveEmergencyPlan(studentId, { warningSigns: toLines(form.warningSigns), steps: toLines(form.steps), dontDo: toLines(form.dontDo), rescueMedication: form.rescueMedication, rescueLocation: form.rescueLocation, contacts, documentId: form.documentId, isExample }),
      "Plano de emergência revisado.",
    );
    if (ok) setEditing(false);
  };
  const area = (id: string, label: string, key: "warningSigns" | "steps" | "dontDo" | "contacts", rows = 4) => (
    <Field id={id} label={label}>
      <Textarea id={id} rows={rows} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </Field>
  );
  return (
    <Section
      title="Plano de ação de emergência"
      hint="Copiado do documento do médico e revisado pela coordenação. Vira o cartão de emergência da professora."
      action={
        view.canManage ? (
          <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => setEditing(true)}>
            {plan ? "Revisar plano" : "Escrever plano"}
          </Button>
        ) : undefined
      }
    >
      {view.emergencyCard ? (
        <>
          <EmergencyCardView card={view.emergencyCard} />
          {plan && (
            <p className="text-xs text-muted-foreground">
              Revisado por {plan.reviewedBy} em {formatInclusionDay(plan.reviewedAt)}.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Sem plano de emergência. Ele depende do relatório ou do plano do médico anexado.</p>
      )}

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Plano de ação de emergência</DialogTitle>
            <DialogDescription>Copie do documento do médico da criança. Uma linha por item.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field id="plano-doc" label="Documento do médico de onde o plano foi copiado">
              <Select value={form.documentId} onValueChange={(v) => set({ documentId: v })}>
                <SelectTrigger id="plano-doc" className="min-h-11 w-full">
                  <SelectValue placeholder="Anexe o relatório ou o plano do médico" />
                </SelectTrigger>
                <SelectContent>
                  {docs.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="plano-modelo" label={`Começar por um modelo (${EXAMPLE_NOTICE.toLowerCase()})`}>
              <Select onValueChange={useModel}>
                <SelectTrigger id="plano-modelo" className="min-h-11 w-full">
                  <SelectValue placeholder="Escolher modelo de exemplo" />
                </SelectTrigger>
                <SelectContent>
                  {HEALTH_MODELS.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.title} · {m.source}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {area("plano-sinais", "Sinais de alerta", "warningSigns")}
            {area("plano-passos", "O que fazer, passo a passo", "steps", 6)}
            {area("plano-nao", "O que NÃO fazer", "dontDo")}
            <Field id="plano-med" label="Medicação de resgate">
              <Input id="plano-med" className="min-h-11 h-auto whitespace-normal" value={form.rescueMedication} onChange={(e) => set({ rescueMedication: e.target.value })} />
            </Field>
            <Field id="plano-onde" label="Onde fica guardada">
              <Input id="plano-onde" className="min-h-11 h-auto whitespace-normal" value={form.rescueLocation} onChange={(e) => set({ rescueLocation: e.target.value })} />
            </Field>
            {area("plano-contatos", "Quem ligar (nome — telefone, um por linha)", "contacts", 3)}
          </div>
          <DialogFooter>
            <Button className="min-h-11 h-auto whitespace-normal" onClick={save}>
              Salvar plano revisado
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function MedicationItem({ studentId, med, view, onEdit }: { studentId: string; med: MedicationView; view: HealthCareView; onEdit: () => void }) {
  const [note, setNote] = useState("");
  const row = (label: string, value: string) => (
    <p className="text-sm">
      <span className="font-medium">{label}: </span>
      <span className="text-muted-foreground">{value}</span>
    </p>
  );
  return (
    <li className="space-y-2 rounded-xl border border-border bg-surface p-4">
      <p className="flex items-center gap-2 font-semibold">
        <Pill className="size-4 text-primary" aria-hidden />
        {med.name}
      </p>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {row("Dose", med.dose)}
        {row("Horário", med.time)}
        {row("Via", med.route)}
        {row("Onde fica", med.location)}
      </div>
      <div className="flex flex-wrap gap-2">
        {med.prescriptionValidUntil ? validity(med.prescriptionValidUntil) : <Badge className="bg-attention-soft text-attention-foreground">Sem receita anexada</Badge>}
        {med.authorization ? (
          <Badge className="bg-secondary text-secondary-foreground">Autorização assinada por {med.authorization.guardianName}</Badge>
        ) : (
          <Badge className="bg-attention-soft text-attention-foreground">Sem autorização do responsável</Badge>
        )}
      </div>
      {view.canManage && <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={onEdit}>Editar / renovar receita</Button>}
      {view.canManage && !med.authorization && med.prescriptionDocId && (
        <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => simulateMedicationAuthorization(studentId, med.id), "Autorização assinada (simulação).")}>
          Simular assinatura do responsável
          <span className="rounded-full bg-honey px-1.5 text-[11px] font-semibold text-honey-foreground">Demonstração</span>
        </Button>
      )}

      {med.block ? (
        <p role="alert" className="rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground">
          {med.block}
        </p>
      ) : (
        view.canAdminister && (
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Input aria-label={`Observação da administração de ${med.name}`} className="min-h-11 bg-card" placeholder="Observação (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button
              className="min-h-11 h-auto whitespace-normal"
              onClick={() => {
                if (run(() => registerAdministration(studentId, med.id, note), "Administração registrada.")) setNote("");
              }}
            >
              Registrar administração
            </Button>
          </div>
        )
      )}

      {med.administrations.length > 0 && (
        <details className="text-sm">
          <summary className="focus-calm cursor-pointer font-medium text-primary">Administrações registradas ({med.administrations.length})</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {[...med.administrations].reverse().map((x) => (
              <li key={x.id}>
                {moment(x.at)} · {x.by}
                {x.note ? ` · ${x.note}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function MedicationSection({ studentId, view }: { studentId: string; view: HealthCareView }) {
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const prescriptions = (view.documents ?? []).filter((d) => d.kind === "prescricao");
  const empty = { name: "", dose: "", time: "", route: "", location: "", prescriptionDocId: "" };
  const [form, setForm] = useState(empty);
  const input = (id: string, label: string, key: keyof typeof empty) => (
    <Field id={id} label={label}>
      <Input id={id} className="min-h-11 h-auto whitespace-normal" value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
    </Field>
  );
  const save = () => {
    const { prescriptionDocId, ...rest } = form;
    if (run(() => saveMedication(studentId, { ...rest, ...(editId ? { id: editId } : {}), ...(prescriptionDocId ? { prescriptionDocId } : {}) }), "Medicação salva.")) {
      setAdding(false);
      setForm(empty);
    }
  };
  return (
    <Section
      title="Medicação na escola"
      hint="Só com a receita anexada e a autorização assinada do responsável."
      action={
        view.canManage ? (
          <Button variant="outline" className="min-h-11 h-auto whitespace-normal" onClick={() => { setEditId(undefined); setForm(empty); setAdding(true); }}>
            <Plus className="size-4" aria-hidden />
            Adicionar medicação
          </Button>
        ) : undefined
      }
    >
      <Notice>{NO_MEDICATION_WITHOUT_PAPERS}</Notice>
      {view.medications.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma medicação para dar na escola.</p>
      ) : (
        <ul className="space-y-3">
          {view.medications.map((m) => (
            <MedicationItem key={m.id} studentId={studentId} med={m} view={view} onEdit={() => { setEditId(m.id); setForm({ name: m.name, dose: m.dose, time: m.time, route: m.route, location: m.location, prescriptionDocId: m.prescriptionDocId ?? "" }); setAdding(true); }} />
          ))}
        </ul>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Medicação na escola</DialogTitle>
            <DialogDescription>Copie da receita do médico. O Kuida não sugere remédio nem dose.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {input("med-nome", "Nome", "name")}
            {input("med-dose", "Dose", "dose")}
            {input("med-hora", "Horário", "time")}
            {input("med-via", "Via", "route")}
            {input("med-onde", "Onde fica", "location")}
            <Field id="med-receita" label="Receita anexada">
              <Select value={form.prescriptionDocId} onValueChange={(v) => setForm((f) => ({ ...f, prescriptionDocId: v }))}>
                <SelectTrigger id="med-receita" className="min-h-11 w-full">
                  <SelectValue placeholder={prescriptions.length ? "Escolha a receita" : "Anexe a receita em Documentos do médico"} />
                </SelectTrigger>
                <SelectContent>
                  {prescriptions.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title} · válida até {formatInclusionDay(d.validUntil ?? "")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button className="min-h-11 h-auto whitespace-normal" onClick={save}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function FoodSection({ studentId, view }: { studentId: string; view: HealthCareView }) {
  const [food, setFood] = useState(view.food ?? { restrictions: "", specialMenu: false, note: "" });
  return (
    <Section title="Alimentação" hint="Restrições informadas pela família e cardápio especial.">
      <Notice>{FOOD_EVENTS_WARNING}</Notice>
      {view.canManage ? (
        <>
          <Field id="alim-restricoes" label="Restrições informadas">
            <Textarea id="alim-restricoes" rows={2} className="bg-surface" value={food.restrictions} onChange={(e) => setFood((f) => ({ ...f, restrictions: e.target.value }))} />
          </Field>
          <label htmlFor="alim-cardapio" className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox id="alim-cardapio" checked={food.specialMenu} onCheckedChange={(v) => setFood((f) => ({ ...f, specialMenu: v === true }))} />
            Cardápio especial
          </label>
          <Field id="alim-obs" label="Observação">
            <Input id="alim-obs" className="min-h-11 h-auto whitespace-normal" value={food.note} onChange={(e) => setFood((f) => ({ ...f, note: e.target.value }))} />
          </Field>
          <Button className="min-h-11 h-auto whitespace-normal" onClick={() => run(() => saveFoodCare(studentId, food), "Alimentação salva.")}>
            Salvar alimentação
          </Button>
        </>
      ) : view.food ? (
        <div className="space-y-1 text-sm">
          <p>{view.food.restrictions || "Sem restrições informadas."}</p>
          <p className="text-muted-foreground">Cardápio especial: {view.food.specialMenu ? "sim" : "não"}{view.food.note ? ` · ${view.food.note}` : ""}</p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sem restrições informadas.</p>
      )}
    </Section>
  );
}

function LeavesSection({ studentId, view }: { studentId: string; view: HealthCareView }) {
  const empty = { kind: "afastamento" as HealthLeaveKind, from: "", to: "", activityPlan: "" };
  const [form, setForm] = useState(empty);
  return (
    <Section title="Faltas por saúde e atendimento domiciliar ou hospitalar" hint="Período de afastamento e plano de atividades combinado (LDB, art. 4º-A).">
      {view.leaves.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum afastamento registrado.</p>
      ) : (
        <ul className="space-y-2">
          {view.leaves.map((l) => (
            <li key={l.id} className="rounded-xl border border-border bg-surface p-3 text-sm">
              <p className="font-semibold">
                {HEALTH_LEAVE_LABEL[l.kind]} · {formatInclusionDay(l.from)} a {formatInclusionDay(l.to)}
              </p>
              <p className="mt-0.5 text-muted-foreground">Plano de atividades: {l.activityPlan}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Registrado por {l.registeredBy}</p>
            </li>
          ))}
        </ul>
      )}
      {view.canManage && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <p className="text-sm font-semibold">Registrar afastamento</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field id="afa-tipo" label="Tipo">
              <Select value={form.kind} onValueChange={(v) => setForm((f) => ({ ...f, kind: v as HealthLeaveKind }))}>
                <SelectTrigger id="afa-tipo" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(HEALTH_LEAVE_LABEL) as HealthLeaveKind[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {HEALTH_LEAVE_LABEL[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field id="afa-de" label="De">
              <Input id="afa-de" type="date" className="min-h-11 h-auto whitespace-normal" value={form.from} onChange={(e) => setForm((f) => ({ ...f, from: e.target.value }))} />
            </Field>
            <Field id="afa-ate" label="Até">
              <Input id="afa-ate" type="date" className="min-h-11 h-auto whitespace-normal" value={form.to} onChange={(e) => setForm((f) => ({ ...f, to: e.target.value }))} />
            </Field>
          </div>
          <Field id="afa-plano" label="Plano de atividades combinado">
            <Textarea id="afa-plano" rows={2} value={form.activityPlan} onChange={(e) => setForm((f) => ({ ...f, activityPlan: e.target.value }))} />
          </Field>
          <Button
            variant="secondary"
            className="min-h-11 h-auto whitespace-normal"
            onClick={() => {
              if (run(() => addHealthLeave(studentId, form), "Afastamento registrado.")) setForm(empty);
            }}
          >
            Registrar afastamento
          </Button>
        </div>
      )}
    </Section>
  );
}
