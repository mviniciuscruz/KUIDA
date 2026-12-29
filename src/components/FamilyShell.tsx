import type { ReactNode } from "react";
import { HelpButton } from "@/components/help/Help";
import { KuidaLogo } from "@/components/KuidaLogo";
import { UserMenu } from "@/components/UserMenu";

/** Moldura do perfil Responsável: sem o menu da escola, só a marca e o menu da pessoa. */
export function FamilyShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent print:hidden px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração com dados fictícios
      </div>
      <header className="sticky top-8 z-40 mt-8 flex print:hidden items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:px-8">
        <KuidaLogo size="sm" />
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <HelpButton />
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-5 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
