import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EmptyState } from "@/components/EmptyState";
import { KuidaLogo } from "@/components/KuidaLogo";
import { Button } from "@/components/ui/button";
import {
  currentMinutes,
  formatDayTime,
  guardiansOf,
  participantsOf,
  recordingOf,
} from "@/data/meetings";
import { getMeeting, useAppState } from "@/data/store";
import { MEETING_MODE_LABEL } from "@/data/types";

export const Route = createFileRoute("/reunioes/$id_/ata")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Ata da reunião — Kuida" },
      { name: "description", content: "Ata da reunião com a família, pronta para imprimir ou salvar em PDF." },
      { property: "og:title", content: "Ata da reunião — Kuida" },
      {
        property: "og:description",
        content: "Ata da reunião com a família, pronta para imprimir ou salvar em PDF.",
      },
    ],
  }),
  component: AtaPage,
});

function AtaPage() {
  const { id } = Route.useParams();
  const state = useAppState();
  const meeting = getMeeting(id, state);
  const minutes = meeting ? currentMinutes(state.db, meeting.id) : undefined;

  if (!meeting || !minutes) {
    return (
      <div>
        <PageHeader title="Ata da reunião" />
        <EmptyState
          title="Esta ata não está disponível"
          description="A reunião ainda não tem ata, ou o seu perfil não tem acesso a ela."
          action={
            <Button asChild variant="outline" className="min-h-11">
              <Link to="/reunioes">Voltar para as reuniões</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const db = state.db;
  const student = db.students.find((s) => s.id === meeting.studentId);
  const klass = db.classes.find((k) => k.id === student?.klassId);
  const signers = participantsOf(db, meeting.id);
  const guardians = guardiansOf(db, meeting.id);
  const conductor = signers.find((p) => p.role === "escola");
  const recorded = recordingOf(db, meeting.id)?.kind === "reuniao";
  const approved = !!minutes.approvedAt && minutes.status !== "em_revisao";
  const approver = db.teachers.find((t) => t.id === minutes.approvedBy)?.name;
  const signed = minutes.status === "assinada" || minutes.status === "em_assinatura";

  const rows: [string, string][] = [
    ["Aluno", `${student?.name ?? ""}${klass ? ` · ${klass.name}` : ""}`],
    ["Assunto", meeting.subject],
    ["Data", formatDayTime(meeting.scheduledAt)],
    ["Formato", MEETING_MODE_LABEL[meeting.mode]],
    [
      "Participantes",
      [...guardians.map((g) => `${g.name} (responsável)`), `${conductor?.name ?? "Escola"} (escola)`].join("; "),
    ],
  ];
  const blocks: [string, string[]][] = [
    ["Pauta", minutes.agenda],
    ["O que foi conversado", minutes.points],
    ["Combinados", minutes.agreements],
    ["Próximos passos", minutes.nextSteps],
  ];

  return (
    <div>
      <style>{"@page { size: A4; margin: 18mm; }"}</style>

      <div className="mb-5 grid gap-3 sm:flex sm:items-center sm:justify-between print:hidden">
        <Link
          to="/reunioes/$id"
          params={{ id: meeting.id }}
          className="focus-calm inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Voltar para a reunião
        </Link>
        <Button className="min-h-11" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden />
          Imprimir ou salvar em PDF
        </Button>
      </div>

      <article className="card-calm mx-auto max-w-[210mm] space-y-6 p-6 text-sm leading-relaxed sm:p-10 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="font-display text-xl font-semibold">{db.school.name}</p>
            <p className="text-muted-foreground">
              {db.school.city} · {db.school.phone}
            </p>
          </div>
          <KuidaLogo size="sm" />
        </header>

        <div>
          <h1 className="text-2xl font-semibold text-primary">Ata de reunião com a família</h1>
          <p className="text-xs text-muted-foreground">Demonstração com dados fictícios</p>
          {!approved && (
            <p className="mt-2 rounded-lg bg-attention-soft p-2 font-semibold text-attention-foreground">
              Rascunho: esta ata ainda não foi aprovada.
            </p>
          )}
        </div>

        <table className="w-full border-collapse">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-border align-top">
                <th scope="row" className="w-32 py-2 pr-3 text-left font-semibold">
                  {label}
                </th>
                <td className="py-2">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {blocks.map(([title, items]) => (
          <section key={title} className="break-inside-avoid">
            <h2 className="text-base font-semibold">{title}</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="text-base font-semibold">Texto da ata</h2>
          <p className="mt-1 whitespace-pre-line">{minutes.text}</p>
        </section>

        <section className="break-inside-avoid">
          <h2 className="text-base font-semibold">Assinaturas</h2>
          <div className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 print:grid-cols-2">
            {signers.map((p) => (
              <div key={p.id}>
                <div className="border-b border-foreground" aria-hidden />
                <p className="mt-1 font-medium">{p.name}</p>
                <p className="text-muted-foreground">
                  {p.role === "responsavel" ? "Responsável" : "Escola: conduziu a reunião"}
                </p>
                {signed && p.signStatus === "assinou" && p.signedAt && (
                  <p className="text-xs text-muted-foreground">
                    Assinou digitalmente em {formatDayTime(p.signedAt)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
          <p>
            {recorded
              ? "A reunião foi gravada com o consentimento de todos os responsáveis."
              : "A reunião não foi gravada. Esta ata foi feita a partir do resumo de quem conduziu."}
          </p>
          <p>
            Versão {minutes.version}
            {approved
              ? ` · aprovada em ${formatDayTime(minutes.approvedAt ?? "")}${approver ? ` por ${approver}` : ""}`
              : " · ainda não aprovada"}
          </p>
        </footer>
      </article>
    </div>
  );
}
