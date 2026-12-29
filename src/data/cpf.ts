// CPF, telefone, CEP e data: conferência e máscaras. Funções puras, sem banco.
// Banco real: as mesmas conferências rodam em CHECK/trigger nas tabelas `alunos` e `pessoas_do_aluno`.
export const onlyDigits = (s: string | undefined | null) => (s ?? "").replace(/\D/g, "");

function cpfDigit(base: string) {
  const sum = base.split("").reduce((acc, ch, i) => acc + Number(ch) * (base.length + 1 - i), 0);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

/** Confere os dois dígitos verificadores; recusa sequências repetidas (111.111.111-11). */
export function isValidCpf(value: string): boolean {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const d1 = cpfDigit(d.slice(0, 9));
  const d2 = cpfDigit(d.slice(0, 9) + d1);
  return d === d.slice(0, 9) + d1 + d2;
}

/** "00000000191" → "000.000.001-91"; aceita digitação incompleta. */
export function formatCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
}

/** Como o CPF aparece antes de "Mostrar": só os dois dígitos finais. */
export function maskCpf(value: string): string {
  const d = onlyDigits(value);
  return d.length === 11 ? `•••.•••.•••-${d.slice(9)}` : "";
}

/** CPF claramente fictício, com dígito válido: 000.000.NNN-DV. */
export function fictitiousCpf(n: number): string {
  const base = String(n).padStart(9, "0").slice(-9);
  const d1 = cpfDigit(base);
  return formatCpf(base + d1 + cpfDigit(base + d1));
}

/** "(19) 91234-5678" ou "(19) 3234-5678". */
export function formatPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11);
  if (d.length <= 2) return d;
  const rest = d.slice(2);
  const cut = rest.length > 8 ? 5 : 4;
  return `(${d.slice(0, 2)}) ${rest.slice(0, cut)}${rest.length > cut ? `-${rest.slice(cut)}` : ""}`;
}
export const isValidPhone = (value: string) => /^\d{10,11}$/.test(onlyDigits(value));

export function formatCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}
export const isValidCep = (value: string) => onlyDigits(value).length === 8;

/** Digitação "12/04/2020"; guardado como "2020-04-12". */
export function formatDateTyping(value: string): string {
  const d = onlyDigits(value).slice(0, 8);
  return d.replace(/^(\d{2})(\d)/, "$1/$2").replace(/^(\d{2})\/(\d{2})(\d)/, "$1/$2/$3");
}
export function dateToIso(value: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  const iso = m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : null;
  if (!iso) return null;
  const [y, mo, d] = iso.split("-").map(Number);
  const dt = new Date(y!, mo! - 1, d!);
  return dt.getFullYear() === y && dt.getMonth() === mo! - 1 && dt.getDate() === d ? iso : null;
}
export const isoToDate = (iso: string | undefined) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");

export const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
