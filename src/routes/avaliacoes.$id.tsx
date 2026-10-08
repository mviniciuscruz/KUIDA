import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileDown, Lock, Pause, Play, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { SigiloNotice } from "@/components/SigiloNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  canScheduleSession,
  canSeeAssessmentDetails,
  getState,
  logAccess,
  scheduleSession,
  updateAssessment,
  useAppState,
} from "@/data/store";
import {
  ASSESSMENT_STATUS_LABEL,
  DOMAINS,
  REPORT_SECTIONS,
  type Assessment,
  type AssessmentStatus,
} from "@/data/types";

export const Route = createFileRoute("/avaliacoes/$id")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Avaliação — Kuida" },
      { name: "description", content: "Avaliação psicológica escolar — conteúdo sigiloso." },
      { property: "og:title", content: "Avaliação — Kuida" },
      { property: "og:description", content: "Caderno de avaliação da psicóloga escolar." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AssessmentPage,
});

const fmt = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

function AssessmentPage() {
  const { id } = Route.useParams();
  const state = useAppState();
  const a = state.db.assessments.find((x) => x.id === id);
  const allowed = canSeeAssessmentDetails(state);
  const logged = useRef("");

  useEffect(() => {
    // usa o estado real (pós-hidratação), não o instantâneo do servidor
    const real = getState();
    const key = `${id}-${real.role}`;
    if (logged.current === key) return;
    logged.current = key;
    logAccess(canSeeAssessmentDetails(real) ? `Abriu a avaliação ${id}` : `Tentou abrir a avaliação ${id} (bloqueado)`);
  }, [id, state.role, allowed]);

  if (!allowed) {
    return (
      <EmptyState
        icon={<Lock className="size-6" aria-hidden />}
        title="Conteúdo sigiloso"
        description="Somente a psicóloga escolar pode abrir os detalhes desta avaliação."
      />
    );
  }
  if (!a) return <EmptyState title="Avaliação não encontrada" description="Volte para a lista de avaliações." />;

  const student = state.db.students.find((s) => s.id === a.studentId);
  const upd = (m: (x: Assessment) => void) => updateAssessment(a.id, m);

  return (
    <div>
      <Link to="/avaliacoes" className="focus-calm mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Avaliações
      </Link>
      <PageHeader
        title={student?.name ?? "Aluno"}
        description={`Solicitada por ${a.requestedBy} (${a.referredBy}) em ${fmt(a.requestedAt)}`}
        action={
          <Select value={a.status} onValueChange={(v) => upd((x) => { x.status = v as AssessmentStatus; })}>
            <SelectTrigger className="w-64 bg-card" aria-label="Status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(Object.keys(ASSESSMENT_STATUS_LABEL) as AssessmentStatus[]).map((s) => (
                <SelectItem key={s} value={s}>{ASSESSMENT_STATUS_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />
      <SigiloNotice />

      <Tabs defaultValue="demanda">
        <TabsList className="mb-4 flex h-auto w-full flex-wrap justify-start gap-1 bg-surface p-1">
          <TabsTrigger value="demanda">Demanda</TabsTrigger>
          <TabsTrigger value="bateria">Bateria</TabsTrigger>
          <TabsTrigger value="sessoes">Sessões</TabsTrigger>
          <TabsTrigger value="resultados">Resultados</TabsTrigger>
          <TabsTrigger value="documento">Documento</TabsTrigger>
          <TabsTrigger value="devolutiva">Devolutiva</TabsTrigger>
          <TabsTrigger value="compartilhar">Compartilhar com a escola</TabsTrigger>
        </TabsList>
        <TabsContent value="demanda"><Demanda a={a} /></TabsContent>
        <TabsContent value="bateria"><Bateria a={a} /></TabsContent>
        <TabsContent value="sessoes"><Sessoes a={a} /></TabsContent>
        <TabsContent value="resultados"><Resultados a={a} /></TabsContent>
        <TabsContent value="documento"><Documento a={a} studentName={student?.name ?? ""} /></TabsContent>
        <TabsContent value="devolutiva"><Devolutiva a={a} /></TabsContent>
        <TabsContent value="compartilhar"><Compartilhar a={a} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Card({ children, title, description }: { children: React.ReactNode; title?: string; description?: string }) {
  return (
    <section className="mb-4 rounded-xl border border-border bg-card p-5">
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {description && <p className="mb-3 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  );
}

function Demanda({ a }: { a: Assessment }) {
  const [f, setF] = useState({ complaintSummary: a.complaintSummary, complaint: a.complaint, referredBy: a.referredBy, hypotheses: a.hypotheses });
  const [auth, setAuth] = useState(a.authorization ?? { date: "", guardian: "", termFile: "" });
  return (
    <>
      <Card title="Demanda">
        <div className="grid gap-3">
          <div><Label htmlFor="qr">Queixa resumida</Label><Input id="qr" value={f.complaintSummary} onChange={(e) => setF({ ...f, complaintSummary: e.target.value })} /></div>
          <div><Label htmlFor="q">Queixa</Label><Textarea id="q" rows={3} value={f.complaint} onChange={(e) => setF({ ...f, complaint: e.target.value })} /></div>
          <div><Label htmlFor="r">Quem encaminhou</Label><Input id="r" value={f.referredBy} onChange={(e) => setF({ ...f, referredBy: e.target.value })} /></div>
          <div><Label htmlFor="h">Hipóteses a investigar</Label><Textarea id="h" rows={3} value={f.hypotheses} onChange={(e) => setF({ ...f, hypotheses: e.target.value })} /></div>
          <Button className="w-fit" onClick={() => { updateAssessment(a.id, (x) => Object.assign(x, f)); toast.success("Demanda salva"); }}>Salvar</Button>
        </div>
      </Card>
      <Card title="Autorização da família" description="Obrigatória. Sem autorização registrada não é possível agendar sessões.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="ad">Data</Label><Input id="ad" type="date" value={auth.date} onChange={(e) => setAuth({ ...auth, date: e.target.value })} /></div>
          <div><Label htmlFor="ag">Responsável que autorizou</Label><Input id="ag" value={auth.guardian} onChange={(e) => setAuth({ ...auth, guardian: e.target.value })} /></div>
          <div className="sm:col-span-2">
            <Label htmlFor="at">Termo de autorização</Label>
            <Input id="at" type="file" onChange={(e) => setAuth({ ...auth, termFile: e.target.files?.[0]?.name ?? auth.termFile })} />
            {auth.termFile && <p className="mt-1 text-xs text-muted-foreground">Anexo: {auth.termFile}</p>}
          </div>
        </div>
        <Button
          className="mt-3"
          disabled={!auth.date || !auth.guardian || !auth.termFile}
          onClick={() => {
            updateAssessment(a.id, (x) => {
              x.authorization = auth;
              if (x.status === "solicitada" || x.status === "aguardando_autorizacao") x.status = "em_andamento";
            });
            toast.success("Autorização registrada");
          }}
        >
          Registrar autorização
        </Button>
      </Card>
    </>
  );
}

function Bateria({ a }: { a: Assessment }) {
  const state = useAppState();
  const chosen = new Map(a.battery.map((b) => [b.instrumentId, b.justification]));
  return (
    <Card title="Planejamento da bateria" description="Escolha instrumentos do seu catálogo e justifique a escolha em relação à queixa.">
      <p className="mb-4 rounded-lg bg-muted/50 p-3 text-sm"><span className="font-medium">Queixa:</span> {a.complaint || "—"}</p>
      {DOMAINS.map((d) => {
        const items = state.db.instruments.filter((i) => i.domain === d);
        if (!items.length) return null;
        return (
          <div key={d} className="mb-4">
            <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{d}</h3>
            <ul className="grid gap-2">
              {items.map((i) => {
                const on = chosen.has(i.id);
                return (
                  <li key={i.id} className="rounded-lg border border-border p-3">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <Checkbox
                        checked={on}
                        onCheckedChange={(c) => updateAssessment(a.id, (x) => {
                          x.battery = c ? [...x.battery, { instrumentId: i.id, justification: "" }] : x.battery.filter((b) => b.instrumentId !== i.id);
                        })}
                      />
                      {i.name} <span className="font-normal text-muted-foreground">· {i.ageRange}</span>
                    </label>
                    {on && (
                      <Textarea
                        className="mt-2"
                        rows={2}
                        aria-label={`Justificativa para ${i.name}`}
                        placeholder="Justificativa ligada à queixa"
                        defaultValue={chosen.get(i.id)}
                        onBlur={(e) => updateAssessment(a.id, (x) => {
                          const b = x.battery.find((y) => y.instrumentId === i.id);
                          if (b) b.justification = e.target.value;
                        })}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </Card>
  );
}

function Timer() {
  const [sec, setSec] = useState(0);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [on]);
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-2xl tabular-nums" aria-live="off">{mm}:{ss}</span>
      <Button size="sm" variant="outline" onClick={() => setOn(!on)} aria-label={on ? "Pausar" : "Iniciar"}>
        {on ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => { setOn(false); setSec(0); }} aria-label="Zerar"><RotateCcw className="size-4" /></Button>
    </div>
  );
}

function Sessoes({ a }: { a: Assessment }) {
  const state = useAppState();
  const [date, setDate] = useState("");
  const allowed = canScheduleSession(a);
  const insName = (id: string) => state.db.instruments.find((i) => i.id === id)?.name ?? id;
  const battery = a.battery.map((b) => b.instrumentId);

  return (
    <>
      <Card title="Cronômetro" description="Cronômetro simples e genérico, não ligado a nenhum teste.">
        <Timer />
      </Card>
      <Card title="Agendar sessão">
        {!allowed && <p className="mb-3 text-sm text-attention-foreground">Registre a autorização da família (aba Demanda) antes de agendar sessões.</p>}
        <div className="flex flex-wrap gap-2">
          <Input type="date" className="w-48" value={date} disabled={!allowed} onChange={(e) => setDate(e.target.value)} aria-label="Data da sessão" />
          <Button disabled={!allowed || !date} onClick={() => { const r = scheduleSession(a.id, date); r.ok ? toast.success("Sessão agendada") : toast.error(r.error); setDate(""); }}>Agendar</Button>
        </div>
      </Card>
      {a.sessions.map((s) => (
        <Card key={s.id} title={`Sessão de ${fmt(s.date)}`}>
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={s.done} onCheckedChange={(v) => updateAssessment(a.id, (x) => { const y = x.sessions.find((z) => z.id === s.id); if (y) y.done = v; })} />
                Realizada
              </label>
              <div className="flex items-center gap-2">
                <Label htmlFor={`d-${s.id}`}>Duração (min)</Label>
                <Input id={`d-${s.id}`} type="number" className="w-24" defaultValue={s.durationMin ?? ""} onBlur={(e) => updateAssessment(a.id, (x) => { const y = x.sessions.find((z) => z.id === s.id); if (y) y.durationMin = e.target.value ? Number(e.target.value) : undefined; })} />
              </div>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Instrumentos aplicados</p>
              {battery.length === 0 ? <p className="text-xs text-muted-foreground">Planeje a bateria primeiro.</p> : (
                <div className="flex flex-wrap gap-3">
                  {battery.map((iid) => (
                    <label key={iid} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={s.instrumentIds.includes(iid)} onCheckedChange={(c) => updateAssessment(a.id, (x) => { const y = x.sessions.find((z) => z.id === s.id); if (y) y.instrumentIds = c ? [...y.instrumentIds, iid] : y.instrumentIds.filter((q) => q !== iid); })} />
                      {insName(iid)}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Label htmlFor={`o-${s.id}`}>Observações de comportamento durante a aplicação</Label>
              <Textarea id={`o-${s.id}`} rows={3} defaultValue={s.observations} onBlur={(e) => updateAssessment(a.id, (x) => { const y = x.sessions.find((z) => z.id === s.id); if (y) y.observations = e.target.value; })} />
            </div>
            <div>
              <Label htmlFor={`f-${s.id}`}>Anexos (foto de desenho, folha de resposta…)</Label>
              <Input id={`f-${s.id}`} type="file" multiple accept="image/*,.pdf" onChange={(e) => {
                const names = Array.from(e.target.files ?? []).map((f) => f.name);
                updateAssessment(a.id, (x) => { const y = x.sessions.find((z) => z.id === s.id); if (y) y.attachments.push(...names); });
              }} />
              {s.attachments.length > 0 && <ul className="mt-1 text-xs text-muted-foreground">{s.attachments.map((n, i) => <li key={i}>📎 {n}</li>)}</ul>}
            </div>
          </div>
        </Card>
      ))}
    </>
  );
}

function Resultados({ a }: { a: Assessment }) {
  const state = useAppState();
  const instruments = a.battery.map((b) => state.db.instruments.find((i) => i.id === b.instrumentId)).filter(Boolean);
  const [draft, setDraft] = useState({ instrumentId: "", indexName: "", value: "", classification: "", note: "" });
  const insName = (id: string) => state.db.instruments.find((i) => i.id === id)?.name ?? id;
  return (
    <Card title="Resultados" description="Campos livres preenchidos pela psicóloga a partir da correção feita com o material original. Nenhum cálculo automático.">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Instrumento</Label>
          <Select value={draft.instrumentId} onValueChange={(v) => setDraft({ ...draft, instrumentId: v })}>
            <SelectTrigger aria-label="Instrumento"><SelectValue placeholder="Da bateria planejada" /></SelectTrigger>
            <SelectContent>{instruments.map((i) => <SelectItem key={i!.id} value={i!.id}>{i!.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div><Label htmlFor="ix">Nome do índice ou escala</Label><Input id="ix" value={draft.indexName} onChange={(e) => setDraft({ ...draft, indexName: e.target.value })} /></div>
        <div><Label htmlFor="rv">Resultado</Label><Input id="rv" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} /></div>
        <div><Label htmlFor="rc">Classificação</Label><Input id="rc" value={draft.classification} onChange={(e) => setDraft({ ...draft, classification: e.target.value })} /></div>
        <div className="sm:col-span-2"><Label htmlFor="rn">Observação</Label><Textarea id="rn" rows={2} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></div>
      </div>
      <Button className="mt-3" disabled={!draft.instrumentId || !draft.indexName} onClick={() => {
        updateAssessment(a.id, (x) => x.results.push({ ...draft, id: `res-${Date.now()}` }));
        setDraft({ ...draft, indexName: "", value: "", classification: "", note: "" });
      }}>Adicionar resultado</Button>
      {a.results.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Instrumento</th><th className="pr-3">Índice/escala</th><th className="pr-3">Resultado</th><th className="pr-3">Classificação</th><th className="pr-3">Observação</th><th /></tr></thead>
            <tbody className="divide-y divide-border">
              {a.results.map((r) => (
                <tr key={r.id}>
                  <td className="py-2 pr-3">{insName(r.instrumentId)}</td><td className="pr-3">{r.indexName}</td><td className="pr-3">{r.value}</td><td className="pr-3">{r.classification}</td><td className="pr-3">{r.note}</td>
                  <td><Button size="sm" variant="ghost" onClick={() => updateAssessment(a.id, (x) => { x.results = x.results.filter((y) => y.id !== r.id); })}>Remover</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function Documento({ a, studentName }: { a: Assessment; studentName: string }) {
  const state = useAppState();
  const psy = state.db.psychologist;
  const [report, setReport] = useState(a.report);

  const exportPdf = async () => {
    updateAssessment(a.id, (x) => { x.report = report; });
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = 210, M = 20;
    let y = 22;
    const ensure = (h: number) => { if (y + h > 275) { doc.addPage(); y = 22; } };
    doc.setFont("helvetica", "bold"); doc.setFontSize(15);
    doc.text("Relatório psicológico", M, y); y += 7;
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    doc.text(`${state.db.school.name} · Aluno(a): ${studentName}`, M, y); y += 10;
    REPORT_SECTIONS.forEach((s) => {
      ensure(14);
      doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(s.label, M, y); y += 6;
      doc.setFont("helvetica", "normal"); doc.setFontSize(10.5);
      const lines = doc.splitTextToSize(report[s.key] || "—", W - 2 * M) as string[];
      lines.forEach((l) => { ensure(5.5); doc.text(l, M, y); y += 5.2; });
      y += 4;
    });
    ensure(24); y += 10;
    doc.line(M, y, M + 70, y); y += 5;
    doc.setFont("helvetica", "bold"); doc.text(psy.name, M, y); y += 5;
    doc.setFont("helvetica", "normal"); doc.text(`Psicóloga escolar · ${psy.crp}`, M, y);
    doc.save(`relatorio-${studentName.toLowerCase().replace(/\s+/g, "-")}.pdf`);
    logAccess(`Exportou o relatório da avaliação ${a.id} em PDF`);
  };

  return (
    <Card title="Laudo / relatório psicológico" description={`Assinado por ${psy.name} · ${psy.crp}`}>
      <div className="grid gap-4">
        {REPORT_SECTIONS.map((s) => (
          <div key={s.key}>
            <Label htmlFor={`rep-${s.key}`}>{s.label}</Label>
            <Textarea id={`rep-${s.key}`} rows={4} value={report[s.key]} onChange={(e) => setReport({ ...report, [s.key]: e.target.value })} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => { updateAssessment(a.id, (x) => { x.report = report; }); toast.success("Documento salvo"); }}>Salvar</Button>
        <Button onClick={exportPdf}><FileDown className="mr-1 size-4" aria-hidden /> Exportar PDF</Button>
      </div>
    </Card>
  );
}

function Devolutiva({ a }: { a: Assessment }) {
  const [f, setF] = useState(a.feedback ?? { date: "", participants: "" });
  return (
    <Card title="Devolutiva à família">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="dd">Data</Label><Input id="dd" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
        <div><Label htmlFor="dp">Participantes</Label><Input id="dp" value={f.participants} onChange={(e) => setF({ ...f, participants: e.target.value })} /></div>
      </div>
      <Button className="mt-3" disabled={!f.date || !f.participants} onClick={() => { updateAssessment(a.id, (x) => { x.feedback = f; }); toast.success("Devolutiva registrada"); }}>Registrar devolutiva</Button>
      {a.feedback && <p className="mt-3 text-sm text-muted-foreground">Registrada: {fmt(a.feedback.date)} · {a.feedback.participants}</p>}
    </Card>
  );
}

function Compartilhar({ a }: { a: Assessment }) {
  const [text, setText] = useState(a.recommendations.text);
  return (
    <Card title="Recomendações pedagógicas" description="Texto separado do laudo. Só é visto pela escola se você decidir compartilhar. Não inclua pontuações nem diagnóstico.">
      <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} aria-label="Recomendações pedagógicas" />
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <Button variant="outline" onClick={() => { updateAssessment(a.id, (x) => { x.recommendations.text = text; }); toast.success("Recomendações salvas"); }}>Salvar texto</Button>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={a.recommendations.shared}
            onCheckedChange={(v) => { updateAssessment(a.id, (x) => { x.recommendations = { text, shared: v }; }); toast.success(v ? "Compartilhado com a escola" : "Compartilhamento retirado"); }}
          />
          Compartilhar com a escola
        </label>
        <Badge variant={a.recommendations.shared ? "secondary" : "outline"}>{a.recommendations.shared ? "Compartilhado" : "Não compartilhado"}</Badge>
      </div>
    </Card>
  );
}
