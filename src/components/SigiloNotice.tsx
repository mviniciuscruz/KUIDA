import { ShieldCheck } from "lucide-react";

export const PRINCIPLE_TEXT =
  "Este caderno não contém itens, estímulos, instruções de aplicação nem tabelas de correção de nenhum teste. A aplicação e a correção são feitas pela psicóloga com o material original licenciado.";

export function SigiloNotice() {
  return (
    <div
      role="note"
      className="sticky top-[5.5rem] z-30 mb-6 flex gap-3 rounded-xl border border-border bg-card/95 p-3 text-xs text-muted-foreground backdrop-blur"
    >
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <p>
        {PRINCIPLE_TEXT} O sistema não calcula pontuação, não converte escores e não sugere diagnóstico.
      </p>
    </div>
  );
}
