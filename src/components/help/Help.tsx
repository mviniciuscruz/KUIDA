import { useEffect, useMemo, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, LifeBuoy, MessageCircleQuestion, School, Search, Smartphone, Star, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import type { HelpArticle } from "@/data/ajuda";
import { formatStepMoment } from "@/data/caminho";
import {
  getMyTickets,
  getTeamTickets,
  openSupportTicket,
  rateSupportTicket,
  reopenSupportTicket,
  replySupportTicket,
  simulateSupport,
  useAppState,
} from "@/data/store";
import {
  SUPPORT_MSG,
  answerFeedback,
  articlesFor,
  askAssistant,
  newChat,
  screenLabel,
  searchArticles,
  suggestedArticles,
  type AssistantChat,
  type TicketView,
} from "@/data/suporte";
import { ROLE_LABEL, TICKET_STATUS_LABEL, type SupportChatLine } from "@/data/types";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir. Tente de novo.");

type PanelView = "inicio" | "assistente" | "pessoa";
const HELP_EVENT = "kuida-abrir-ajuda";
/** Abre o painel de ajuda a partir de qualquer tela (ex.: os botões da Central de ajuda). */
export function openHelp(view: PanelView = "inicio") {
  window.dispatchEvent(new CustomEvent<PanelView>(HELP_EVENT, { detail: view }));
}

function DemoBadge({ children = "Demonstração" }: { children?: string }) {
  return <Badge variant="outline" className="border-accent bg-accent/40 text-accent-foreground">{children}</Badge>;
}

export function ArticleItem({ article }: { article: HelpArticle }) {
  return (
    <details id={article.id} className="card-calm p-4">
      <summary className="focus-calm cursor-pointer text-base font-semibold">{article.title}</summary>
      <p className="mt-2 text-xs text-muted-foreground">Para: {article.forWhom}</p>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
        {article.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
    </details>
  );
}

function ArticleSearch({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  return (
    <div className="relative">
      <Label htmlFor={id} className="sr-only">Buscar na ajuda</Label>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Buscar na ajuda" className="min-h-11 pl-9" />
    </div>
  );
}

// ---------- assistente ----------

function ChatLines({ lines }: { lines: SupportChatLine[] }) {
  return (
    <ul className="space-y-3" aria-label="Conversa com o assistente">
      {lines.map((l, i) => (
        <li key={i} className={l.from === "pessoa" ? "ml-8 rounded-2xl bg-primary/10 p-3 text-sm" : "mr-4 rounded-2xl border border-border bg-card p-3 text-sm"}>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">{l.from === "pessoa" ? "Você" : "Assistente do Kuida"}</p>
          {l.articleId ? (
            <>
              <ol className="list-decimal space-y-1 pl-5 leading-relaxed">
                {l.text.split("\n").map((s) => <li key={s}>{s}</li>)}
              </ol>
              <p className="mt-2 text-xs text-muted-foreground">Fonte: artigo “{l.articleTitle}”</p>
            </>
          ) : (
            <p className="leading-relaxed">{l.text}</p>
          )}
        </li>
      ))}
    </ul>
  );
}

function AssistantView({ chat, onChat, onPerson }: { chat: AssistantChat; onChat: (c: AssistantChat) => void; onPerson: () => void }) {
  const state = useAppState();
  const [text, setText] = useState("");
  const last = chat.lines[chat.lines.length - 1];
  const noMatch = last?.from === "assistente" && last.text === SUPPORT_MSG.noMatch;
  const send = () => {
    if (!text.trim()) return;
    onChat(askAssistant(chat, state.role, text));
    setText("");
  };
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-muted/50 p-3 text-sm">
        <DemoBadge>{SUPPORT_MSG.demoAnswer}</DemoBadge>
        <p className="mt-2 text-muted-foreground">{SUPPORT_MSG.limits}</p>
      </div>
      {chat.lines.length === 0 && <p className="text-sm text-muted-foreground">Escreva a sua dúvida sobre como usar o Kuida.</p>}
      <ChatLines lines={chat.lines} />
      {chat.awaitingFeedback && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Resolveu?">
          <span className="text-sm font-semibold">Resolveu?</span>
          <Button variant="outline" className="min-h-11" onClick={() => onChat(answerFeedback(chat, true))}>Sim</Button>
          <Button variant="outline" className="min-h-11" onClick={() => onChat(answerFeedback(chat, false))}>Não</Button>
        </div>
      )}
      {noMatch && <Button variant="outline" className="min-h-11" onClick={onPerson}><UserRound className="size-4" aria-hidden />Falar com uma pessoa</Button>}
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Label htmlFor="ajuda-pergunta">Sua dúvida</Label>
        <Textarea id="ajuda-pergunta" value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Ex.: como convido uma professora?" />
        <Button type="submit" className="min-h-11" disabled={!text.trim()}>Enviar</Button>
      </form>
    </div>
  );
}

// ---------- abrir chamado ----------

interface Draft {
  subject: string;
  note?: string;
  urgentTopic?: string;
  chat: SupportChatLine[];
}

function TicketForm({ draft, origin, onSent }: { draft: Draft; origin: string; onSent: (number: number) => void }) {
  const [subject, setSubject] = useState(draft.subject);
  const [description, setDescription] = useState("");
  const submit = () => {
    try {
      const t = openSupportTicket({ subject, description, origin, chat: draft.chat, ...(draft.urgentTopic ? { urgentTopic: draft.urgentTopic } : {}) });
      onSent(t.number);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {draft.note && <p role="status" className="rounded-xl border border-border bg-muted/50 p-3 text-sm">{draft.note}</p>}
      <p className="rounded-xl border border-accent bg-accent/30 p-3 text-sm font-semibold text-accent-foreground">{SUPPORT_MSG.noChildData}</p>
      <div className="space-y-1.5">
        <Label htmlFor="chamado-assunto">Assunto</Label>
        <Input id="chamado-assunto" value={subject} onChange={(e) => setSubject(e.target.value)} className="min-h-11" maxLength={80} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="chamado-descricao">Descrição</Label>
        <Textarea id="chamado-descricao" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="O que você tentou fazer e o que aconteceu?" />
      </div>
      <p className="text-sm"><span className="font-semibold">Tela de origem:</span> {origin}</p>
      {draft.chat.length > 0 && (
        <details className="rounded-xl border border-border p-3 text-sm">
          <summary className="focus-calm cursor-pointer font-semibold">Conversa com o assistente anexada ({draft.chat.length} mensagens)</summary>
          <div className="mt-3"><ChatLines lines={draft.chat} /></div>
        </details>
      )}
      <Button type="submit" className="min-h-11">Enviar chamado</Button>
    </form>
  );
}

// ---------- painel lateral ----------

type View = "inicio" | "assistente" | "portas" | "chamado" | "enviado";

/** Botão "Ajuda" do topo de todas as telas, para todos os perfis. */
export function HelpButton() {
  const state = useAppState();
  const family = state.role === "responsavel";
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search as Record<string, unknown> });
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("inicio");
  const [query, setQuery] = useState("");
  const [chat, setChat] = useState<AssistantChat>(newChat);
  const [draft, setDraft] = useState<Draft>({ subject: "", chat: [] });
  const [sent, setSent] = useState<number | null>(null);

  const start = (v: PanelView) => {
    setQuery("");
    setChat(newChat());
    setDraft({ subject: "", chat: [] });
    setSent(null);
    setView(v === "pessoa" ? (family ? "portas" : "chamado") : v);
    setOpen(true);
  };
  useEffect(() => {
    const on = (e: Event) => start((e as CustomEvent<PanelView>).detail);
    window.addEventListener(HELP_EVENT, on);
    return () => window.removeEventListener(HELP_EVENT, on);
  });

  const suggested = useMemo(() => suggestedArticles(state.role, pathname), [state.role, pathname]);
  const found = useMemo(() => searchArticles(state.role, query), [state.role, query]);
  const toPerson = (c: AssistantChat = chat) => {
    setDraft({ subject: c.escalation?.subject ?? "", chat: c.lines, ...(c.escalation ? { note: c.escalation.note } : {}), ...(c.escalation?.urgentTopic ? { urgentTopic: c.escalation.urgentTopic } : {}) });
    setView(family && !c.lines.length ? "portas" : "chamado");
  };
  const onChat = (c: AssistantChat) => {
    setChat(c);
    if (c.escalation) toPerson(c);
  };
  const close = () => setOpen(false);
  const filho = typeof search["filho"] === "string" ? search["filho"] : undefined;

  const ticketsLink = family ? (
    <Link to="/familia/ajuda" search={{ aba: "chamados" }} onClick={close} className="focus-calm inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Meus chamados</Link>
  ) : (
    <Link to="/ajuda" search={{ aba: "chamados" }} onClick={close} className="focus-calm inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Meus chamados</Link>
  );
  const centerLink = family ? (
    <Link to="/familia/ajuda" onClick={close} className="focus-calm inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Central de ajuda</Link>
  ) : (
    <Link to="/ajuda" onClick={close} className="focus-calm inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">Central de ajuda</Link>
  );

  const titles: Record<View, string> = {
    inicio: "Ajuda",
    assistente: "Assistente do Kuida",
    portas: "Falar com uma pessoa",
    chamado: "Abrir chamado",
    enviado: "Chamado aberto",
  };

  return (
    <Sheet open={open} onOpenChange={(o) => (o ? start("inicio") : setOpen(false))}>
      <SheetTrigger asChild>
        <Button variant="outline" className="min-h-11 shrink-0 gap-1.5 bg-card px-3">
          <LifeBuoy className="size-4" aria-hidden />
          Ajuda
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle>{titles[view]}</SheetTitle>
          <SheetDescription>
            {view === "inicio" ? `Artigos para ${ROLE_LABEL[state.role]} nesta tela: ${screenLabel(pathname)}.` : "Ajuda para usar o Kuida. Dúvidas sobre uma criança são com a escola."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-4">
          {view !== "inicio" && view !== "enviado" && (
            <Button variant="ghost" className="-ml-2 min-h-11" onClick={() => setView("inicio")}><ArrowLeft className="size-4" aria-hidden />Voltar</Button>
          )}

          {view === "inicio" && (
            <>
              <ArticleSearch id="ajuda-busca-painel" value={query} onChange={setQuery} />
              <section aria-label={query.trim() ? "Resultado da busca" : "Artigos para esta tela"} className="space-y-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{query.trim() ? "Resultado da busca" : "Para esta tela"}</h3>
                {(query.trim() ? found.slice(0, 8) : suggested).map((a) => <ArticleItem key={a.id} article={a} />)}
                {query.trim() && found.length === 0 && <p className="text-sm text-muted-foreground">Nenhum artigo com essas palavras.</p>}
              </section>
              <div className="grid gap-2">
                <Button className="min-h-12 justify-start" onClick={() => setView("assistente")}><MessageCircleQuestion className="size-4" aria-hidden />Conversar com o assistente do Kuida</Button>
                <Button variant="outline" className="min-h-12 justify-start" onClick={() => toPerson()}><UserRound className="size-4" aria-hidden />Falar com uma pessoa</Button>
              </div>
              <div className="flex flex-wrap gap-x-5">{centerLink}{ticketsLink}</div>
            </>
          )}

          {view === "assistente" && <AssistantView chat={chat} onChat={onChat} onPerson={() => toPerson()} />}

          {view === "portas" && (
            <div className="grid gap-3">
              <Link
                to="/familia"
                search={{ ...(filho ? { filho } : {}), aba: "recados" }}
                onClick={close}
                className="focus-calm card-calm grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4"
              >
                <School className="size-6 text-primary" aria-hidden />
                <span><span className="block font-semibold">Dúvida sobre meu filho ou a escola</span><span className="block text-sm text-muted-foreground">Abre os recados e as conversas com a escola.</span></span>
              </Link>
              <button type="button" onClick={() => setView("chamado")} className="focus-calm card-calm grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4 text-left">
                <Smartphone className="size-6 text-primary" aria-hidden />
                <span><span className="block font-semibold">Problema para entrar ou usar o app</span><span className="block text-sm text-muted-foreground">Abre um chamado para o suporte do Kuida.</span></span>
              </button>
            </div>
          )}

          {view === "chamado" && <TicketForm key={draft.subject + draft.chat.length} draft={draft} origin={screenLabel(pathname)} onSent={(n) => { setSent(n); setView("enviado"); }} />}

          {view === "enviado" && (
            <div role="status" className="space-y-3">
              <p className="text-base font-semibold">Chamado nº {sent} aberto.</p>
              <p className="text-sm text-muted-foreground">Situação: Novo. Você acompanha a resposta em “Meus chamados”.</p>
              {ticketsLink}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---------- Meus chamados ----------

function TicketCard({ t }: { t: TicketView }) {
  const [text, setText] = useState("");
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const run = (fn: () => void, ok?: string) => {
    try {
      fn();
      setText("");
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <details className="card-calm p-4">
      <summary className="focus-calm grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <span className="min-w-0">
          <span className="block font-semibold">Chamado nº {t.number}: {t.subject}</span>
          <span className="block text-xs text-muted-foreground">
            Aberto em {formatStepMoment(t.createdAt)} · {t.origin}
            {!t.mine ? ` · ${t.ownerName} (${ROLE_LABEL[t.ownerRole]})` : ""}
          </span>
        </span>
        <Badge variant={t.status === "resolvido" ? "secondary" : "outline"} className="shrink-0">{TICKET_STATUS_LABEL[t.status]}</Badge>
      </summary>

      <div className="mt-4 space-y-4 text-sm">
        {t.urgentTopic && <p className="text-xs font-semibold text-muted-foreground">Assunto que vai direto para uma pessoa: {t.urgentTopic}</p>}
        <ul className="space-y-3" aria-label={`Conversa do chamado nº ${t.number}`}>
          <li className="rounded-2xl bg-primary/10 p-3">
            <p className="mb-1 text-xs font-semibold text-muted-foreground">{t.mine ? "Você" : t.ownerName} · {formatStepMoment(t.createdAt)}</p>
            <p className="whitespace-pre-wrap leading-relaxed">{t.description}</p>
          </li>
          {t.messages.map((m) => (
            <li key={m.id} className={m.from === "pessoa" ? "rounded-2xl bg-primary/10 p-3" : "rounded-2xl border border-border bg-card p-3"}>
              <p className="mb-1 text-xs font-semibold text-muted-foreground">{m.from === "pessoa" && t.mine ? "Você" : m.author} · {formatStepMoment(m.at)}</p>
              <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
            </li>
          ))}
        </ul>
        {t.chat.length > 0 && (
          <details className="rounded-xl border border-border p-3">
            <summary className="focus-calm cursor-pointer font-semibold">Conversa com o assistente anexada ({t.chat.length} mensagens)</summary>
            <div className="mt-3"><ChatLines lines={t.chat} /></div>
          </details>
        )}

        {t.mine && t.status === "aguardando_voce" && <p role="status" className="font-semibold">{SUPPORT_MSG.waitingYou}</p>}

        {(t.canReply || t.canReopen) && (
          <div className="space-y-2">
            <Label htmlFor={`resp-${t.id}`}>{t.canReopen ? "Por que você quer reabrir?" : "Sua resposta"}</Label>
            <Textarea id={`resp-${t.id}`} value={text} onChange={(e) => setText(e.target.value)} rows={2} />
            <p className="text-xs text-muted-foreground">{SUPPORT_MSG.noChildData}{t.canReopen ? " Dá para reabrir em até 7 dias depois de resolvido." : ""}</p>
            {t.canReply && <Button className="min-h-11" disabled={!text.trim()} onClick={() => run(() => replySupportTicket(t.id, text), "Resposta enviada")}>Responder</Button>}
            {t.canReopen && <Button variant="outline" className="min-h-11" disabled={!text.trim()} onClick={() => run(() => reopenSupportTicket(t.id, text), "Chamado reaberto")}>Reabrir chamado</Button>}
          </div>
        )}
        {t.mine && t.status === "resolvido" && !t.canReopen && <p className="text-xs text-muted-foreground">{SUPPORT_MSG.reopenExpired}</p>}

        {t.canRate && (
          <div className="space-y-2 rounded-xl border border-border p-3">
            <p className="font-semibold">Como foi o atendimento?</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nota do atendimento">
              {[1, 2, 3, 4, 5].map((n) => (
                <Button key={n} type="button" variant={rating === n ? "default" : "outline"} className="size-11 p-0" aria-label={`Nota ${n} de 5`} aria-pressed={rating === n} onClick={() => setRating(n)}>{n}</Button>
              ))}
            </div>
            <Label htmlFor={`nota-${t.id}`}>Quer contar mais? (opcional)</Label>
            <Textarea id={`nota-${t.id}`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
            <Button className="min-h-11" disabled={!rating} onClick={() => run(() => rateSupportTicket(t.id, rating, note), "Avaliação enviada")}>Enviar avaliação</Button>
          </div>
        )}
        {t.rating !== undefined && (
          <p className="flex items-center gap-1.5"><Star className="size-4 text-primary" aria-hidden />Avaliação do atendimento: {t.rating} de 5{t.ratingNote ? ` — ${t.ratingNote}` : ""}</p>
        )}

        {t.canSimulate && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button variant="outline" className="min-h-11" onClick={() => run(() => simulateSupport(t.id))}>Simular resposta do suporte</Button>
            <DemoBadge />
          </div>
        )}
      </div>
    </details>
  );
}

export function MyTickets() {
  const state = useAppState();
  const mine = getMyTickets(state);
  const team = getTeamTickets(state);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Só você vê os seus chamados.{state.role === "direcao" ? " A direção vê também os da equipe da escola, nunca os da família." : ""}</p>
        <Button className="min-h-11" onClick={() => openHelp("pessoa")}>Abrir chamado</Button>
      </div>
      <section aria-label="Meus chamados" className="space-y-2">
        {mine.length === 0 && <p className="card-calm p-4 text-sm text-muted-foreground">Você ainda não abriu nenhum chamado.</p>}
        {mine.map((t) => <TicketCard key={t.id} t={t} />)}
      </section>
      {state.role === "direcao" && (
        <section aria-label="Chamados da equipe da escola" className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Chamados da equipe da escola</h2>
          {team.length === 0 && <p className="card-calm p-4 text-sm text-muted-foreground">Ninguém da equipe abriu chamado.</p>}
          {team.map((t) => <TicketCard key={t.id} t={t} />)}
        </section>
      )}
    </div>
  );
}

// ---------- Central de ajuda (página) ----------

export function HelpCenter({ tab, onTab }: { tab: "artigos" | "chamados"; onTab: (t: "artigos" | "chamados") => void }) {
  const state = useAppState();
  const [query, setQuery] = useState("");
  const all = articlesFor(state.role);
  const list = query.trim() ? searchArticles(state.role, query) : all;
  const groups = [...new Set(list.map((a) => a.group))];
  const open = getMyTickets(state).filter((t) => t.status !== "resolvido").length;
  return (
    <Tabs value={tab} onValueChange={(v) => onTab(v as "artigos" | "chamados")}>
      <TabsList className="mb-4">
        <TabsTrigger value="artigos" className="min-h-11">Artigos</TabsTrigger>
        <TabsTrigger value="chamados" className="min-h-11">Meus chamados{open ? ` (${open})` : ""}</TabsTrigger>
      </TabsList>
      <TabsContent value="artigos" className="space-y-5">
        <ArticleSearch id="ajuda-busca-central" value={query} onChange={setQuery} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Button className="min-h-12 justify-start" onClick={() => openHelp("assistente")}><MessageCircleQuestion className="size-4" aria-hidden />Conversar com o assistente do Kuida</Button>
          <Button variant="outline" className="min-h-12 justify-start" onClick={() => openHelp("pessoa")}><UserRound className="size-4" aria-hidden />Falar com uma pessoa</Button>
        </div>
        {query.trim() && list.length === 0 && <p className="text-sm text-muted-foreground">Nenhum artigo com essas palavras.</p>}
        {groups.map((g) => (
          <section key={g} aria-label={g}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{g}</h2>
            <div className="space-y-2">{list.filter((a) => a.group === g).map((a) => <ArticleItem key={a.id} article={a} />)}</div>
          </section>
        ))}
      </TabsContent>
      <TabsContent value="chamados"><MyTickets /></TabsContent>
    </Tabs>
  );
}
