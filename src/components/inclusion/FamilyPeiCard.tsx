import { formatInclusionDay, type FamilyPeiView } from "@/data/inclusao";

/** "Versão para a família" do plano de inclusão: só metas e combinados. Usado no portal e na prévia da escola. */
export function FamilyPeiCard({ view }: { view: FamilyPeiView }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {view.kind}, versão {view.version} · liberada pela escola em {formatInclusionDay(view.releasedAt)}
      </p>
      <div>
        <h3 className="text-sm font-semibold">Metas</h3>
        <ul className="mt-1 space-y-2">
          {view.goals.map((g) => (
            <li key={g.objective} className="rounded-xl border border-border bg-surface p-3 text-sm">
              <p className="text-xs font-semibold text-primary">{g.area}</p>
              <p className="mt-0.5">{g.objective}</p>
              <p className="mt-1 text-xs text-muted-foreground">Vamos rever juntos em {formatInclusionDay(g.reviewDate)}</p>
            </li>
          ))}
        </ul>
      </div>
      {view.agreements && (
        <div>
          <h3 className="text-sm font-semibold">Combinados</h3>
          <p className="mt-1 whitespace-pre-line text-sm">{view.agreements}</p>
        </div>
      )}
    </div>
  );
}
