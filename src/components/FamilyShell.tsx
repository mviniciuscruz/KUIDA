import type { ReactNode } from "react";
import { KuidaLogo } from "@/components/KuidaLogo";
import { UserMenu } from "@/components/UserMenu";

/** Moldura do perfil Responsável: sem o menu da escola, só a marca e o menu da pessoa. */
export function FamilyShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração com dados fictícios
      </div>
      <header className="sticky top-8 z-40 mt-8 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:px-8">
        <KuidaLogo size="sm" />
        <div className="ml-auto">
          <UserMenu />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-6">{children}</main>
    </div>
  );
}
