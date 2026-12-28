import { Eye, EyeOff, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { RecordAlertTools } from "@/components/classaudio/RecordCare";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FAMILY_TIPS, MAX_TIPS_PER_RELEASE, TIP_AREA_LABEL, ageOn, needsFamilyAttention, suggestTips, tipAgeLabel, tipFitsAge, tipsByIds } from "@/data/dicas";
import { DEMO_TODAY } from "@/data/depoimentos";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatPeopleDate } from "@/data/pessoas";
import { RELEASE_MAX, canReleaseToFamily, formatPortalDay, formatPortalMoment, isVisibleToFamily, suggestFamilyVersion } from "@/data/portal";
import {
  canShareWithFamily,
  getFamilyAccess,
  getReleaseBlockReason,
  invitePerson,
  recordsOf,
  releaseRecordToFamily,
  setFamilyAccessSuspended,
  useAppState,
  withdrawRecordFromFamily,
} from "@/data/store";
import { trackLabel, type Record_ } from "@/data/types";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const PAGE = 10;

/** Aba "Portal da família" da ficha do aluno: só coordenação e direção. */
export function FamilyPortalAdmin({ studentId }: { studentId: string }) {
  const state = useAppState();
  if (!canReleaseToFamily(state)) return null;
  return (
    <div className="space-y-5">
      <FamilyAccessBlock studentId={studentId} />
      <ReleaseBlock studentId={studentId} />
    </div>
  );
}

function FamilyAccessBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const access = getFamilyAccess(studentId, state);
  const [inviting, setInviting] = useState(false);
  if (!access) return null;

  const toggle = (personId: string, name: string, suspended: boolean) => {
    try {
      setFamilyAccessSuspended(personId, studentId, suspended);
      toast.success(suspended ? `Acesso de ${name} suspenso.` : `Acesso de ${name} reativado.`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <section className="card-calm p-5" aria-labelledby="acesso-familia">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div>
          <h2 id="acesso-familia" className="text-lg font-semibold">Acesso da família</h2>
          <p className="text-sm text-muted-foreground">Responsáveis que entram no portal para ver o que a escola liberou desta criança.</p>
        </div>
        <Button variant="outline" className="min-h-11" onClick={() => setInviting(true)}>
          <UserPlus className="size-4" aria-hidden />
          Convidar responsável
        </Button>
      </div>

      {access.rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum responsável com acesso ao portal ainda.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {access.rows.map((r) => (
            <li key={r.personId} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span className="truncate">{r.name}</span>
                  <span className="font-normal text-muted-foreground">({r.relation})</span>
                  {r.suspended && <Badge variant="outline">Acesso suspenso</Badge>}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {r.email} · {r.lastAccessAt ? `Último acesso em ${formatPortalMoment(r.lastAccessAt)}` : "Ainda não acessou"}
                </p>
              </div>
              <Button variant={r.suspended ? "default" : "outline"} className="min-h-11" onClick={() => toggle(r.personId, r.name, !r.suspended)}>
                {r.suspended ? "Reativar" : "Suspender acesso"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {access.pendingInvites.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
          {access.pendingInvites.map((i) => (
            <li key={i.id}>
              Convite enviado para {i.name} ({i.email}) · vale até {formatPeopleDate(i.expiresAt)}
            </li>
          ))}
        </ul>
      )}

      <InviteGuardianDialog studentId={studentId} open={inviting} onClose={() => setInviting(false)} />
    </section>
  );
}

/** O mesmo convite da tela Pessoas, com o perfil Responsável e esta criança já marcados. */
function InviteGuardianDialog({ studentId, open, onClose }: { studentId: string; open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [relation, setRelation] = useState("");
  const [error, setError] = useState("");
  const close = () => {
    setName(""); setEmail(""); setWhatsapp(""); setRelation(""); setError("");
    onClose();
  };
  const submit = () => {
    try {
      const result = invitePerson({ name, email, ...(whatsapp ? { whatsapp } : {}), roles: ["responsavel"], klassIds: [], children: [{ studentId, relation: relation.trim() }] });
      toast.success(result.message);
      close();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Convidar responsável</DialogTitle>
          <DialogDescription>O convite vale por 7 dias e dá acesso só ao portal desta criança, com o perfil Responsável (família).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label htmlFor="conv-nome">Nome</Label>
            <Input id="conv-nome" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="conv-email">E-mail</Label>
            <Input id="conv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="conv-whats">WhatsApp (só números, com DDD)</Label>
            <Input id="conv-whats" inputMode="numeric" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div>
            <Label htmlFor="conv-parentesco">O que é da criança</Label>
            <Input id="conv-parentesco" placeholder="mãe, pai, avó…" value={relation} onChange={(e) => setRelation(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={close}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Enviar convite</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReleaseBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const records = recordsOf(state, studentId);
  const canShare = canShareWithFamily(state);
  const [shown, setShown] = useState(PAGE);
  const [editing, setEditing] = useState<Record_ | null>(null);

  const withdraw = (id: string) => {
    try {
      withdrawRecordFromFamily(id);
      toast.success("Registro recolhido. A família não vê mais.");
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <section className="card-calm p-5" aria-labelledby="liberar-familia">
      <h2 id="liberar-familia" className="text-lg font-semibold">O que a família vê dos registros</h2>
      <p className="text-sm text-muted-foreground">
        A família nunca lê o texto da professora: só a versão para a família liberada pela escola. Quem escreveu o registro não libera o próprio.
      </p>
      {!canShare && (
        <p className="mt-3 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
          Seu perfil não tem permissão para liberar registros para a família. Você ainda pode recolher o que já foi liberado; para liberar, fale com a direção.
        </p>
      )}

      {records.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Ainda não há registros desta criança.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {records.slice(0, shown).map((r) => {
            const visible = isVisibleToFamily(state.db, r);
            const reason = getReleaseBlockReason(r, state);
            return (
              <li key={r.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{formatPortalDay(r.date)}</span>
                  <span>{trackLabel(r.track)}</span>
                  {r.status === "pendente" && <Badge variant="outline">Aguardando aprovação</Badge>}
                  {visible && (
                    <Badge className="gap-1 bg-secondary text-secondary-foreground">
                      <Eye className="size-3.5" aria-hidden />
                      Visível para a família
                    </Badge>
                  )}
                </div>
                <p className="mt-2 text-sm">
                  <span className="font-semibold">Registro interno: </span>
                  {r.text}
                </p>
                {r.familyRelease && (
                  <p className="mt-2 rounded-lg bg-card p-3 text-sm">
                    <span className="font-semibold">Versão para a família: </span>
                    {r.familyRelease.text}
                    {r.familyRelease.attention && (
                      <span className="mt-1 block text-xs">
                        <span className="font-semibold">Como ajudar em casa: </span>
                        {tipsByIds(r.familyRelease.tipIds).map((t) => t.title).join(" · ") || "sem dicas escolhidas"}
                      </span>
                    )}
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Liberado por {r.familyRelease.by} em {formatPortalMoment(r.familyRelease.at)}
                    </span>
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {r.familyRelease ? (
                    <>
                      <Button variant="outline" className="min-h-11" onClick={() => withdraw(r.id)}>
                        <EyeOff className="size-4" aria-hidden />
                        Recolher
                      </Button>
                      {!reason && canShare && (
                        <Button variant="ghost" className="min-h-11" onClick={() => setEditing(r)}>
                          Editar versão
                        </Button>
                      )}
                    </>
                  ) : canShare ? (
                    <Button className="min-h-11" disabled={!!reason} onClick={() => setEditing(r)}>
                      Liberar para a família
                    </Button>
                  ) : null}
                  {reason && canShare && <span className="text-xs text-muted-foreground">{reason}</span>}
                </div>
                <RecordAlertTools record={r} />
              </li>
            );
          })}
        </ul>
      )}
      {records.length > shown && (
        <Button variant="outline" className="mt-4 min-h-11" onClick={() => setShown(shown + PAGE)}>
          Mostrar mais registros
        </Button>
      )}

      {editing && <ReleaseDialog key={editing.id} record={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function ReleaseDialog({ record, onClose }: { record: Record_; onClose: () => void }) {
  const state = useAppState();
  const [text, setText] = useState(record.familyRelease?.text ?? suggestFamilyVersion(state.db, record));
  const [error, setError] = useState("");
  const student = state.db.students.find((s) => s.id === record.studentId);
  const age = student ? ageOn(student.birthDate, DEMO_TODAY) : 0;
  // o Kuida só marca a caixa e sugere; a coordenação pode desmarcar e escolher as dicas
  const [attention, setAttention] = useState(record.familyRelease ? !!record.familyRelease.attention : needsFamilyAttention(record.text));
  const [tipIds, setTipIds] = useState<string[]>(record.familyRelease?.tipIds ?? suggestTips(record.track, age).map((t) => t.id));
  const options = FAMILY_TIPS.filter((t) => tipFitsAge(t, age));
  const toggleTip = (id: string, on: boolean) => setTipIds((list) => (on ? [...list, id] : list.filter((x) => x !== id)));
  const submit = () => {
    try {
      releaseRecordToFamily(record.id, text, { attention, tipIds });
      toast.success("Liberado. A família já vê esta novidade no portal.");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Liberar para a família</DialogTitle>
          <DialogDescription>Reescreva com acolhimento: o que a criança fez ou disse, sem rótulos e sem o nome de colegas.</DialogDescription>
        </DialogHeader>
        <p className="rounded-lg bg-surface p-3 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Registro interno (a família não vê): </span>
          {record.text}
        </p>
        <div>
          <Label htmlFor="versao-familia">Versão para a família</Label>
          <Textarea id="versao-familia" rows={5} maxLength={RELEASE_MAX} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
          <p className="mt-1 text-right text-xs text-muted-foreground">{text.length}/{RELEASE_MAX}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-3">
          <div className="flex min-h-11 items-center gap-2">
            <Checkbox id="atencao-familia" checked={attention} onCheckedChange={(v) => setAttention(v === true)} />
            <Label htmlFor="atencao-familia" className="flex-1 cursor-pointer py-2 text-sm font-semibold">É algo para atenção da família</Label>
          </div>
          <p className="text-xs text-muted-foreground">
            O Kuida marca sozinho quando o registro fala de choro, tristeza, briga, dificuldade ou algo parecido. Você pode desmarcar. Marcado, a novidade sai com o bloco "Como ajudar em casa".
          </p>
          {attention && (
            <fieldset className="mt-3">
              <legend className="text-sm font-semibold">Dicas para a família ({tipIds.length} de {MAX_TIPS_PER_RELEASE})</legend>
              <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-1">
                {options.map((t) => {
                  const on = tipIds.includes(t.id);
                  return (
                    <li key={t.id} className="flex min-h-11 items-start gap-2 rounded-lg bg-card px-2 py-2">
                      <Checkbox id={`dica-${t.id}`} className="mt-0.5" checked={on} disabled={!on && tipIds.length >= MAX_TIPS_PER_RELEASE} onCheckedChange={(v) => toggleTip(t.id, v === true)} />
                      <Label htmlFor={`dica-${t.id}`} className="flex-1 cursor-pointer text-sm font-normal leading-snug">
                        <span className="font-semibold">{t.title}</span>
                        <span className="block text-xs text-muted-foreground">{TIP_AREA_LABEL[t.area]} · {tipAgeLabel(t)} · {t.source}</span>
                      </Label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}
        </div>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Liberar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
