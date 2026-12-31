import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  useNavigate,
  useRouterState,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AccessDenied } from "../components/AccessDenied";
import { AppShell } from "../components/AppShell";
import { FamilyShell } from "../components/FamilyShell";
import { KuidaLogo } from "../components/KuidaLogo";
import { gateFor, isLoginPath } from "../data/pessoas";
import { gateAccess, getAccessNotice, useAppState } from "../data/store";
import { Toaster } from "../components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Kuida — a memória da escola sobre cada aluno" },
      {
        name: "description",
        content:
          "Kuida organiza os relatos da professora por aluno, divide em trilhas, passa pela aprovação da coordenação e gera documentos prontos para as famílias.",
      },
      { property: "og:title", content: "Kuida — a memória da escola sobre cada aluno" },
      {
        property: "og:description",
        content:
          "Kuida organiza os relatos da professora por aluno, divide em trilhas, passa pela aprovação da coordenação e gera documentos prontos para as famílias.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Outfit:wght@400;500;600;700&family=Figtree:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const noSubscribe = () => () => {};

/** A sessão vive no navegador: até ele assumir a página, mostramos só a marca. */
function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-label="Abrindo o Kuida">
      <KuidaLogo size="lg" />
    </div>
  );
}

/**
 * Porteiro da demonstração: sem login, qualquer rota leva para /login; com o perfil
 * Responsável em uso, só o Portal da Família abre; tela da escola fechada pela matriz mostra
 * um aviso de acesso. As regras estão em gateFor e accessNotice (pessoas.ts).
 */
function Gate() {
  const state = useAppState();
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const target = hydrated ? gateFor(state.session, pathname, gateAccess(state)) : null;

  useEffect(() => {
    if (target) void navigate({ to: target, replace: true });
  }, [target, navigate]);

  if (!hydrated || target) return <Splash />;
  if (isLoginPath(pathname)) return <Outlet />;
  // aluno do ensino médio: só o Pouso, sem o menu da escola
  if (state.role === "aluno") return <Outlet />;
  if (state.role === "responsavel") {
    return (
      <FamilyShell>
        <Outlet />
      </FamilyShell>
    );
  }
  // tela da escola que a matriz de permissões fecha para esta pessoa: aviso em vez da tela
  const denied = getAccessNotice(pathname, state);
  return <AppShell>{denied ? <AccessDenied module={denied.module} /> : <Outlet />}</AppShell>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here (inside Gate). Removing <Outlet /> breaks all child routes. */}
      <Gate />
      <Toaster />
    </QueryClientProvider>
  );
}
