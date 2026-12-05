import { useRef, useState } from "react";
import { FileUp, Link2, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatSync, type SpreadsheetPreview } from "@/data/academico";
import {
  canSeeAcademic,
  confirmAcademicSpreadsheet,
  getAcademicSettings,
  getStudentsWithoutLink,
  linkStudentToCode,
  previewAcademicSpreadsheet,
  setAcademicSystem,
  useAppState,
} from "@/data/store";
import { ACADEMIC_SYSTEMS, ACADEMIC_SYSTEM_LABEL, type AcademicSystem } from "@/data/types";

const message = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir.");

/** "10/10/2026 às 2h" (só corta o texto). */
function importDate(iso: string) {
  return formatSync(iso, "").replace(/^em /, "");
}

function LinkDialog({ code, onClose }: { code: string | null; onClose: () => void }) {
  const state = useAppState();
  const [search, setSearch] = useState("");
  const students = code ? getStudentsWithoutLink(search, state) : [];

  return (
    <Dialog open={code !== null} onOpenChange={(o) => { if (!o) { setSearch(""); onClose(); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Vincular o RA {code} a um aluno</DialogTitle>
          <DialogDescription>Aparecem só os alunos que ainda não têm RA. O mesmo RA não pode ficar em dois alunos.</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            aria-label="Buscar aluno por nome"
            placeholder="Buscar aluno por nome"
            className="h-11 pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {students.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum aluno sem RA com esse nome.</p>
        ) : (
          <ul className="max-h-72 space-y-1.5 overflow-y-auto" aria-label="Alunos sem RA">
            {students.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="focus-calm flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    if (!code) return;
                    try {
                      linkStudentToCode(s.id, code);
                      toast.success(`${s.name} vinculado ao RA ${code}. As notas entram na próxima sincronização.`);
                      setSearch("");
                      onClose();
                    } catch (e) {
                      toast.error(message(e));
                    }
                  }}
                >
                  <span className="min-w-0 truncate font-medium">{s.name}</span>
                  <span className="shrink-0 text-muted-foreground">{s.klassName}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SpreadsheetDialog({ csv, onClose }: { csv: string | null; onClose: () => void }) {
  const state = useAppState();
  let preview: SpreadsheetPreview | null = null;
  if (csv !== null) preview = previewAcademicSpreadsheet(csv, state);

  return (
    <Dialog open={csv !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Prévia da planilha</DialogTitle>
          <DialogDescription>Nada foi gravado ainda. Confira o que entra e o que fica de fora.</DialogDescription>
        </DialogHeader>
        {preview?.error ? (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">{preview.error}</p>
        ) : preview ? (
          <div className="space-y-4 text-sm">
            <section>
              <h3 className="mb-1.5 font-semibold">Entram ({preview.accepted.length})</h3>
              {preview.accepted.length === 0 ? (
                <p className="text-muted-foreground">Nenhuma linha pode entrar.</p>
              ) : (
                <ul className="max-h-52 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {preview.accepted.map((r) => (
                    <li key={r.line} className="px-3 py-2">
                      <span className="font-medium">{r.studentName}</span>{" "}
                      <span className="text-muted-foreground">· RA {r.externalCode} · {r.subject} · {r.stage}</span>
                      <span className="block text-muted-foreground">
                        {[
                          r.grade !== undefined ? `nota ${r.grade.toLocaleString("pt-BR")}` : null,
                          r.concept ? `conceito ${r.concept}` : null,
                          r.absences !== undefined ? `${r.absences} falta(s)` : null,
                          r.classesGiven !== undefined ? `${r.classesGiven} aulas dadas` : null,
                        ].filter(Boolean).join(" · ")}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="mb-1.5 font-semibold">Recusadas ({preview.rejected.length})</h3>
              {preview.rejected.length === 0 ? (
                <p className="text-muted-foreground">Nenhuma linha recusada.</p>
              ) : (
                <ul className="max-h-52 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {preview.rejected.map((r) => (
                    <li key={r.line} className="px-3 py-2">
                      Linha {r.line}{r.externalCode ? ` · RA ${r.externalCode}` : ""}: <span className="font-medium">{r.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="min-h-11" onClick={onClose}>Cancelar</Button>
          <Button
            className="min-h-11"
            disabled={!preview || !!preview.error || preview.accepted.length === 0}
            onClick={() => {
              if (csv === null) return;
              try {
                const imp = confirmAcademicSpreadsheet(csv);
                toast.success(`Planilha recebida: ${imp.okCount} linha(s) aceita(s), ${imp.rejectedCount} recusada(s).`);
                onClose();
              } catch (e) {
                toast.error(message(e));
              }
            }}
          >
            Confirmar envio
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Configurações → "Sistema acadêmico". Só coordenação e direção veem. */
export function AcademicSystemSection() {
  const state = useAppState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [csv, setCsv] = useState<string | null>(null);

  if (!canSeeAcademic(state)) return null;
  const { source, imports, pending } = getAcademicSettings(state);

  return (
    <section className="rounded-xl border border-border bg-card p-5 xl:col-span-2">
      <h2 className="text-lg font-semibold">Sistema acadêmico</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        O sistema da escola é o dono das notas e faltas. O Kuida mostra uma cópia só para leitura; ninguém edita nota aqui.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Sistema que a escola usa</Label>
          <Select
            value={source?.system ?? ""}
            onValueChange={(v) => {
              try {
                setAcademicSystem(v as AcademicSystem);
                toast.success("Configurações salvas");
              } catch (e) {
                toast.error(message(e));
              }
            }}
          >
            <SelectTrigger aria-label="Sistema acadêmico" className="h-11"><SelectValue placeholder="Escolha" /></SelectTrigger>
            <SelectContent>
              {ACADEMIC_SYSTEMS.map((s) => (
                <SelectItem key={s} value={s}>{ACADEMIC_SYSTEM_LABEL[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <p className="text-sm font-medium">Última sincronização</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {source?.lastSyncAt ? `Atualizado ${formatSync(source.lastSyncAt)}` : "Ainda não sincronizado com este sistema."}
          </p>
        </div>
      </div>

      {source?.system === "planilha" && (
        <div className="mt-4 rounded-lg border border-dashed border-border p-4">
          <p className="text-sm text-muted-foreground">
            Arquivo CSV com as colunas RA/Matrícula, Disciplina/Matéria, Etapa/Bimestre, Nota/Média, Conceito, Faltas e Aulas dadas.
            Separador ";" ou ",". Você vê uma prévia antes de confirmar.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="Arquivo da planilha (CSV)"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) setCsv(await f.text());
            }}
          />
          <Button className="mt-3 min-h-11 gap-2" onClick={() => fileRef.current?.click()}>
            <FileUp className="size-4" aria-hidden />
            Enviar planilha
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 font-semibold">Pendências</h3>
          {pending.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum RA sem aluno. Tudo vinculado.</p>
          ) : (
            <ul className="space-y-2" aria-label="RAs sem aluno vinculado">
              {pending.map((p) => (
                <li key={p.externalCode} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">RA {p.externalCode}</p>
                    <p className="text-muted-foreground">Veio na importação de {importDate(p.importAt)}, sem aluno vinculado.</p>
                  </div>
                  <Button variant="outline" className="min-h-11 gap-2" onClick={() => setLinking(p.externalCode)}>
                    <Link2 className="size-4" aria-hidden />
                    Vincular a um aluno
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="mb-2 font-semibold">Últimas importações</h3>
          {imports.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma importação ainda.</p>
          ) : (
            <ul className="space-y-2">
              {imports.map((imp) => (
                <li key={imp.id} className="rounded-lg border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{importDate(imp.at)} · {ACADEMIC_SYSTEM_LABEL[imp.source]}</p>
                    <div className="flex gap-1.5">
                      <Badge variant="secondary">{imp.okCount} ok</Badge>
                      <Badge variant={imp.rejectedCount ? "outline" : "secondary"}>{imp.rejectedCount} recusada(s)</Badge>
                    </div>
                  </div>
                  {imp.rejections.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-muted-foreground">
                      {imp.rejections.map((r) => (
                        <li key={`${r.line}-${r.externalCode}`}>
                          Linha {r.line}{r.externalCode ? ` · RA ${r.externalCode}` : ""}: {r.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <LinkDialog code={linking} onClose={() => setLinking(null)} />
      <SpreadsheetDialog csv={csv} onClose={() => setCsv(null)} />
    </section>
  );
}
