import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MessageSquareHeart } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getStudentsWithNewTestimonials, useAppState } from "@/data/store";

/** Atalho da Visão geral (coordenação e direção): depoimentos novos, por aluno. */
export function NewTestimonialsShortcut({ className }: { className: string }) {
  const state = useAppState();
  const students = getStudentsWithNewTestimonials(state);
  const total = students.reduce((n, s) => n + s.count, 0);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={className}>
          <span className="flex items-center justify-between">
            <MessageSquareHeart className="size-5 text-primary" aria-hidden />
            {total ? (
              <span className="rounded-full bg-honey px-2 text-xs font-semibold text-honey-foreground">{total}</span>
            ) : (
              <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden />
            )}
          </span>
          <span>
            <span className="block font-semibold">Depoimentos novos</span>
            <span className="text-xs text-muted-foreground">O que as famílias contaram</span>
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Depoimentos novos</DialogTitle>
          <DialogDescription>
            Mensagens espontâneas das famílias que ainda ninguém marcou como lidas. Abra a ficha do aluno para ler.
          </DialogDescription>
        </DialogHeader>
        {students.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum depoimento novo por enquanto.</p>
        ) : (
          <ul className="divide-y divide-border">
            {students.map((s) => (
              <li key={s.studentId}>
                <Link
                  to="/alunos/$id"
                  params={{ id: s.studentId }}
                  search={{ aba: "depoimentos" }}
                  className="focus-calm flex min-h-12 items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className="text-xs text-muted-foreground">{s.klassName}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-honey px-2 text-xs font-semibold text-honey-foreground">
                    {s.count} {s.count === 1 ? "novo" : "novos"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
