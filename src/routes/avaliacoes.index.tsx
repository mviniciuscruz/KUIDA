import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ClipboardList, Lock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { SigiloNotice } from "@/components/SigiloNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  assessmentStatusList,
  canRequestAssessment,
  canSeeAssessmentDetails,
  createAssessment,
  requestAssessment,
  saveInstrument,
  useAppState,
  visibleStudents,
} from "@/data/store";
import { ASSESSMENT_STATUS_LABEL, DOMAINS, ROLE_LABEL, type Domain, type Instrument } from "@/data/types";

export const Route = createFileRoute("/avaliacoes/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Avaliações — Kuida" },
      { name: "description", content: "Caderno de avaliação da psicóloga escolar, com sigilo e autorização da família." },
      { property: "og:title", content: "Avaliações — Kuida" },
      { property: "og:description", content: "Organização das avaliações psicológicas escolares, sem conteúdo de testes." },
    ],
  }),
  component: AvaliacoesPage,
});

const fmt = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

function AvaliacoesPage() {
  const state = useAppState();
  return canSeeAssessmentDetails(state) ? <PsyView /> : <StaffView />;
}

/** Direção, Coordenação e Professora: só existência e status. */
function StaffView() {
  const state = useAppState();
  const list = assessmentStatusList(state);
  const students = visibleStudents(state);
  const name = (id: string) => state.db.students.find((s) => s.id === id)?.name ?? "";
  const [studentId, setStudentId] = useState("");
  const [facts, setFacts] = useState("");

  return (
    <div>
      <PageHeader
        title="Avaliações"
        description="Você vê apenas que existe uma avaliação e o status dela. O conteúdo é sigiloso e fica só com a psicóloga escolar."
      />
      <div className="mb-6 flex gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>Queixa, hipóteses, sessões, resultados, anexos e laudo não aparecem para Direção, Coordenação ou Professora.</p>
      </div>

      {canRequestAssessment(state) && (
        <section className="mb-6 rounded-xl border border-border bg-card p-5">
          <h2 className="mb-1 text-lg font-semibold">Solicitar avaliação</h2>
          <p className="mb-4 text-sm text-muted-foreground">Descreva fatos observados, sem rótulos ou hipóteses diagnósticas. O pedido entra na fila da psicóloga.</p>
          <div className="grid gap-3">
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger className="sm:w-80" aria-label="Aluno"><SelectValue placeholder="Escolha o aluno" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Textarea aria-label="Fatos observados" rows={3} value={facts} onChange={(e) => setFacts(e.target.value)} placeholder="Ex.: Nas últimas 3 semanas, levantou várias vezes durante as propostas de roda." />
            <Button
              className="w-fit"
              disabled={!studentId || !facts.trim()}
              onClick={() => { requestAssessment(studentId, facts.trim()); setFacts(""); setStudentId(""); toast.success("Pedido enviado à psicóloga escolar"); }}
            >
              Enviar pedido
            </Button>
          </div>
        </section>
      )}

      {list.length === 0 ? (
        <EmptyState icon={<ClipboardList className="size-6" aria-hidden />} title="Nenhuma avaliação" description="Não há avaliações para os alunos que você acompanha." />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {list.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <Link to="/alunos/$id" params={{ id: a.studentId }} className="focus-calm font-medium hover:underline">{name(a.studentId)}</Link>
              <Badge variant="secondary">{ASSESSMENT_STATUS_LABEL[a.status]}</Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PsyView() {
  return (
    <div>
      <PageHeader title="Caderno de avaliação" description="Seu espaço de trabalho como psicóloga escolar. Conteúdo sigiloso." />
      <SigiloNotice />
      <Tabs defaultValue="lista">
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          <TabsTrigger value="lista">Avaliações</TabsTrigger>
          <TabsTrigger value="nova">Nova avaliação</TabsTrigger>
          <TabsTrigger value="instrumentos">Meus instrumentos</TabsTrigger>
          <TabsTrigger value="acessos">Registro de acessos</TabsTrigger>
        </TabsList>
        <TabsContent value="lista"><PsyList /></TabsContent>
        <TabsContent value="nova"><NewAssessment /></TabsContent>
        <TabsContent value="instrumentos"><Instruments /></TabsContent>
        <TabsContent value="acessos"><AccessLog /></TabsContent>
      </Tabs>
    </div>
  );
}

function PsyList() {
  const state = useAppState();
  const name = (id: string) => state.db.students.find((s) => s.id === id)?.name ?? "";
  const list = [...state.db.assessments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <div className="grid gap-3">
      {list.map((a) => (
        <Link key={a.id} to="/avaliacoes/$id" params={{ id: a.id }} className="focus-calm block rounded-xl border border-border bg-card p-4 hover:bg-muted/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{name(a.studentId)}</span>
            <Badge variant={a.status === "concluida" ? "secondary" : "outline"}>{ASSESSMENT_STATUS_LABEL[a.status]}</Badge>
          </div>
          <p className="mt-1 text-sm">{a.complaintSummary || "Sem queixa resumida"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Solicitada por {a.requestedBy} ({a.referredBy}) em {fmt(a.requestedAt)} · Atualizada em {fmt(a.updatedAt)}
          </p>
        </Link>
      ))}
    </div>
  );
}

function NewAssessment() {
  const state = useAppState();
  const navigate = useNavigate();
  const [f, setF] = useState({ studentId: "", complaintSummary: "", complaint: "", referredBy: "", hypotheses: "", authDate: "", guardian: "", termFile: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const hasAuth = !!(f.authDate && f.guardian && f.termFile);

  return (
    <section className="grid max-w-2xl gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <Label>Aluno</Label>
        <Select value={f.studentId} onValueChange={(v) => setF({ ...f, studentId: v })}>
          <SelectTrigger aria-label="Aluno"><SelectValue placeholder="Escolha o aluno" /></SelectTrigger>
          <SelectContent>{state.db.students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div><Label htmlFor="qr">Queixa resumida</Label><Input id="qr" value={f.complaintSummary} onChange={set("complaintSummary")} /></div>
      <div><Label htmlFor="q">Queixa</Label><Textarea id="q" rows={3} value={f.complaint} onChange={set("complaint")} /></div>
      <div><Label htmlFor="enc">Quem encaminhou</Label><Input id="enc" value={f.referredBy} onChange={set("referredBy")} placeholder="Família, professora, coordenação…" /></div>
      <div><Label htmlFor="hip">Hipóteses a investigar</Label><Textarea id="hip" rows={3} value={f.hypotheses} onChange={set("hypotheses")} /></div>
      <fieldset className="grid gap-3 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-semibold">Autorização da família (obrigatória para agendar sessões)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="ad">Data</Label><Input id="ad" type="date" value={f.authDate} onChange={set("authDate")} /></div>
          <div><Label htmlFor="ag">Responsável que autorizou</Label><Input id="ag" value={f.guardian} onChange={set("guardian")} /></div>
        </div>
        <div>
          <Label htmlFor="at">Termo de autorização</Label>
          <Input id="at" type="file" onChange={(e) => setF({ ...f, termFile: e.target.files?.[0]?.name ?? "" })} />
        </div>
        {!hasAuth && <p className="text-xs text-muted-foreground">Sem autorização completa, a avaliação fica como "Aguardando autorização da família".</p>}
      </fieldset>
      <Button
        className="w-fit"
        disabled={!f.studentId || !f.complaint.trim()}
        onClick={() => {
          const id = createAssessment({
            studentId: f.studentId, complaintSummary: f.complaintSummary, complaint: f.complaint,
            referredBy: f.referredBy || "Psicóloga escolar", hypotheses: f.hypotheses,
            authorization: hasAuth ? { date: f.authDate, guardian: f.guardian, termFile: f.termFile } : undefined,
          });
          toast.success("Avaliação criada");
          navigate({ to: "/avaliacoes/$id", params: { id } });
        }}
      >
        Criar avaliação
      </Button>
    </section>
  );
}

function Instruments() {
  const state = useAppState();
  const blank: Instrument = { id: "", name: "", publisher: "", domain: DOMAINS[0], ageRange: "" };
  const [draft, setDraft] = useState<Instrument>(blank);
  return (
    <div className="grid gap-5">
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="mb-3 text-lg font-semibold">{draft.id ? "Editar instrumento" : "Cadastrar instrumento"}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="in">Nome</Label><Input id="in" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
          <div><Label htmlFor="ip">Editora</Label><Input id="ip" value={draft.publisher} onChange={(e) => setDraft({ ...draft, publisher: e.target.value })} /></div>
          <div>
            <Label>Domínio</Label>
            <Select value={draft.domain} onValueChange={(v) => setDraft({ ...draft, domain: v as Domain })}>
              <SelectTrigger aria-label="Domínio"><SelectValue /></SelectTrigger>
              <SelectContent>{DOMAINS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label htmlFor="ia">Faixa etária</Label><Input id="ia" value={draft.ageRange} onChange={(e) => setDraft({ ...draft, ageRange: e.target.value })} /></div>
          <div><Label htmlFor="is">Situação no SATEPSI conferida em</Label><Input id="is" type="date" value={draft.satepsiCheckedAt ?? ""} onChange={(e) => setDraft({ ...draft, satepsiCheckedAt: e.target.value })} /></div>
        </div>
        <div className="mt-4 flex gap-2">
          <Button disabled={!draft.name.trim()} onClick={() => { saveInstrument({ ...draft, id: draft.id || `ins-${Date.now()}` }); setDraft(blank); toast.success("Instrumento salvo"); }}>Salvar</Button>
          {draft.id && <Button variant="outline" onClick={() => setDraft(blank)}>Cancelar</Button>}
        </div>
      </section>
      {DOMAINS.map((d) => {
        const items = state.db.instruments.filter((i) => i.domain === d);
        if (!items.length) return null;
        return (
          <section key={d}>
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{d}</h3>
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {items.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                  <span><span className="font-medium">{i.name}</span> <span className="text-muted-foreground">· {i.publisher} · {i.ageRange}</span></span>
                  <span className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">
                      {i.satepsiCheckedAt ? `Situação no SATEPSI conferida em ${fmt(i.satepsiCheckedAt)}` : "SATEPSI ainda não conferido"}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => setDraft(i)}>Editar</Button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function AccessLog() {
  const state = useAppState();
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card text-sm">
      {state.db.accessLog.map((l) => (
        <li key={l.id} className="flex flex-wrap justify-between gap-2 p-3">
          <span><span className="font-medium">{l.by}</span> <span className="text-muted-foreground">({ROLE_LABEL[l.role]})</span> · {l.what}</span>
          <span className="text-xs text-muted-foreground">{l.at}</span>
        </li>
      ))}
    </ul>
  );
}
