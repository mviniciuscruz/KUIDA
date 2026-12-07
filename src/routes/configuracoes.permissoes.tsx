import { createFileRoute } from "@tanstack/react-router";
import { HeartHandshake, History, Lock, RotateCcw, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { ROLE_ICON } from "@/components/people/roles";
import { Section, settingsHead } from "@/components/settings/Section";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ACTION_LABEL,
  AUDIT_KIND_LABEL,
  PERMISSION_ACTIONS,
  PERMISSION_MSG,
  PERMISSION_ROLES,
  changedCells,
  permissionMatrix,
  type MatrixCell,
  type MatrixRow,
} from "@/data/permissoes";
import { can, canChangePermissions, getPermissionAudit, restorePermissions, setRolePermission, useAppState } from "@/data/store";
import { ROLE_LABEL, type PermissionAuditKind, type Role } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/configuracoes/permissoes")({
  staticData: { sitemap: true },
  head: settingsHead("Permissões", "O que cada perfil pode ver e fazer em cada tela do Kuida."),
  component: PermissionsPage,
});

/** Travas fixas, sempre mostradas no topo: nenhuma marcação da matriz muda isto. */
const FIXED_LOCKS = [
  { title: "Caderno da psicóloga", text: "Só a psicóloga escolar abre e escreve. Não pode ser liberado a nenhum outro perfil." },
  { title: "Restrição judicial", text: "Sempre respeitada: quem tem restrição registrada para a criança não acessa o portal dela." },
  { title: "Família", text: "Só vê o Portal da Família, e nele só o que a escola aprovou e liberou." },
] as const;

/** Travas de sigilo do módulo ficam só no ícone; as demais aparecem escritas na linha. */
const rowLocks = (row: MatrixRow) => [
  ...new Set(row.cells.filter((c) => c.applies && c.lock && c.lock !== PERMISSION_MSG.lockScope).map((c) => c.lock as string)),
];

function formatWhen(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function PermissionsPage() {
  const state = useAppState();
  const [role, setRole] = useState<Role>("coordenacao");
  const overrides = state.db.permissionOverrides;
  const editable = canChangePermissions(state);
  const rows = permissionMatrix(overrides, role);
  const changes = changedCells(overrides);

  const toggle = (row: MatrixRow, cell: MatrixCell, allowed: boolean) => {
    try {
      setRolePermission(role, row.module, cell.action, allowed);
      toast.success(`${allowed ? "Liberado" : "Retirado"}: ${row.label} — ${ACTION_LABEL[cell.action]} (${ROLE_LABEL[role]})`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível alterar.");
    }
  };

  const cellBox = (row: MatrixRow, cell: MatrixCell, withLabel: boolean) => {
    if (!cell.applies) return withLabel ? null : <span className="text-muted-foreground" aria-hidden>—</span>;
    const name = `${row.label}: ${ACTION_LABEL[cell.action]} — ${ROLE_LABEL[role]}`;
    const id = `perm-${withLabel ? "m" : "d"}-${row.module}-${cell.action}`;
    const box = (
      <span className={cn("inline-flex items-center gap-1.5", cell.changed && "rounded-md bg-honey/40 px-1.5 py-1")} title={cell.lock ?? `${ACTION_LABEL[cell.action]}${cell.hint ? ` — ${cell.hint}` : ""}`}>
        <Checkbox
          id={id}
          checked={cell.allowed}
          disabled={!editable || !!cell.lock}
          aria-label={cell.lock ? `${name} (travado: ${cell.lock})` : name}
          onCheckedChange={(v) => toggle(row, cell, v === true)}
          className="size-5"
        />
        {cell.lock && <Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
      </span>
    );
    if (!withLabel) return box;
    return (
      <label key={cell.action} htmlFor={id} className="flex min-h-11 items-center gap-2 text-sm">
        {box}
        <span className="min-w-0">
          {ACTION_LABEL[cell.action]}
          {cell.changed && <span className="ml-1 text-xs text-muted-foreground">(alterado)</span>}
        </span>
      </label>
    );
  };

  return (
    <div>
      <PageHeader
        title="Permissões"
        description="O que cada perfil pode ver e fazer. Quem tem vários perfis soma o que cada um permite."
        action={
          editable ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="min-h-11" disabled={changes.length === 0}>
                  <RotateCcw className="size-4" aria-hidden />
                  Restaurar padrão
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Restaurar as permissões padrão?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {changes.length === 1 ? "A alteração feita" : `As ${changes.length} alterações feitas`} na matriz {changes.length === 1 ? "será desfeita" : "serão desfeitas"}, para todos os perfis. Isso fica registrado no histórico.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      try {
                        restorePermissions();
                        toast.success("Permissões padrão restauradas");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Não foi possível restaurar.");
                      }
                    }}
                  >
                    Restaurar padrão
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : undefined
        }
      />

      {!editable && (
        <p className="mb-4 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground" role="note">
          {PERMISSION_MSG.onlyDirection} Você está só consultando.
        </p>
      )}

      <section aria-label="Travas fixas" className="mb-5 rounded-xl border border-border bg-surface p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Lock className="size-4" aria-hidden />Travas que ninguém pode liberar</h2>
        <ul className="mt-2 grid gap-2 text-sm md:grid-cols-3">
          {FIXED_LOCKS.map((l) => (
            <li key={l.title}><span className="font-medium">{l.title}.</span> <span className="text-muted-foreground">{l.text}</span></li>
          ))}
        </ul>
      </section>

      <div role="tablist" aria-label="Perfil" className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {PERMISSION_ROLES.map((r) => {
          const Icon = ROLE_ICON[r];
          const n = changes.filter((c) => c.role === r).length;
          return (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={role === r}
              onClick={() => setRole(r)}
              className={cn(
                "focus-calm flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors",
                role === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-surface",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0">{ROLE_LABEL[r]}</span>
              {n > 0 && <span className="ml-auto rounded-full bg-honey px-1.5 text-[11px] font-semibold text-honey-foreground">{n}</span>}
            </button>
          );
        })}
      </div>

      {/* Computador: matriz módulo × ação */}
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card lg:block">
        <table className="w-full min-w-[720px] text-sm">
          <caption className="sr-only">Permissões do perfil {ROLE_LABEL[role]}</caption>
          <thead>
            <tr className="border-b border-border bg-surface text-left">
              <th scope="col" className="px-4 py-3 font-semibold">Tela</th>
              {PERMISSION_ACTIONS.map((a) => (
                <th key={a} scope="col" className="px-2 py-3 text-center text-xs font-semibold leading-tight">{ACTION_LABEL[a]}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.module}>
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <span className="block font-medium">{row.label}</span>
                  <span className="block text-xs text-muted-foreground">{row.hint}</span>
                  {rowLocks(row).map((l) => (
                    <span key={l} className="mt-1 flex items-start gap-1 text-xs text-muted-foreground"><Lock className="mt-0.5 size-3 shrink-0" aria-hidden />{l}</span>
                  ))}
                </th>
                {row.cells.map((cell) => (
                  <td key={cell.action} className="px-2 py-3 text-center align-middle">{cellBox(row, cell, false)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: um cartão por tela, com as ações que existem nela */}
      <ul className="space-y-3 lg:hidden">
        {rows.map((row) => (
          <li key={row.module} className="rounded-xl border border-border bg-card p-4">
            <p className="font-medium">{row.label}</p>
            <p className="text-xs text-muted-foreground">{row.hint}</p>
            {rowLocks(row).map((l) => (
              <p key={l} className="mt-1 flex items-start gap-1 text-xs text-muted-foreground"><Lock className="mt-0.5 size-3 shrink-0" aria-hidden />{l}</p>
            ))}
            <div className="mt-2 grid gap-x-4 sm:grid-cols-2">{row.cells.map((cell) => cellBox(row, cell, true))}</div>
          </li>
        ))}
      </ul>

      <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>Cadeado sem explicação na linha: {PERMISSION_MSG.lockScope.replace("Regra de sigilo deste módulo: ", "regra de sigilo da tela — ")} Células destacadas foram alteradas em relação ao padrão.</span>
      </p>

      <div className="mt-6">
        <AuditLog />
      </div>
    </div>
  );
}

const AUDIT_FILTERS: { id: PermissionAuditKind | "todas"; label: string }[] = [
  { id: "todas", label: "Tudo" },
  { id: "matriz", label: AUDIT_KIND_LABEL.matriz },
  { id: "pei", label: AUDIT_KIND_LABEL.pei },
];
const AUDIT_PAGE = 20;

/** Registro de auditoria: quem mudou o quê e quando, na matriz e na liberação do PEI para a família. */
function AuditLog() {
  const state = useAppState();
  const [filter, setFilter] = useState<PermissionAuditKind | "todas">("todas");
  const [shown, setShown] = useState(AUDIT_PAGE);
  const all = getPermissionAudit(undefined, state);
  const entries = filter === "todas" ? all : all.filter((e) => e.kind === filter);
  // as entradas do PEI citam a criança: o filtro só aparece para quem pode ver a Inclusão
  const filters = AUDIT_FILTERS.filter((f) => f.id !== "pei" || can("inclusao", "ver", state));

  return (
    <Section
      title="Registro de auditoria"
      description="Quem alterou as permissões e quando, incluindo liberar ou recolher o PEI para a família. O registro não pode ser editado nem apagado."
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar o registro de auditoria">
        {filters.map((f) => (
          <Button
            key={f.id}
            type="button"
            variant={filter === f.id ? "default" : "outline"}
            className="min-h-11 h-auto whitespace-normal"
            aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setShown(AUDIT_PAGE);
            }}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {entries.length === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0" aria-hidden />
          {filter === "pei" ? "Nenhuma liberação ou recolhimento de PEI registrado ainda." : "Nenhuma alteração registrada ainda."}
        </p>
      ) : (
        <>
          <ol className="mt-4 divide-y divide-border text-sm" aria-label="Registro de auditoria das permissões">
            {entries.slice(0, shown).map((c) => {
              const Icon = c.kind === "pei" ? HeartHandshake : SlidersHorizontal;
              return (
                <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3">
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0">
                    <p className="break-words">{c.what}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">{c.by}</span>
                      {c.role ? ` (${ROLE_LABEL[c.role]})` : ""} · <time dateTime={c.at}>{formatWhen(c.at)}</time> · {AUDIT_KIND_LABEL[c.kind]}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          {entries.length > shown && (
            <Button variant="outline" className="mt-3 min-h-11" onClick={() => setShown((n) => n + AUDIT_PAGE)}>
              <History className="size-4" aria-hidden />
              Mostrar mais registros
            </Button>
          )}
        </>
      )}
    </Section>
  );
}
