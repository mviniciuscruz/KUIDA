import { useEffect, useState, type ReactNode } from "react";
import { CalendarHeart, DoorOpen, Mail, Pencil, Plus, ShieldAlert, Smartphone, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  FAMILY_FORM_INTRO,
  FAMILY_NOTE_MAX,
  LIVES_WITH_MAX,
  PICKUP_WARNING,
  SUGGESTION_MAX,
  formatFamilyDate,
  type CommemorativeOccasion,
  type FamilyPersonInput,
} from "@/data/familia";
import {
  canEditFamily,
  canPreviewFamilyForm,
  canSeeDatesPlanningOf,
  canSeeFamilyCircle,
  getDatesPlanning,
  getFamilyCircle,
  getFamilyFormDraft,
  getState,
  logDatesPlanningRead,
  logFamilyCircleRead,
  registerCourtRestriction,
  removeCourtRestriction,
  resolveFamilySuggestion,
  saveFamilyCircle,
  simulateFamilyCircleForm,
  suggestFamilyCorrection,
  useAppState,
  visibleClasses,
} from "@/data/store";
import {
  COMMEMORATIVE_LABEL,
  COMMEMORATIVE_PREFS,
  CUSTODY_LABEL,
  type CommemorativeDatesPref,
  type CustodyKind,
} from "@/data/types";
import { cn } from "@/lib/utils";

/** Mostra o erro da regra (sempre em português) em vez de quebrar a tela. */
function attempt(run: () => void, done: string) {
  try {
    run();
    toast.success(done);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    return false;
  }
}

/** Seção compacta "Família da criança", no topo da ficha do aluno. */
export function FamilyCircleSection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const allowed = canSeeFamilyCircle(studentId, state);
  const role = state.role;

  // regra 6: toda leitura entra no histórico de acesso
  useEffect(() => {
    if (canSeeFamilyCircle(studentId, getState())) logFamilyCircleRead(studentId);
  }, [studentId, role]);

  if (!allowed) return null;
  const view = getFamilyCircle(studentId, state);
  const canEdit = canEditFamily(state);
  const canPreview = canPreviewFamilyForm(state);
  const openSuggestions = view?.suggestions?.filter((s) => s.status === "aberta") ?? [];

  return (
    <section aria-labelledby="familia-da-crianca" className="card-calm mb-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="familia-da-crianca" className="flex items-center gap-2 text-base font-semibold">
          <Users className="size-4 text-primary" aria-hidden />
          Família da criança
        </h2>
        <div className="flex flex-wrap gap-2">
          {role === "professora" && view && <SuggestDialog studentId={studentId} />}
          {canEdit && (
            <FamilyFormDialog
              studentId={studentId}
              mode="secretaria"
              trigger={
                <Button size="sm" variant="outline" className="min-h-11 sm:min-h-9">
                  <Pencil className="size-4" aria-hidden />
                  {view ? "Editar" : "Preencher"}
                </Button>
              }
            />
          )}
          {canEdit && view && !view.pickupWarning && <RestrictionDialog studentId={studentId} />}
          {canPreview && (
            <FamilyFormDialog
              studentId={studentId}
              mode="familia"
              trigger={
                <Button size="sm" variant="ghost" className="min-h-11 sm:min-h-9">
                  <Smartphone className="size-4" aria-hidden />
                  Ver como a família
                </Button>
              }
            />
          )}
        </div>
      </div>

      {!view ? (
        <p className="mt-3 text-sm text-muted-foreground">
          A família ainda não contou quem cuida da criança. Quando contar, aparece aqui com as palavras dela.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          {view.pickupWarning && (
            <div role="note" className="rounded-xl bg-attention-soft p-3 text-sm text-attention-foreground">
              <p className="flex items-start gap-2 font-semibold">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {PICKUP_WARNING}
              </p>
              {view.courtRestriction ? (
                <div className="mt-2 space-y-1 pl-6">
                  <p>
                    <span className="font-semibold">{view.courtRestriction.person}:</span>{" "}
                    {view.courtRestriction.description}
                  </p>
                  <p className="text-xs">
                    Documento: {view.courtRestriction.documentRef} · registrado por{" "}
                    {view.courtRestriction.registeredBy} em {formatFamilyDate(view.courtRestriction.at)} · só a
                    direção vê estes detalhes
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-1 min-h-11 sm:min-h-9"
                    onClick={() => attempt(() => removeCourtRestriction(studentId), "Restrição retirada")}
                  >
                    Retirar restrição
                  </Button>
                </div>
              ) : (
                role === "coordenacao" && <p className="mt-1 pl-6 text-xs">Os detalhes ficam com a direção.</p>
              )}
            </div>
          )}

          {view.livesWith && (
            <p className="text-sm">
              <span className="font-semibold">Mora com:</span> {view.livesWith}
            </p>
          )}

          <ul className="flex flex-wrap gap-2" aria-label="Pessoas da família">
            {view.people.map((p) => (
              <li key={p.id} className="rounded-2xl border border-border bg-surface px-3 py-2 text-sm">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{p.name}</span>
                  {p.howChildCalls && <span className="text-muted-foreground">· {p.howChildCalls}</span>}
                  {p.canPickUp && (
                    <span title="Pode buscar" className="inline-flex text-primary">
                      <DoorOpen className="size-4" aria-hidden />
                      <span className="sr-only">Pode buscar</span>
                    </span>
                  )}
                  {p.receivesCommunications && (
                    <span title="Recebe comunicados" className="inline-flex text-primary">
                      <Mail className="size-4" aria-hidden />
                      <span className="sr-only">Recebe comunicados</span>
                    </span>
                  )}
                </span>
                {(p.relation || p.isLegalGuardian || p.whatsapp || p.email) && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {[p.relation, p.isLegalGuardian ? "responsável legal" : "", p.whatsapp, p.email]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <DoorOpen className="size-3.5" aria-hidden /> pode buscar
            </span>
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3.5" aria-hidden /> recebe comunicados
            </span>
          </p>

          <p className="flex items-start gap-2 text-sm">
            <CalendarHeart className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <span className="font-semibold">Dia das Mães e Dia dos Pais:</span>{" "}
              {COMMEMORATIVE_LABEL[view.commemorativeDates]}
            </span>
          </p>

          {view.custody && (
            <p className="text-sm">
              <span className="font-semibold">Guarda (registrada pela secretaria, com documento):</span>{" "}
              {CUSTODY_LABEL[view.custody]}
            </p>
          )}

          {view.notesForTeacher && (
            <blockquote className="rounded-xl border-l-4 border-primary/40 bg-surface p-3 text-sm">
              <p className="text-xs font-semibold text-muted-foreground">A família conta</p>
              <p className="mt-0.5">“{view.notesForTeacher}”</p>
            </blockquote>
          )}

          {openSuggestions.length > 0 && (
            <div className="rounded-xl border border-border p-3">
              <p className="text-xs font-semibold text-muted-foreground">Correções sugeridas pela professora</p>
              <ul className="mt-2 space-y-2">
                {openSuggestions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 flex-1">
                      {s.text}
                      <span className="block text-xs text-muted-foreground">
                        {s.by} · {formatFamilyDate(s.at)}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-11 sm:min-h-9"
                      onClick={() => attempt(() => resolveFamilySuggestion(studentId, s.id), "Sugestão encerrada")}
                    >
                      Marcar como resolvida
                    </Button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Confirme com a família antes. Quem altera os dados é a família ou a secretaria/direção.
              </p>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Preenchido pela {view.filledBy === "familia" ? "família" : "secretaria"} · atualizado em{" "}
            {formatFamilyDate(view.updatedAt)} por {view.updatedBy}
          </p>
        </div>
      )}
    </section>
  );
}

function SuggestDialog({ studentId }: { studentId: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11 sm:min-h-9">
          Sugerir correção
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Sugerir correção</DialogTitle>
          <DialogDescription>
            Você não altera os dados da família. A coordenação recebe a sua sugestão e confirma com a família.
          </DialogDescription>
        </DialogHeader>
        <Label htmlFor="fam-sugestao">O que precisa ser corrigido?</Label>
        <Textarea
          id="fam-sugestao"
          rows={4}
          maxLength={SUGGESTION_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button
          className="min-h-11"
          onClick={() => {
            if (attempt(() => suggestFamilyCorrection(studentId, text), "Sugestão enviada para a coordenação")) {
              setText("");
              setOpen(false);
            }
          }}
        >
          Enviar para a coordenação
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function RestrictionDialog({ studentId }: { studentId: string }) {
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState("");
  const [description, setDescription] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="min-h-11 sm:min-h-9">
          <ShieldAlert className="size-4" aria-hidden />
          Restrição judicial
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar restrição judicial</DialogTitle>
          <DialogDescription>
            Só a direção registra e vê os detalhes. A professora vê apenas o aviso de atenção na saída.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rest-pessoa">Pessoa a quem a decisão se refere</Label>
            <Input id="rest-pessoa" value={person} onChange={(e) => setPerson(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rest-desc">O que a decisão determina</Label>
            <Textarea id="rest-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rest-doc">Referência do documento (obrigatória)</Label>
            <Input id="rest-doc" value={documentRef} onChange={(e) => setDocumentRef(e.target.value)} />
          </div>
          <Button
            className="min-h-11 w-full"
            onClick={() => {
              if (
                attempt(
                  () => registerCourtRestriction(studentId, { person, description, documentRef }),
                  "Restrição registrada",
                )
              )
                setOpen(false);
            }}
          >
            Registrar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY_PERSON: FamilyPersonInput = {
  name: "",
  howChildCalls: "",
  relation: "",
  isLegalGuardian: true,
  canPickUp: true,
  receivesCommunications: true,
};

/**
 * O mesmo formulário em dois papéis: a prévia "Ver como a família" (acolhedora, sem guarda) e a
 * edição pela secretaria/direção (com a guarda, que exige documento).
 */
function FamilyFormDialog({
  studentId,
  mode,
  trigger,
}: {
  studentId: string;
  mode: "familia" | "secretaria";
  trigger: ReactNode;
}) {
  const state = useAppState();
  const student = state.db.students.find((s) => s.id === studentId);
  const first = student?.name.split(" ")[0] ?? "a criança";
  const [open, setOpen] = useState(false);
  const [livesWith, setLivesWith] = useState("");
  const [people, setPeople] = useState<FamilyPersonInput[]>([]);
  const [dates, setDates] = useState<CommemorativeDatesPref>("comemora_normalmente");
  const [note, setNote] = useState("");
  const [custody, setCustody] = useState<CustodyKind | "nenhuma">("nenhuma");
  const family = mode === "familia";

  function load() {
    try {
      const d = getFamilyFormDraft(studentId);
      setLivesWith(d.livesWith);
      setPeople(d.people.length ? d.people : [{ ...EMPTY_PERSON }]);
      setDates(d.commemorativeDates);
      setNote(d.notesForTeacher ?? "");
      setCustody(d.custody ?? "nenhuma");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível abrir.");
    }
  }

  function patch(i: number, change: Partial<FamilyPersonInput>) {
    setPeople((list) => list.map((p, j) => (j === i ? { ...p, ...change } : p)));
  }

  function submit() {
    const input = { livesWith, people, commemorativeDates: dates, notesForTeacher: note };
    const ok = family
      ? attempt(() => simulateFamilyCircleForm(studentId, input), "Obrigada! A escola já recebeu.")
      : attempt(
          () => saveFamilyCircle(studentId, { ...input, custody: custody === "nenhuma" ? null : custody }),
          "Dados da família atualizados",
        );
    if (ok) setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) load();
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {family ? "Ver como a família" : "Família da criança"}
            {family && <Badge className="bg-honey text-honey-foreground">Demonstração</Badge>}
          </DialogTitle>
          <DialogDescription>
            {family
              ? `É assim que a família de ${first} preenche pelo celular.`
              : "Preenchimento pela secretaria/direção, a partir da matrícula."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {family && (
            <p className="rounded-2xl bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
              {FAMILY_FORM_INTRO}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fam-mora">{family ? `Com quem ${first} mora?` : "Mora com"}</Label>
            <Input
              id="fam-mora"
              maxLength={LIVES_WITH_MAX}
              placeholder="Ex.: Com a avó Lúcia"
              value={livesWith}
              onChange={(e) => setLivesWith(e.target.value)}
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Quem cuida de {first}</legend>
            {people.map((p, i) => (
              <div key={p.id ?? `novo-${i}`} className="space-y-2 rounded-2xl border border-border bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Pessoa {i + 1}</span>
                  {people.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-11"
                      aria-label={`Remover pessoa ${i + 1}`}
                      onClick={() => setPeople((list) => list.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
                <Input
                  aria-label={`Nome da pessoa ${i + 1}`}
                  placeholder="Nome"
                  value={p.name}
                  onChange={(e) => patch(i, { name: e.target.value })}
                />
                <Input
                  aria-label={`Como ${first} chama a pessoa ${i + 1}`}
                  placeholder={`Como ${first} chama (mamãe, vovó, tio Beto…)`}
                  value={p.howChildCalls}
                  onChange={(e) => patch(i, { howChildCalls: e.target.value })}
                />
                <Input
                  aria-label={`Quem a pessoa ${i + 1} é para ${first}`}
                  placeholder="Quem é, com as palavras de vocês"
                  value={p.relation}
                  onChange={(e) => patch(i, { relation: e.target.value })}
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    aria-label={`WhatsApp da pessoa ${i + 1}`}
                    placeholder="WhatsApp (opcional)"
                    value={p.whatsapp ?? ""}
                    onChange={(e) => patch(i, { whatsapp: e.target.value })}
                  />
                  <Input
                    aria-label={`E-mail da pessoa ${i + 1}`}
                    placeholder="E-mail (opcional)"
                    value={p.email ?? ""}
                    onChange={(e) => patch(i, { email: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Check
                    label="Pode buscar na escola"
                    checked={p.canPickUp}
                    onChange={(v) => patch(i, { canPickUp: v })}
                  />
                  <Check
                    label="É responsável legal"
                    checked={p.isLegalGuardian}
                    onChange={(v) => patch(i, { isLegalGuardian: v, ...(v ? { receivesCommunications: true } : {}) })}
                  />
                  <Check
                    label="Recebe os comunicados da escola"
                    checked={p.isLegalGuardian && family ? true : (p.receivesCommunications ?? p.isLegalGuardian)}
                    disabled={p.isLegalGuardian && family}
                    onChange={(v) => patch(i, { receivesCommunications: v })}
                  />
                  {p.isLegalGuardian && (
                    <p className="pl-8 text-xs text-muted-foreground">
                      Todo responsável legal recebe os comunicados, mesmo morando em outra casa.
                    </p>
                  )}
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              onClick={() =>
                setPeople((list) => [
                  ...list,
                  { ...EMPTY_PERSON, isLegalGuardian: false, receivesCommunications: false },
                ])
              }
            >
              <Plus className="size-4" aria-hidden />
              Adicionar pessoa
            </Button>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">
              {family ? "No Dia das Mães e no Dia dos Pais, como vocês preferem?" : "Datas comemorativas"}
            </legend>
            {COMMEMORATIVE_PREFS.map((pref) => (
              <label
                key={pref}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 text-sm",
                  dates === pref && "border-primary bg-secondary",
                )}
              >
                <input
                  type="radio"
                  name={`fam-datas-${mode}`}
                  className="size-4 accent-primary"
                  checked={dates === pref}
                  onChange={() => setDates(pref)}
                />
                {COMMEMORATIVE_LABEL[pref]}
              </label>
            ))}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="fam-nota">
              {family ? "Quer contar mais alguma coisa para a professora?" : "Recado da família para a professora"}
            </Label>
            <Textarea
              id="fam-nota"
              rows={3}
              maxLength={FAMILY_NOTE_MAX}
              placeholder="Ex.: Ele sente falta do pai, que mora em outra cidade; fala dele com carinho"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <p className="text-right text-xs text-muted-foreground">
              {note.length}/{FAMILY_NOTE_MAX}
            </p>
          </div>

          {!family && (
            <div className="space-y-1.5">
              <Label htmlFor="fam-guarda">Guarda (só com documento)</Label>
              <Select value={custody} onValueChange={(v) => setCustody(v as CustodyKind | "nenhuma")}>
                <SelectTrigger id="fam-guarda" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nenhuma">Não informada</SelectItem>
                  {(Object.keys(CUSTODY_LABEL) as CustodyKind[]).map((c) => (
                    <SelectItem key={c} value={c}>
                      {CUSTODY_LABEL[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button className="min-h-11 w-full" onClick={submit}>
            {family ? "Enviar para a escola" : "Salvar"}
          </Button>
          {family && (
            <p className="text-center text-xs text-muted-foreground">
              A escola usa isto só para acolher {first} no dia a dia. Vocês podem mudar quando quiserem.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Check({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <Checkbox
        className="size-5"
        checked={checked}
        disabled={disabled ?? false}
        onCheckedChange={(v) => onChange(v === true)}
      />
      {label}
    </label>
  );
}

const SIMULATED: Record<CommemorativeOccasion, { at: Date; when: string }> = {
  "Dia das Mães": { at: new Date(2026, 4, 4, 9, 0), when: "maio" },
  "Dia dos Pais": { at: new Date(2026, 7, 3, 9, 0), when: "agosto" },
};

/**
 * Turmas → "Datas comemorativas". Aparece em abril/maio e julho/agosto, para a professora planejar
 * a atividade sem constranger ninguém. Fora da época, a demonstração deixa ver como fica.
 */
export function CommemorativeDatesCard() {
  const state = useAppState();
  const classes = visibleClasses(state).filter((k) => canSeeDatesPlanningOf(k.id, state));
  const [simulated, setSimulated] = useState<CommemorativeOccasion | null>(null);
  const firstId = classes[0]?.id;
  const at = simulated ? SIMULATED[simulated].at : undefined;
  const inSeason = !!firstId && getDatesPlanning(firstId, undefined, state) !== null;
  const showing = inSeason || !!simulated;
  const ids = classes.map((k) => k.id).join(",");

  // regra 6: toda leitura entra no histórico de acesso
  useEffect(() => {
    if (!showing) return;
    ids.split(",").filter(Boolean).forEach((id) => logDatesPlanningRead(id));
  }, [showing, ids]);

  if (!classes.length) return null;

  const rows = showing
    ? classes.flatMap((k) => {
        const plan = getDatesPlanning(k.id, at, state);
        return plan ? [{ klass: k, plan }] : [];
      })
    : [];

  return (
    <section aria-labelledby="datas-comemorativas" className="card-calm mb-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="datas-comemorativas" className="flex items-center gap-2 text-base font-semibold">
          <CalendarHeart className="size-4 text-primary" aria-hidden />
          Datas comemorativas{rows[0] ? ` · ${rows[0].plan.occasion}` : ""}
        </h2>
        {simulated && <Badge className="bg-honey text-honey-foreground">Demonstração: como fica em {SIMULATED[simulated].when}</Badge>}
      </div>

      {!showing ? (
        <div className="mt-2 space-y-3">
          <p className="text-sm text-muted-foreground">
            Aparece em abril e maio (Dia das Mães) e em julho e agosto (Dia dos Pais), com a preferência de cada
            família, para planejar a atividade sem constranger ninguém.
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SIMULATED) as CommemorativeOccasion[]).map((o) => (
              <Button key={o} size="sm" variant="outline" className="min-h-11 sm:min-h-9" onClick={() => setSimulated(o)}>
                Demonstração: ver como fica em {SIMULATED[o].when}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <ul className="grid gap-3 md:grid-cols-2">
            {rows.map(({ klass, plan }) => (
              <li key={klass.id} className="rounded-xl border border-border bg-surface p-3 text-sm">
                <p className="font-semibold">{klass.name}</p>
                {plan.familyDay.length + plan.talkFirst.length === 0 ? (
                  <p className="mt-1 text-muted-foreground">Nenhuma família pediu um cuidado diferente.</p>
                ) : (
                  <div className="mt-1 space-y-1.5">
                    {plan.familyDay.length > 0 && (
                      <p>
                        <span className="font-medium">
                          {plan.familyDay.length}{" "}
                          {plan.familyDay.length === 1 ? "família prefere" : "famílias preferem"} “Dia da Família”:
                        </span>{" "}
                        <span className="text-muted-foreground">{plan.familyDay.join(", ")}</span>
                      </p>
                    )}
                    {plan.talkFirst.length > 0 && (
                      <p>
                        <span className="font-medium">
                          {plan.talkFirst.length} {plan.talkFirst.length === 1 ? "família pede" : "famílias pedem"}{" "}
                          uma conversa antes:
                        </span>{" "}
                        <span className="text-muted-foreground">{plan.talkFirst.join(", ")}</span>
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Planeje uma atividade que sirva para a turma toda, sem separar nem destacar nenhuma criança.
          </p>
          {simulated && (
            <Button size="sm" variant="ghost" className="min-h-11 sm:min-h-9" onClick={() => setSimulated(null)}>
              Fechar a demonstração
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
