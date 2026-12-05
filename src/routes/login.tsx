import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ChevronRight, LogOut } from "lucide-react";
import { KuidaLogo } from "@/components/KuidaLogo";
import { ROLE_ICON, RoleBadges } from "@/components/people/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEMO_PASSWORD, PEOPLE_MSG, sortRoles } from "@/data/pessoas";
import { currentPerson, getDemoAccounts, signIn, signOut, switchRole, useAppState } from "@/data/store";
import { ROLE_LABEL, type Role } from "@/data/types";

export const Route = createFileRoute("/login")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Entrar — Kuida" },
      { name: "description", content: "Entre na demonstração do Kuida com uma conta fictícia de direção, coordenação, professora, psicóloga escolar ou família." },
      { property: "og:title", content: "Entrar — Kuida" },
      { property: "og:description", content: "Entre na demonstração do Kuida com uma conta fictícia de direção, coordenação, professora, psicóloga escolar ou família." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const state = useAppState();
  const person = currentPerson(state);

  return (
    <div className="min-h-screen bg-background">
      <div className="fixed inset-x-0 top-0 z-50 bg-accent px-4 py-1.5 text-center text-xs font-semibold text-accent-foreground">
        Demonstração — todos os dados são fictícios
      </div>
      <main className="mx-auto flex max-w-md flex-col gap-6 px-5 pb-16 pt-16">
        <div className="text-center">
          <KuidaLogo size="lg" />
          <p className="mt-2 text-sm text-muted-foreground">acolhe o aluno, ajuda a professora, aproxima a família</p>
        </div>
        {person ? <RoleChooser /> : <SignInForm />}
      </main>
    </div>
  );
}

function SignInForm() {
  const state = useAppState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showInvite, setShowInvite] = useState(false);
  const accounts = getDemoAccounts(state);

  const enter = (mail: string, pass: string) => {
    try {
      signIn(mail, pass);
      setError("");
    } catch {
      // mensagem sempre igual: não diz se errou o e-mail ou a senha
      setError(PEOPLE_MSG.login);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    enter(email, password);
  };

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5" noValidate>
        <h1 className="text-xl font-semibold text-primary">Entrar</h1>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" autoComplete="username" inputMode="email" className="h-11" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="senha">Senha</Label>
          <Input id="senha" type="password" autoComplete="current-password" className="h-11" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-attention-soft px-3 py-2 text-sm font-medium text-attention-foreground">
            {error}
          </p>
        )}
        <Button type="submit" className="h-11">Entrar</Button>
        <div>
          <button
            type="button"
            className="focus-calm min-h-11 text-left text-sm font-medium text-primary underline underline-offset-4"
            aria-expanded={showInvite}
            onClick={() => setShowInvite((v) => !v)}
          >
            Primeiro acesso? Use o convite que a escola enviou
          </button>
          {showInvite && (
            <p className="mt-1 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              O cadastro no Kuida é só por convite: a direção ou a coordenação da escola envia um convite por e-mail e
              WhatsApp, e é por ele que você cria a sua senha. Não existe cadastro aberto. Se o convite não chegou, fale
              com a escola.
            </p>
          )}
        </div>
      </form>

      <section aria-labelledby="demo-contas" className="flex flex-col gap-3">
        <div>
          <h2 id="demo-contas" className="text-base font-semibold">Entrar com uma conta de demonstração</h2>
          <p className="text-xs text-muted-foreground">Um toque entra direto. A senha de todas é {DEMO_PASSWORD}.</p>
        </div>
        <ul className="flex flex-col gap-2">
          {accounts.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => enter(p.email, DEMO_PASSWORD)}
                className="focus-calm grid min-h-16 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.email}</span>
                  <span className="mt-1.5 block"><RoleBadges roles={sortRoles(p.roles)} /></span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function RoleChooser() {
  const state = useAppState();
  const person = currentPerson(state);
  const [error, setError] = useState("");
  if (!person) return null;

  const detail = (role: Role) => {
    if (role === "professora") {
      const names = state.db.classes.filter((k) => person.klassIds.includes(k.id)).map((k) => k.name);
      return names.length ? `Turmas: ${names.join(", ")}` : "";
    }
    if (role === "responsavel") {
      const names = person.children.map((c) => state.db.students.find((s) => s.id === c.studentId)?.name ?? "").filter(Boolean);
      return names.length ? `${names.length > 1 ? "Filhos" : "Criança"}: ${names.join(" e ")}` : "";
    }
    return state.db.school.name;
  };

  const choose = (role: Role) => {
    try {
      switchRole(role);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível trocar de perfil.");
    }
  };

  return (
    <section aria-labelledby="entrar-como" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <div>
        <h1 id="entrar-como" className="text-xl font-semibold text-primary">Entrar como</h1>
        <p className="text-sm text-muted-foreground">{person.name}, escolha o perfil que você vai usar agora.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-attention-soft px-3 py-2 text-sm text-attention-foreground">{error}</p>}
      <ul className="flex flex-col gap-2">
        {sortRoles(person.roles).map((role) => {
          const Icon = ROLE_ICON[role];
          return (
            <li key={role}>
              <button
                type="button"
                onClick={() => choose(role)}
                className="focus-calm grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-background px-4 py-3 text-left transition-colors hover:bg-muted"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{ROLE_LABEL[role]}</span>
                  <span className="block text-xs text-muted-foreground">{detail(role)}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <Button variant="ghost" className="min-h-11 self-start" onClick={() => signOut()}>
        <LogOut className="size-4" aria-hidden />
        Sair
      </Button>
    </section>
  );
}
