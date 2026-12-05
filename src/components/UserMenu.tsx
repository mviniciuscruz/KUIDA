import { ChevronDown, LogOut, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initialsOf } from "@/components/people/roles";
import { currentPerson, openRoleChooser, signOut, useAppState } from "@/data/store";
import { ROLE_LABEL } from "@/data/types";

/** Nome da pessoa, perfil em uso, "Trocar perfil" (só com mais de um perfil) e "Sair". */
export function UserMenu() {
  const state = useAppState();
  const person = currentPerson(state);
  if (!person) return null;
  const many = person.roles.length > 1;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="h-auto min-h-11 max-w-[min(70vw,20rem)] gap-2 bg-card px-2 py-1.5 text-left">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
          >
            {initialsOf(person.name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold leading-tight">{person.name}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              <span className="sr-only">Perfil em uso: </span>
              {ROLE_LABEL[state.role]}
            </span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm font-semibold">{person.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{person.email}</span>
          <span className="mt-1 block text-xs text-muted-foreground">Em uso: {ROLE_LABEL[state.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {many && (
          <DropdownMenuItem className="min-h-11" onSelect={() => openRoleChooser()}>
            <Repeat className="size-4" aria-hidden />
            Trocar perfil
          </DropdownMenuItem>
        )}
        <DropdownMenuItem className="min-h-11" onSelect={() => signOut()}>
          <LogOut className="size-4" aria-hidden />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
