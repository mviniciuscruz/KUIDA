import { Link, Outlet, createFileRoute, useRouterState } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/configuracoes")({
  staticData: { sitemap: true },
  component: SettingsLayout,
});

/** Cada submenu de Configurações é uma tela filha; aqui fica só o caminho de volta. */
function SettingsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isIndex = pathname === "/configuracoes" || pathname === "/configuracoes/";
  return (
    <div>
      {!isIndex && (
        <Link to="/configuracoes" className="focus-calm mb-3 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden />
          Configurações
        </Link>
      )}
      <Outlet />
    </div>
  );
}
