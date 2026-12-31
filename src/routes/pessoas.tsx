import { BatchInvites } from "@/components/registry/Batch";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Lock, Plus, Search, Trash2, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { RoleBadges } from "@/components/people/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ROLE_ORDER, formatPeopleDate, invitableRoles, type PeopleRow } from "@/data/pessoas";
import {
  canManagePeople,
  cancelInvite,
  editPersonRoles,
  getPeopleRows,
  invitePerson,
  setPersonActive,
  simulateInviteAccepted,
  useAppState,
} from "@/data/store";
import { ROLE_LABEL, type PersonChild, type Role } from "@/data/types";

export const Route = createFileRoute("/pessoas")({
  // cadastro de pessoas: restrito à direção e à coordenação, fica fora do sitemap
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Pessoas da escola — Kuida" },
      { name: "description", content: "Convites, perfis e acessos das pessoas da escola: direção, coordenação, professoras, psicóloga escolar e responsáveis." },
      { property: "og:title", content: "Pessoas da escola — Kuida" },
      { property: "og:description", content: "Convites, perfis e acessos das pessoas da escola: direção, coordenação, professoras, psicóloga escolar e responsáveis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PeoplePage,
});

const run = (action: () => void, done?: string) => {
  try {
    action();
    if (done) toast.success(done);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    return false;
  }
};

function PeoplePage() {
  const state = useAppState();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<Role | "todos">("todos");
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<PeopleRow | null>(null);

  if (!canManagePeople(state)) {
    return (
      <>
        <PageHeader title="Pessoas da escola" />
        <EmptyState icon={<Lock className="size-6" aria-hidden />} title="Só a direção e a coordenação" description="O cadastro de pessoas e os convites ficam com a direção e a coordenação da escola." />
      </>
    );
  }

  const rows = getPeopleRows({ search, role }, state);
  const isDirection = state.role === "direcao";

  return (
    <>
      <PageHeader
        title="Pessoas da escola"
        description="Quem tem acesso ao Kuida e com quais perfis. Uma mesma pessoa pode ter vários perfis e usar um login só. O cadastro é sempre por convite."
        action={
          <div className="flex flex-wrap gap-2"><BatchInvites /><Button className="min-h-11" onClick={() => setInviting(true)}>
            <UserPlus className="size-4" aria-hidden />
            Convidar pessoa
          </Button></div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Label htmlFor="busca-pessoa" className="sr-only">Buscar por nome</Label>
          <Input id="busca-pessoa" className="h-11 bg-card pl-9" placeholder="Buscar por nome" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="filtro-perfil" className="sr-only">Filtrar por perfil</Label>
          <Select value={role} onValueChange={(v) => setRole(v as Role | "todos")}>
            <SelectTrigger id="filtro-perfil" className="h-11 w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os perfis</SelectItem>
              {ROLE_ORDER.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Search className="size-6" aria-hidden />} title="Ninguém encontrado" description="Tente outro nome ou outro perfil." />
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Pessoas e convites">
          {rows.map((r) => (
            <li key={r.id} className="rounded-xl border border-border bg-card p-4" data-testid={`pessoa-${r.email}`}>
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_auto] lg:items-start">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">
                    {r.name}
                    {r.isSelf && <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{r.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {r.status === "ativa" && <Badge variant="outline" className="border-primary/30 text-primary">Ativa</Badge>}
                    {r.status === "desativada" && <Badge variant="outline" className="text-muted-foreground">Desativada</Badge>}
                    {r.status === "convite_pendente" && (
                      <Badge className="bg-honey text-honey-foreground hover:bg-honey">Convite pendente</Badge>
                    )}
                    {r.expiresAt && <span className="text-xs text-muted-foreground">vale até {formatPeopleDate(r.expiresAt)}</span>}
                  </div>
                </div>
                <dl className="grid min-w-0 gap-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <dt className="sr-only">Perfis</dt>
                    <dd><RoleBadges roles={r.roles} /></dd>
                  </div>
                  {r.klassNames.length > 0 && (
                    <div>
                      <dt className="inline font-medium">Turmas: </dt>
                      <dd className="inline text-muted-foreground">{r.klassNames.join(", ")}</dd>
                    </div>
                  )}
                  {r.children.length > 0 && (
                    <div>
                      <dt className="inline font-medium">Filhos: </dt>
                      <dd className="inline text-muted-foreground">{r.children.map((c) => `${c.name} (${c.relation})`).join(", ")}</dd>
                    </div>
                  )}
                  {r.crp && (
                    <div>
                      <dt className="inline font-medium">CRP: </dt>
                      <dd className="inline text-muted-foreground">{r.crp.replace(/^CRP\s*/i, "")}</dd>
                    </div>
                  )}
                </dl>
                <div className="flex flex-wrap gap-2 lg:justify-end">
                  {r.kind === "convite" && (
                    <>
                      <Button variant="secondary" className="min-h-11" onClick={() => run(() => void simulateInviteAccepted(r.id), `${r.name} aceitou o convite (simulado).`)}>
                        Simular aceite
                        <Badge variant="outline" className="ml-1 text-[10px]">Demonstração</Badge>
                      </Button>
                      <Button variant="ghost" className="min-h-11" onClick={() => run(() => cancelInvite(r.id), "Convite cancelado.")}>
                        Cancelar convite
                      </Button>
                    </>
                  )}
                  {r.kind === "pessoa" && r.canEditRoles && (
                    <Button variant="outline" className="min-h-11" onClick={() => setEditing(r)}>Editar perfis</Button>
                  )}
                  {r.kind === "pessoa" && r.canDeactivate && (
                    <Button
                      variant="ghost"
                      className="min-h-11"
                      onClick={() =>
                        run(
                          () => setPersonActive(r.id, r.status !== "ativa"),
                          r.status === "ativa" ? `${r.name} não entra mais no Kuida.` : `${r.name} voltou a ter acesso.`,
                        )
                      }
                    >
                      {r.status === "ativa" ? "Desativar" : "Reativar"}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isDirection && (
        <p className="mt-4 text-xs text-muted-foreground">
          A coordenação convida professoras e responsáveis. Editar perfis e desativar contas é só com a direção.
        </p>
      )}

      <PersonDialog mode="convidar" open={inviting} onClose={() => setInviting(false)} />
      <PersonDialog key={editing?.id ?? "novo"} mode="editar" open={!!editing} person={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function PersonDialog({ mode, open, onClose, person }: { mode: "convidar" | "editar"; open: boolean; onClose: () => void; person?: PeopleRow | null }) {
  const state = useAppState();
  const allowed = mode === "editar" ? ROLE_ORDER : invitableRoles(state.role);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [roles, setRoles] = useState<Role[]>(person?.roles ?? []);
  const [klassIds, setKlassIds] = useState<string[]>(person?.klassIds ?? []);
  const [children, setChildren] = useState<PersonChild[]>(person?.children.map((c) => ({ studentId: c.studentId, relation: c.relation })) ?? []);
  const [crp, setCrp] = useState(person?.crp ?? "");
  const [error, setError] = useState("");

  const reset = () => {
    setName(""); setEmail(""); setWhatsapp(""); setRoles([]); setKlassIds([]); setChildren([]); setCrp(""); setError("");
  };
  const close = () => {
    if (mode === "convidar") reset();
    onClose();
  };
  const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));

  const submit = () => {
    const input = { roles, klassIds, children, ...(crp.trim() ? { crp } : {}) };
    try {
      if (mode === "editar" && person) {
        editPersonRoles(person.id, input);
        toast.success(`Perfis de ${person.name} atualizados.`);
      } else {
        const result = invitePerson({ name, email, ...(whatsapp ? { whatsapp } : {}), ...input });
        toast.success(result.message);
      }
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  const available = state.db.students.filter((s) => !children.some((c) => c.studentId === s.id));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === "editar" ? `Editar perfis de ${person?.name ?? ""}` : "Convidar pessoa"}</DialogTitle>
          <DialogDescription>
            {mode === "editar"
              ? "Marque os perfis que esta pessoa usa. Ela continua com um login só."
              : "A pessoa recebe o convite por e-mail e WhatsApp e cria a própria senha. Nesta demonstração, o envio é simulado."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {mode === "convidar" && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="p-nome">Nome</Label>
                <Input id="p-nome" className="h-11" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="p-email">E-mail</Label>
                <Input id="p-email" type="email" inputMode="email" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="p-whats">WhatsApp</Label>
                <Input
                  id="p-whats"
                  inputMode="numeric"
                  className="h-11"
                  placeholder="19912345678"
                  aria-describedby="p-whats-ajuda"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, "").slice(0, 11))}
                  autoComplete="off"
                />
                <p id="p-whats-ajuda" className="text-xs text-muted-foreground">Só números, com DDD.</p>
              </div>
            </>
          )}

          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">Perfis desta pessoa</legend>
            {ROLE_ORDER.map((r) => {
              const can = allowed.includes(r);
              const id = `p-perfil-${mode}-${r}`;
              return (
                <div key={r} className="flex min-h-11 items-center gap-3">
                  <Checkbox id={id} checked={roles.includes(r)} disabled={!can} onCheckedChange={(v) => setRoles(toggle(roles, r, v === true))} />
                  <Label htmlFor={id} className={can ? "" : "text-muted-foreground"}>{ROLE_LABEL[r]}</Label>
                  {!can && <span className="text-xs text-muted-foreground">Só a direção</span>}
                </div>
              );
            })}
          </fieldset>

          {roles.includes("professora") && (
            <fieldset className="flex flex-col gap-1 rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-medium">Turmas em que dá aula</legend>
              <div className="grid grid-cols-2 gap-x-3">
                {state.db.classes.map((k) => {
                  const id = `p-turma-${mode}-${k.id}`;
                  return (
                    <div key={k.id} className="flex min-h-11 items-center gap-3">
                      <Checkbox id={id} checked={klassIds.includes(k.id)} onCheckedChange={(v) => setKlassIds(toggle(klassIds, k.id, v === true))} />
                      <Label htmlFor={id}>{k.name}</Label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          {roles.includes("responsavel") && (
            <fieldset className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <legend className="px-1 text-sm font-medium">Alunos e parentesco</legend>
              {children.map((c, i) => {
                const st = state.db.students.find((s) => s.id === c.studentId);
                return (
                  <div key={c.studentId} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
                    <span className="min-w-0 truncate text-sm font-medium">{st?.name}</span>
                    <Input
                      aria-label={`Parentesco com ${st?.name ?? "o aluno"}`}
                      className="h-11"
                      placeholder="mãe, pai, avó…"
                      maxLength={30}
                      value={c.relation}
                      onChange={(e) => setChildren(children.map((x, j) => (j === i ? { ...x, relation: e.target.value } : x)))}
                    />
                    <Button variant="ghost" size="icon" className="size-11" aria-label={`Remover ${st?.name ?? "aluno"}`} onClick={() => setChildren(children.filter((_, j) => j !== i))}>
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                );
              })}
              <Select value="" onValueChange={(id) => setChildren([...children, { studentId: id, relation: "" }])}>
                <SelectTrigger className="h-11 w-full" aria-label="Adicionar aluno">
                  <span className="flex items-center gap-2 text-muted-foreground"><Plus className="size-4" aria-hidden />Adicionar aluno</span>
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {state.db.classes.map((k) => (
                    <SelectGroup key={k.id}>
                      <SelectLabel>{k.name}</SelectLabel>
                      {available.filter((s) => s.klassId === k.id).map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </fieldset>
          )}

          {roles.includes("psicologa") && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`p-crp-${mode}`}>CRP</Label>
              <Input id={`p-crp-${mode}`} className="h-11" placeholder="06/000000" value={crp} onChange={(e) => setCrp(e.target.value)} />
            </div>
          )}

          {error && <p role="alert" className="rounded-lg bg-attention-soft px-3 py-2 text-sm font-medium text-attention-foreground">{error}</p>}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="ghost" className="min-h-11" onClick={close}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>{mode === "editar" ? "Salvar perfis" : "Enviar convite"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
