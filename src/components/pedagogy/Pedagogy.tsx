// Pedagógico com prova de origem: aba da ficha (parecer, mini-histórias, portfólio, campos),
// fila da coordenação, mapa da turma e o interruptor "Simular sem internet".
// As regras ficam em src/data/pedagogico.ts e src/data/offline.ts; aqui só a tela.
import { Link } from "@tanstack/react-router";
import { Printer, WifiOff } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Illustration, ILLUSTRATION_LABEL } from "@/components/pedagogy/Illustration";
import { ImageHiddenNote, PortfolioTimeline } from "@/components/pedagogy/PortfolioTimeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatStepMoment } from "@/data/caminho";
import { OFFLINE_NOTE, OFFLINE_WAITING } from "@/data/offline";
import { ILLUSTRATION_IDS, PEDAGOGY_MSG, PERIODS, STORY_MAX_RECORDS, isUsable, type ClassMap, type OriginView, type ReportView, type StoryView } from "@/data/pedagogico";
import {
  addReportSentence,
  approvePedagogyItem,
  buildStudentReport,
  canApprovePedagogy,
  canSharePedagogy,
  canWritePedagogy,
  confirmRecordFields,
  createMiniStory,
  getImageConsent,
  getOffline,
  getPedagogyQueue,
  getRecordFields,
  getStaffPortfolio,
  getStorySources,
  getStudentReports,
  getStudentStories,
  keepReportSentence,
  recordsOf,
  registerImageConsent,
  releasePedagogyItem,
  removeMiniStory,
  removeReportSentence,
  returnPedagogyItem,
  setOfflineMode,
  submitPedagogyItem,
  useAppState,
} from "@/data/store";
import { EXPERIENCE_FIELDS, PEDAGOGY_STATUS_LABEL, type ExperienceField, type PedagogyStatus, type Record_ } from "@/data/types";

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível salvar.");
const attempt = (fn: () => void, ok?: string) => {
  try {
    fn();
    if (ok) toast.success(ok);
    return true;
  } catch (e) {
    toast.error(errorText(e));
    return false;
  }
};
const day = (iso: string) => (iso ? formatStepMoment(iso.slice(0, 10)) : "");

function StatusBadge({ status, needsReview }: { status: PedagogyStatus; needsReview: boolean }) {
  return (
    <>
      <Badge variant="outline">{PEDAGOGY_STATUS_LABEL[status]}</Badge>
      {needsReview && <Badge className="bg-attention-soft text-attention-foreground">{PEDAGOGY_MSG.needsReview}</Badge>}
    </>
  );
}

// ---------- "Simular sem internet" ----------

/** Interruptor de demonstração usado na Rodada e no Áudio da turma. */
export function OfflineSwitch() {
  const state = useAppState();
  const off = getOffline(state);
  const toggle = (on: boolean) => {
    const sent = setOfflineMode(on);
    if (on) toast.message("Sem internet (simulado). O que você enviar fica guardado.");
    else toast.success(sent ? `Conexão de volta: ${sent} ${sent === 1 ? "envio feito" : "envios feitos"}, sem duplicar.` : "Conexão de volta. Não havia nada guardado.");
  };
  return (
    <section className="mb-4 rounded-xl border border-dashed border-border p-3" aria-label="Demonstração sem internet">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Label htmlFor="simular-offline" className="flex items-center gap-2 text-sm font-medium">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Simular sem internet
        </Label>
        <Switch id="simular-offline" checked={off.on} onCheckedChange={toggle} />
      </div>
      {(off.on || off.queue.length > 0) && (
        <div className="mt-2 text-sm">
          {off.queue.length > 0 && (
            <ul className="space-y-1">
              {off.queue.map((q) => (
                <li key={q.id} className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-honey text-honey-foreground">{OFFLINE_WAITING}</Badge>
                  <span>{q.label}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">{OFFLINE_NOTE}</p>
        </div>
      )}
    </section>
  );
}

// ---------- origem ----------

function OriginDialog({ origin, onClose }: { origin: OriginView | null; onClose: () => void }) {
  return (
    <Dialog open={!!origin} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registro de origem {origin?.n}</DialogTitle>
          <DialogDescription>O registro aprovado que sustenta esta frase. A família não vê este texto.</DialogDescription>
        </DialogHeader>
        {origin && (
          <div className="rounded-xl bg-surface p-3 text-sm">
            <p>{origin.text}</p>
            {!origin.missing && <p className="mt-2 text-xs text-muted-foreground">{day(origin.date)} · {origin.authorName}</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- parecer ----------

function FlowButtons({ kind, id, status, canEdit, approveBlock, needsReview }: { kind: "parecer" | "historia"; id: string; status: PedagogyStatus; canEdit: boolean; approveBlock: string | null; needsReview: boolean }) {
  const state = useAppState();
  const [returning, setReturning] = useState(false);
  const [comment, setComment] = useState("");
  const canApprove = canApprovePedagogy(state);
  const canShare = canSharePedagogy(state);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {canEdit && (
        <Button className="min-h-11" disabled={needsReview} onClick={() => attempt(() => submitPedagogyItem(kind, id), "Enviado para a coordenação.")}>
          Enviar para a coordenação
        </Button>
      )}
      {status === "em_aprovacao" && canApprove && (
        <Button className="min-h-11" disabled={!!approveBlock} onClick={() => attempt(() => approvePedagogyItem(kind, id), "Aprovado.")}>Aprovar</Button>
      )}
      {(status === "em_aprovacao" || status === "aprovado") && canApprove && (
        <Button variant="outline" className="min-h-11" disabled={approveBlock === PEDAGOGY_MSG.ownWork} onClick={() => setReturning(true)}>Devolver com comentário</Button>
      )}
      {status === "aprovado" && canShare && (
        <Button className="min-h-11" disabled={!!approveBlock} onClick={() => attempt(() => releasePedagogyItem(kind, id), "Liberado. A família já vê no portal.")}>Liberar para a família</Button>
      )}
      {(status === "em_aprovacao" || status === "aprovado") && canApprove && approveBlock && <span className="text-xs text-muted-foreground">{approveBlock}</span>}
      <Dialog open={returning} onOpenChange={setReturning}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Devolver com comentário</DialogTitle>
            <DialogDescription>A professora lê o comentário e ajusta o texto.</DialogDescription>
          </DialogHeader>
          <Label htmlFor={`devolver-${id}`}>O que ajustar</Label>
          <Textarea id={`devolver-${id}`} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setReturning(false)}>Cancelar</Button>
            <Button className="min-h-11" onClick={() => attempt(() => returnPedagogyItem(kind, id, comment), "Devolvido para a professora.") && (setReturning(false), setComment(""))}>Devolver</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ReportCard({ report }: { report: ReportView }) {
  const [origin, setOrigin] = useState<OriginView | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  return (
    <article className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-semibold">Parecer descritivo · {report.periodLabel}</h4>
        <StatusBadge status={report.status} needsReview={report.needsReview} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Montado por {report.authorName} em {formatStepMoment(report.createdAt)}
        {report.approvedBy ? ` · aprovado por ${report.approvedBy}` : ""}
      </p>
      {report.needsReview && (
        <p className="mt-3 rounded-lg bg-attention-soft p-3 text-sm text-attention-foreground" role="note">
          <span className="font-semibold">{PEDAGOGY_MSG.needsReview}. </span>
          {PEDAGOGY_MSG.needsReviewWhy}
        </p>
      )}
      {report.returnComment && (
        <p className="mt-3 rounded-lg bg-honey/20 p-3 text-sm" role="note">
          <span className="font-semibold">Comentário da coordenação: </span>
          {report.returnComment}
        </p>
      )}
      <div className="mt-4 space-y-4">
        {report.sections.map((sec) => (
          <section key={sec.key} aria-label={sec.label}>
            <h5 className="text-sm font-semibold text-primary">{sec.label}</h5>
            {sec.emptyPrompt && <p className="mt-1 text-sm text-muted-foreground">{sec.emptyPrompt}</p>}
            <ul className="mt-1 space-y-2">
              {sec.sentences.map((s) => (
                <li key={s.id} className="text-sm leading-relaxed">
                  {s.text}{" "}
                  {s.n !== null ? (
                    <button
                      type="button"
                      className="focus-calm inline-flex min-h-7 min-w-7 items-center justify-center rounded-full bg-secondary px-1.5 text-xs font-semibold text-secondary-foreground"
                      aria-label={`Abrir o registro de origem ${s.n}`}
                      onClick={() => setOrigin(report.origins.find((o) => o.n === s.n) ?? null)}
                    >
                      {s.n}
                    </button>
                  ) : (
                    <Badge variant="outline" className="text-[11px]">{PEDAGOGY_MSG.handwritten}</Badge>
                  )}
                  {s.issue && <span className="mt-1 block text-xs font-medium text-attention-foreground">{s.issue}</span>}
                  {report.canEdit && (
                    <span className="mt-1 flex flex-wrap gap-2">
                      <Button size="sm" variant="ghost" onClick={() => attempt(() => removeReportSentence(report.id, s.id))}>Tirar frase</Button>
                      {s.issue && <Button size="sm" variant="ghost" onClick={() => attempt(() => keepReportSentence(report.id, s.id), "Frase revista.")}>Revi e mantenho</Button>}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {report.canEdit && (
              <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <Label htmlFor={`frase-${report.id}-${sec.key}`} className="text-xs">Escrever uma frase sobre {sec.label}</Label>
                  <Textarea id={`frase-${report.id}-${sec.key}`} rows={2} value={drafts[sec.key] ?? ""} onChange={(e) => setDrafts((d) => ({ ...d, [sec.key]: e.target.value }))} className="mt-1" />
                </div>
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() => attempt(() => addReportSentence(report.id, sec.key, drafts[sec.key] ?? "")) && setDrafts((d) => ({ ...d, [sec.key]: "" }))}
                >
                  Acrescentar
                </Button>
              </div>
            )}
          </section>
        ))}
      </div>
      <FlowButtons kind="parecer" id={report.id} status={report.status} canEdit={report.canEdit} approveBlock={report.approveBlock} needsReview={report.needsReview} />
      <Button asChild variant="ghost" className="mt-1 min-h-11">
        <Link to="/parecer/$id" params={{ id: report.id }}>
          <Printer className="size-4" aria-hidden />
          Página de impressão
        </Link>
      </Button>
      <OriginDialog origin={origin} onClose={() => setOrigin(null)} />
    </article>
  );
}

function ReportsBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const reports = getStudentReports(studentId, state);
  const [periodId, setPeriodId] = useState(PERIODS[0]!.id);
  const canWrite = canWritePedagogy(state);
  return (
    <section className="card-calm p-5" aria-labelledby="parecer-origem">
      <h3 id="parecer-origem" className="text-lg font-semibold">Parecer descritivo com origem</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        O Kuida monta o rascunho só com registros aprovados desta criança. Cada frase tem um número que abre o registro de origem. Onde falta registro, ele pergunta em vez de preencher.
      </p>
      {canWrite && (
        <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <Label htmlFor="parecer-periodo">Período</Label>
            <Select value={periodId} onValueChange={setPeriodId}>
              <SelectTrigger id="parecer-periodo" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
              <SelectContent>{PERIODS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button className="min-h-11" onClick={() => attempt(() => buildStudentReport(studentId, periodId), "Rascunho montado com os registros aprovados.")}>Montar rascunho</Button>
        </div>
      )}
      <div className="mt-4 space-y-4">
        {reports.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há parecer com origem desta criança.</p>}
        {reports.map((r) => <ReportCard key={r.id} report={r} />)}
      </div>
    </section>
  );
}

// ---------- mini-histórias ----------

function StoryCard({ story }: { story: StoryView }) {
  const [origin, setOrigin] = useState<OriginView | null>(null);
  return (
    <article className="rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="font-semibold">{story.title}</h4>
        <StatusBadge status={story.status} needsReview={story.needsReview} />
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
        {story.illustrationId && <Illustration id={story.illustrationId} />}
        <p className="text-sm leading-relaxed">{story.text}</p>
      </div>
      {story.imageHidden && <ImageHiddenNote />}
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        Origem:
        {story.origins.map((o) => (
          <button key={o.n} type="button" aria-label={`Abrir o registro de origem ${o.n}`} className="focus-calm inline-flex min-h-7 min-w-7 items-center justify-center rounded-full bg-secondary px-1.5 font-semibold text-secondary-foreground" onClick={() => setOrigin(o)}>
            {o.n}
          </button>
        ))}
        <span>· {story.authorName}</span>
      </p>
      {story.needsReview && <p className="mt-2 text-sm font-medium text-attention-foreground">{PEDAGOGY_MSG.needsReviewWhy}</p>}
      {story.returnComment && <p className="mt-2 rounded-lg bg-honey/20 p-3 text-sm"><span className="font-semibold">Comentário da coordenação: </span>{story.returnComment}</p>}
      <FlowButtons kind="historia" id={story.id} status={story.status} canEdit={story.canEdit} approveBlock={story.approveBlock} needsReview={story.needsReview} />
      {story.canEdit && <Button variant="ghost" className="min-h-11" onClick={() => attempt(() => removeMiniStory(story.id), "Rascunho apagado.")}>Apagar rascunho</Button>}
      <OriginDialog origin={origin} onClose={() => setOrigin(null)} />
    </article>
  );
}

function NewStoryDialog({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const state = useAppState();
  const sources = getStorySources(studentId, state).slice(0, 12);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [recordIds, setRecordIds] = useState<string[]>([]);
  const [illustration, setIllustration] = useState("nenhuma");
  const [error, setError] = useState("");
  const submit = () => {
    try {
      createMiniStory({ studentId, title, text, recordIds, ...(illustration !== "nenhuma" ? { illustrationId: illustration } : {}) });
      toast.success("Mini-história salva como rascunho.");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova mini-história</DialogTitle>
          <DialogDescription>Escolha de 1 a {STORY_MAX_RECORDS} registros aprovados e conte o momento em poucas linhas. Outras crianças citadas viram "um colega".</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor="mh-titulo">Título</Label>
          <Input id="mh-titulo" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 min-h-11" />
        </div>
        <div>
          <Label htmlFor="mh-texto">Texto</Label>
          <Textarea id="mh-texto" rows={5} value={text} onChange={(e) => setText(e.target.value)} className="mt-1" />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Registros de origem ({recordIds.length} de {STORY_MAX_RECORDS})</legend>
          {sources.length === 0 && <p className="mt-1 text-sm text-muted-foreground">Esta criança ainda não tem registro aprovado que possa ser usado.</p>}
          <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto">
            {sources.map((s) => (
              <li key={s.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm">
                <Checkbox id={`mh-${s.id}`} className="mt-1" checked={recordIds.includes(s.id)} onCheckedChange={(v) => setRecordIds((ids) => (v ? [...ids, s.id] : ids.filter((x) => x !== s.id)))} />
                <label htmlFor={`mh-${s.id}`}><span className="font-medium">{day(s.date)}</span> — {s.text}</label>
              </li>
            ))}
          </ul>
        </fieldset>
        <div>
          <Label htmlFor="mh-imagem">Ilustração (opcional)</Label>
          <Select value={illustration} onValueChange={setIllustration}>
            <SelectTrigger id="mh-imagem" className="mt-1 min-h-11"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="nenhuma">Sem imagem</SelectItem>
              {ILLUSTRATION_IDS.map((id) => <SelectItem key={id} value={id}>{ILLUSTRATION_LABEL[id]}</SelectItem>)}
            </SelectContent>
          </Select>
          <p className="mt-1 text-xs text-muted-foreground">{PEDAGOGY_MSG.demoImages} {PEDAGOGY_MSG.imageRule}</p>
        </div>
        {error && <p className="text-sm font-medium text-destructive" role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button className="min-h-11" onClick={submit}>Salvar rascunho</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StoriesBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const stories = getStudentStories(studentId, state);
  const [creating, setCreating] = useState(false);
  return (
    <section className="card-calm p-5" aria-labelledby="mini-historias">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div>
          <h3 id="mini-historias" className="text-lg font-semibold">Mini-histórias</h3>
          <p className="mt-1 text-sm text-muted-foreground">Um texto curto com título, a partir de registros aprovados. Passa pela mesma aprovação do parecer.</p>
        </div>
        {canWritePedagogy(state) && <Button className="min-h-11" onClick={() => setCreating(true)}>Nova mini-história</Button>}
      </div>
      <div className="mt-4 space-y-4">
        {stories.length === 0 && <p className="text-sm text-muted-foreground">Ainda não há mini-história desta criança.</p>}
        {stories.map((s) => <StoryCard key={s.id} story={s} />)}
      </div>
      {creating && <NewStoryDialog studentId={studentId} onClose={() => setCreating(false)} />}
    </section>
  );
}

// ---------- portfólio e autorização de imagem ----------

function PortfolioBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const items = getStaffPortfolio(studentId, state);
  const consent = getImageConsent(studentId, state);
  return (
    <section className="card-calm p-5" aria-labelledby="portfolio">
      <h3 id="portfolio" className="text-lg font-semibold">Portfólio</h3>
      <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
        <p>
          <span className="font-semibold">Autorização de uso de imagem: </span>
          {consent.authorized ? "registrada" : "não registrada"}
          {consent.detail ? ` (por ${consent.detail.registeredBy}, em ${formatStepMoment(consent.detail.registeredAt)})` : ""}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{consent.rule} {PEDAGOGY_MSG.demoImages}</p>
        {consent.canChange && (
          <Button variant="outline" className="mt-2 min-h-11" onClick={() => attempt(() => registerImageConsent(studentId, !consent.authorized), consent.authorized ? "Autorização retirada: as imagens deixam de aparecer." : "Autorização registrada.")}>
            {consent.authorized ? "Retirar autorização" : "Registrar autorização"}
          </Button>
        )}
      </div>
      <div className="mt-4"><PortfolioTimeline items={items} staff /></div>
    </section>
  );
}

// ---------- campos de experiência ----------

function FieldsBlock({ studentId }: { studentId: string }) {
  const state = useAppState();
  const records = recordsOf(state, studentId).filter(isUsable).slice(0, 8);
  const [editing, setEditing] = useState<Record_ | null>(null);
  const [ids, setIds] = useState<ExperienceField[]>([]);
  if (!records.length || !getRecordFields(records[0]!, state)) return null;
  const canWrite = canWritePedagogy(state);
  return (
    <section className="card-calm p-5" aria-labelledby="campos-experiencia">
      <h3 id="campos-experiencia" className="text-lg font-semibold">Campos de experiência dos registros</h3>
      <p className="mt-1 text-sm text-muted-foreground">O Kuida sugere o campo pelo texto; a professora ou a coordenação confirma ou troca. Sem sugestão segura, fica "sem campo".</p>
      <ul className="mt-3 space-y-3">
        {records.map((r) => {
          const f = getRecordFields(r, state)!;
          return (
            <li key={r.id} className="rounded-xl border border-border bg-surface p-3 text-sm">
              <p><span className="font-semibold">{day(r.date)}</span> — {r.text}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {f.labels.map((l) => <Badge key={l} className="bg-secondary text-secondary-foreground">{l}</Badge>)}
                <span className="text-xs text-muted-foreground">{f.confirmed ? "Confirmado" : "Sugestão do Kuida"}</span>
                {canWrite && <Button size="sm" variant="ghost" onClick={() => { setEditing(r); setIds(f.ids); }}>{f.confirmed ? "Trocar" : "Confirmar ou trocar"}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Campos de experiência</DialogTitle>
            <DialogDescription>{editing?.text}</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2">
            {EXPERIENCE_FIELDS.map((f) => (
              <li key={f.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm">
                <Checkbox id={`campo-${f.id}`} className="mt-0.5" checked={ids.includes(f.id)} onCheckedChange={(v) => setIds((cur) => (v ? [...cur, f.id] : cur.filter((x) => x !== f.id)))} />
                <label htmlFor={`campo-${f.id}`}>{f.label}</label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Sem nenhum marcado, o registro fica "sem campo".</p>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button className="min-h-11" onClick={() => editing && attempt(() => confirmRecordFields(editing.id, ids), "Campos confirmados.") && setEditing(null)}>Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Aba "Parecer e portfólio" da ficha do aluno. */
export function StudentPedagogyTab({ studentId }: { studentId: string }) {
  return (
    <div className="space-y-5">
      <ReportsBlock studentId={studentId} />
      <StoriesBlock studentId={studentId} />
      <PortfolioBlock studentId={studentId} />
      <FieldsBlock studentId={studentId} />
    </div>
  );
}

// ---------- fila da coordenação ----------

export function PedagogyQueue() {
  const state = useAppState();
  const queue = getPedagogyQueue(state);
  if (!queue.length) return null;
  return (
    <section className="mb-8" aria-labelledby="fila-pedagogico">
      <h2 id="fila-pedagogico" className="text-lg font-semibold">Pareceres e mini-histórias ({queue.length})</h2>
      <p className="mt-1 text-sm text-muted-foreground">Quem escreveu não aprova o próprio texto. Abra a ficha para ler as frases e a origem de cada uma.</p>
      <ul className="mt-4 space-y-3">
        {queue.map((q) => (
          <li key={`${q.kind}-${q.id}`} className="card-calm p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/alunos/$id" params={{ id: q.studentId }} search={{ aba: "pedagogico" }} className="focus-calm font-semibold underline-offset-4 hover:underline">{q.studentName}</Link>
              <StatusBadge status={q.status} needsReview={q.needsReview} />
            </div>
            <p className="mt-1 text-sm">{q.title}</p>
            <p className="text-xs text-muted-foreground">{q.klassName} · escrito por {q.authorName}</p>
            <FlowButtons kind={q.kind} id={q.id} status={q.status} canEdit={false} approveBlock={q.approveBlock} needsReview={q.needsReview} />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- mapa da turma ----------

export function ClassMapTable({ map }: { map: ClassMap }) {
  return (
    <div className="card-calm overflow-x-auto p-0">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="sr-only">Mapa da turma {map.klassName}: registros aprovados por criança e campo de experiência em {map.period.label}</caption>
        <thead>
          <tr className="border-b border-border text-left">
            <th scope="col" className="sticky left-0 bg-card p-3 font-semibold">Criança</th>
            {map.fields.map((f) => <th key={f.id} scope="col" className="p-3 align-bottom text-xs font-semibold">{f.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {map.rows.map((row) => (
            <tr key={row.studentId} className="border-b border-border last:border-0">
              <th scope="row" className="sticky left-0 bg-card p-3 text-left font-medium">
                <Link to="/alunos/$id" params={{ id: row.studentId }} search={{ aba: "pedagogico" }} className="focus-calm underline-offset-4 hover:underline">{row.name}</Link>
              </th>
              {row.cells.map((c) => (
                <td key={c.field} className="p-3">
                  {c.count > 0 ? (
                    <span className="inline-flex min-w-8 justify-center rounded-full bg-mint px-2 py-0.5 font-semibold text-mint-foreground">{c.count}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">{map.emptyHint}</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
