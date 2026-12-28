// "Caminho do registro": linha do tempo de cada registro, com quem fez e quando.
// Banco real: tabela `registro_caminho` (registro, passo, quem, quando, nota), só leitura para a equipe.
import type { Record_, RecordStep, RecordStepKind } from "./types";

export const STEP_LABEL: Record<RecordStepKind, string> = {
  falado: "Falado",
  escrito: "Escrito",
  separado: "Separado",
  em_duvida: "Em dúvida",
  duvida_respondida: "Dúvida respondida",
  conferido: "Conferido",
  alerta: "Alerta marcado",
  alerta_resolvido: "Alerta resolvido",
  aprovado: "Aprovado",
  liberado: "Liberado",
  recolhido: "Recolhido",
  restrito: "Restrito",
  providencia: "Providência anotada",
  encerrado: "Caso encerrado",
};

const p2 = (n: number) => String(n).padStart(2, "0");
/** Data e hora locais, sem fuso (como o resto do projeto). */
export const stepStamp = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;

/** "10/10/2026 às 09:30" ou só a data, quando o passo não tem hora. */
export function formatStepMoment(at: string) {
  const [y, m, d] = at.slice(0, 10).split("-");
  const time = at.slice(11, 16);
  return `${d}/${m}/${y}${time ? ` às ${time}` : ""}`;
}

/** Registros de antes do "Caminho" ganham os passos que os próprios dados contam. */
function inferred(r: Record_, withRelease: boolean): RecordStep[] {
  const steps: RecordStep[] = [{ step: r.audio ? "falado" : "escrito", by: r.authorName ?? "Professora da turma", at: r.audio?.at.slice(0, 16) ?? r.date }];
  if (r.status === "confirmado") steps.push({ step: "aprovado", by: "Registro confirmado pela escola", at: r.date });
  if (withRelease && r.familyRelease) steps.push({ step: "liberado", by: r.familyRelease.by, at: r.familyRelease.at });
  return steps;
}

/** O caminho de um registro, do primeiro passo ao último. */
export function trailOf(r: Record_): RecordStep[] {
  return r.trail ?? inferred(r, true);
}

/** Acrescenta um passo ao caminho (criando o caminho de um registro antigo, se preciso). */
export function addStep(r: Record_, step: RecordStep) {
  r.trail = [...(r.trail ?? inferred(r, step.step !== "liberado")), step];
}
