import { useEffect } from "react";
import { HeartPulse, ShieldCheck, Target } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INCLUSION_PRINCIPLES } from "@/data/inclusao";
import { getInclusion, logInclusionRead, useAppState } from "@/data/store";
import { HealthBlock } from "./HealthBlock";
import { PlanBlock } from "./PlanBlock";
import { SupportLibraryDialog } from "./SupportLibrary";

/** Aba "Inclusão e cuidados" da ficha do aluno: plano de inclusão e cuidados de saúde. */
export function InclusionSection({ studentId }: { studentId: string }) {
  const state = useAppState();
  const view = getInclusion(studentId, state);
  const visible = !!view;

  // toda leitura entra no histórico de acessos
  useEffect(() => {
    if (visible) logInclusionRead(studentId);
  }, [studentId, visible]);

  if (!view) return null;
  return (
    <div className="space-y-4">
      <section className="card-calm bg-surface p-4" aria-label="Princípios do módulo">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:justify-between">
          <ul className="min-w-0 w-full sm:flex-1 space-y-1.5 text-sm text-muted-foreground">
            {INCLUSION_PRINCIPLES.map((p) => (
              <li key={p} className="flex gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <SupportLibraryDialog />
        </div>
      </section>

      <Tabs defaultValue={view.plan || !view.health ? "plano" : "saude"}>
        <TabsList className="mb-3 grid h-auto w-full grid-cols-2 gap-1 bg-surface p-1 sm:w-auto sm:inline-grid">
          <TabsTrigger value="plano" className="min-h-11 gap-1.5">
            <Target className="size-4" aria-hidden />
            Plano de inclusão
          </TabsTrigger>
          <TabsTrigger value="saude" className="min-h-11 gap-1.5">
            <HeartPulse className="size-4" aria-hidden />
            Cuidados de saúde
          </TabsTrigger>
        </TabsList>
        <TabsContent value="plano">
          <PlanBlock studentId={studentId} view={view.plan} canManage={view.canManage} />
        </TabsContent>
        <TabsContent value="saude">
          <HealthBlock studentId={studentId} view={view.health} canManage={view.canManage} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
