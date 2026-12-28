// Linha do tempo do portfólio: recebe os itens prontos (da ficha ou do portal da família) e só desenha.
import { ImageOff } from "lucide-react";
import { Illustration } from "@/components/pedagogy/Illustration";
import { Badge } from "@/components/ui/badge";
import { formatStepMoment } from "@/data/caminho";
import type { PortfolioItem } from "@/data/pedagogico";

const day = (iso: string) => (iso ? formatStepMoment(iso.slice(0, 10)) : "");

export function ImageHiddenNote() {
  return (
    <p className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
      <ImageOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      A imagem não aparece: não há autorização de uso de imagem registrada para esta criança.
    </p>
  );
}

const KIND_LABEL: Record<PortfolioItem["kind"], string> = { novidade: "Novidade", historia: "Mini-história", parecer: "Parecer", producao: "Produção" };

export function PortfolioTimeline({ items, staff }: { items: (Omit<PortfolioItem, "imageHidden" | "shared"> & Partial<Pick<PortfolioItem, "imageHidden" | "shared">>)[]; staff?: boolean }) {
  if (!items.length) return <p className="text-sm text-muted-foreground">O portfólio ainda está começando. As novidades liberadas, as mini-histórias e os pareceres aparecem aqui.</p>;
  return (
    <ol className="space-y-4 border-l-2 border-border pl-4">
      {items.map((i) => (
        <li key={`${i.kind}-${i.id}`} className="relative">
          <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-primary" aria-hidden />
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{day(i.date)}</span>
            <Badge variant="outline">{KIND_LABEL[i.kind]}</Badge>
            {staff && !i.shared && <span>Ainda não liberado para a família</span>}
          </p>
          <div className="mt-1 grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
            {i.illustrationId && <Illustration id={i.illustrationId} />}
            <div className="min-w-0">
              <p className="font-semibold">{i.title}</p>
              {i.text && <p className="mt-1 text-sm leading-relaxed">{i.text}</p>}
            </div>
          </div>
          {staff && i.imageHidden && <ImageHiddenNote />}
        </li>
      ))}
    </ol>
  );
}

