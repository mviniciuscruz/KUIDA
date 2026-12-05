import { BookOpen, Plus } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DUA_CARDS, SUPPORT_CARDS } from "@/data/inclusao-biblioteca";

function Items({ title, items, onInsert, tone = "" }: { title: string; items: string[]; onInsert?: (text: string) => void; tone?: string }) {
  return (
    <div>
      <h4 className={`text-sm font-semibold ${tone}`}>{title}</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {items.map((i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <span className="text-muted-foreground">• {i}</span>
            {onInsert && (
              <Button type="button" size="sm" variant="outline" className="min-h-9 shrink-0" onClick={() => onInsert(i)}>
                <Plus className="size-3.5" aria-hidden />
                Inserir
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const Source = ({ children }: { children: string }) => <p className="mt-3 text-xs text-muted-foreground">Fonte: {children}</p>;

/**
 * Biblioteca "Como apoiar": somente leitura, por necessidade de apoio (nunca por "doença").
 * Com `onInsert`, cada exemplo e cada estratégia ganha o botão "Inserir" (usado no PEI).
 */
export function SupportLibrary({ onInsert }: { onInsert?: (text: string) => void }) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="dua-titulo">
        <h3 id="dua-titulo" className="text-base font-semibold">Desenho Universal para a Aprendizagem (DUA)</h3>
        <p className="text-sm text-muted-foreground">Planejar a aula para todos desde o começo, em vez de adaptar depois.</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {DUA_CARDS.map((c) => (
            <article key={c.id} className="rounded-xl border border-border bg-surface p-4">
              <h4 className="font-semibold">{c.title}</h4>
              <p className="mt-1 text-sm text-muted-foreground">{c.idea}</p>
              <div className="mt-3">
                <Items title="Na sala" items={c.examples} onInsert={onInsert} />
              </div>
              <Source>{c.source}</Source>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="apoio-titulo">
        <h3 id="apoio-titulo" className="text-base font-semibold">Por necessidade de apoio</h3>
        <p className="text-sm text-muted-foreground">Os cartões partem do que a criança precisa, não de um diagnóstico.</p>
        <Accordion type="single" collapsible className="mt-2">
          {SUPPORT_CARDS.map((c) => (
            <AccordionItem key={c.id} value={c.id}>
              <AccordionTrigger className="min-h-11 text-left text-sm font-semibold">{c.title}</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3">
                  <Items title="O que observar, sem rotular" items={c.observe} />
                  <Items title="Estratégias de sala" items={c.strategies} onInsert={onInsert} />
                  <Items title="O que combinar com a família" items={c.withFamily} />
                  <Items title="O que NÃO fazer" items={c.dontDo} tone="text-destructive" />
                </div>
                <Source>{c.sources.join("; ")}</Source>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  );
}

export function SupportLibraryDialog({ label = "Como apoiar", onInsert }: { label?: string; onInsert?: (text: string) => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11">
          <BookOpen className="size-4" aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Como apoiar</DialogTitle>
          <DialogDescription>Biblioteca somente para leitura, com a fonte em cada cartão. Não substitui o estudo de caso de cada estudante.</DialogDescription>
        </DialogHeader>
        <SupportLibrary onInsert={onInsert} />
      </DialogContent>
    </Dialog>
  );
}
