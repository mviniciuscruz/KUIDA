import { Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moduleDef } from "@/data/permissoes";
import { currentPerson, openRoleChooser, useAppState } from "@/data/store";
import { ROLE_LABEL, type PermissionModule } from "@/data/types";

/** Aviso mostrado quando a matriz de permissões fecha a tela para o perfil em uso. */
export function AccessDenied({ module }: { module: PermissionModule | null }) {
  const state = useAppState();
  const person = currentPerson(state);
  const screen = module ? moduleDef(module).label : "esta tela";
  const many = (person?.roles.length ?? 0) > 1;

  return (
    <div className="mx-auto max-w-xl py-10" role="alert">
      <div className="card-calm p-6 text-center sm:p-8">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-attention-soft text-attention-foreground">
          <ShieldAlert className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-primary">Você não tem acesso a esta tela</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O perfil <strong className="font-semibold text-foreground">{ROLE_LABEL[state.role]}</strong> não tem permissão para abrir{" "}
          <strong className="font-semibold text-foreground">{module ? `“${screen}”` : screen}</strong>.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Se você precisa deste acesso, fale com a direção da escola: é ela quem define as permissões de cada perfil.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild className="min-h-11">
            <Link to="/">Voltar para a Visão geral</Link>
          </Button>
          {many && (
            <Button variant="outline" className="min-h-11" onClick={() => openRoleChooser()}>
              Trocar perfil
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
