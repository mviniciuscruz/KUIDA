import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCep, formatCpf, formatDateTyping, formatPhone, isValidCpf, maskCpf, isoToDate } from "@/data/cpf";
import type { AddressInput, ContactInput, LinkInput, StudentInput } from "@/data/cadastro";
import { REG_MSG } from "@/data/cadastro";
import { LINK_FLAGS, LINK_FLAG_LABEL, type Klass } from "@/data/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";

export function Choice({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return <div className="min-w-0 space-y-1.5"><Label>{label}</Label><Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}><SelectTrigger className="min-h-11" aria-label={label}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Escolha</SelectItem>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select></div>;
}
export function Field({ label, value, onChange, format, type = "text", maxLength }: { label: string; value: string; onChange: (v: string) => void; format?: (v: string) => string; type?: string; maxLength?: number }) {
  return <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>{label}</span><Input aria-label={label} value={value} type={type} {...(maxLength ? { maxLength } : {})} onChange={(e) => onChange(format ? format(e.target.value) : e.target.value)} className="min-h-11" /></label>;
}
export function CpfField({ value, onChange, label = "CPF" }: { value: string; onChange: (v: string) => void; label?: string }) {
  const [show, setShow] = useState(!value);
  return <div className="space-y-1.5"><Label>{label}</Label><div className="flex items-center gap-2"><Input aria-label={label} value={show ? formatCpf(value) : maskCpf(value)} readOnly={!show} inputMode="numeric" onChange={(e) => onChange(formatCpf(e.target.value))} className="min-h-11 min-w-0"/><Button type="button" variant="outline" className="min-h-11" onClick={() => setShow(!show)}>{show ? "Ocultar" : "Mostrar"}</Button></div>{show && value && <p className={`text-xs ${isValidCpf(value) ? "text-muted-foreground" : "text-destructive"}`}>{isValidCpf(value) ? "CPF conferido" : REG_MSG.cpf}</p>}</div>;
}
export function AddressFields({ value, onChange }: { value: AddressInput; onChange: (v: AddressInput) => void }) {
  const put = (k: keyof AddressInput, v: string) => onChange({ ...value, [k]: v });
  return <div className="grid gap-3 sm:grid-cols-2"><Field label="CEP" value={value.cep} format={formatCep} onChange={(v) => put("cep", v)}/><Field label="Rua" value={value.street} onChange={(v) => put("street", v)}/><Field label="Número" value={value.number} onChange={(v) => put("number", v)}/><Field label="Complemento" value={value.complement} onChange={(v) => put("complement", v)}/><Field label="Bairro" value={value.district} onChange={(v) => put("district", v)}/><Field label="Cidade" value={value.city} onChange={(v) => put("city", v)}/><Field label="UF" value={value.state} maxLength={2} onChange={(v) => put("state", v.toUpperCase())}/></div>;
}
export function StudentFields({ value, onChange, classes }: { value: StudentInput; onChange: (v: StudentInput) => void; classes: Klass[] }) {
  const put = (k: keyof StudentInput, v: string) => onChange({ ...value, [k]: v });
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Nome do aluno" value={value.name} onChange={(v) => put("name", v)}/><Field label="Matrícula" value={value.enrollment} onChange={(v) => put("enrollment", v)}/><CpfField value={value.cpf} onChange={(v) => put("cpf", v)}/><Field label="Nascimento do aluno" value={isoToDate(value.birthDate) || value.birthDate} format={formatDateTyping} onChange={(v) => put("birthDate", v)}/><Field label="E-mail do aluno" value={value.email} type="email" onChange={(v) => put("email", v)}/><Field label="Telefone do aluno" value={value.phone} format={formatPhone} onChange={(v) => put("phone", v)}/><Choice label="Turma do aluno" value={value.klassId} options={classes.map((k) => ({value:k.id,label:k.name}))} onChange={(v) => put("klassId", v)}/></div><h3 className="font-semibold">Endereço do aluno</h3><AddressFields value={value.address} onChange={(v) => onChange({...value,address:v})}/></div>;
}
export function ContactFields({ value, onChange, guardian, studentAddress }: { value: ContactInput; onChange: (v: ContactInput) => void; guardian: boolean; studentAddress: AddressInput }) {
  const put = (k: keyof ContactInput, v: string) => onChange({ ...value, [k]: v });
  const extra = <div className="mt-3 space-y-4"><p className="text-xs text-muted-foreground">{REG_MSG.onlyWhatNeeded} CPF e endereço são opcionais.</p><div className="grid gap-3 sm:grid-cols-2"><CpfField value={value.cpf} onChange={(v) => put("cpf",v)}/><Field label="Nascimento da pessoa" value={isoToDate(value.birthDate) || value.birthDate} format={formatDateTyping} onChange={(v) => put("birthDate",v)}/></div><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Endereço da pessoa</h3><Button type="button" variant="outline" className="min-h-11" onClick={() => onChange({...value,address:studentAddress})}>Usar o endereço do aluno</Button></div><AddressFields value={value.address} onChange={(v) => onChange({...value,address:v})}/></div>;
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Field label="Nome da pessoa" value={value.name} onChange={(v) => put("name",v)}/><Field label="E-mail da pessoa" value={value.email} type="email" onChange={(v) => put("email",v)}/><Field label="WhatsApp" value={value.whatsapp} format={formatPhone} onChange={(v) => put("whatsapp",v)}/><Field label="Telefone da pessoa" value={value.phone} format={formatPhone} onChange={(v) => put("phone",v)}/></div>{guardian ? extra : <details className="rounded-xl border border-border p-3"><summary className="focus-calm cursor-pointer font-semibold">Mais dados</summary>{extra}</details>}</div>;
}
export function LinkFields({ value, onChange, blocked }: { value: LinkInput; onChange: (v: LinkInput) => void; blocked: boolean }) {
  return <div className="space-y-3"><Field label="Relação com o aluno" value={value.relation} onChange={(v) => onChange({...value,relation:v})}/><p className="text-xs text-muted-foreground">Mãe, pai, avó, tia, vizinha, babá, amigo da família… Use as palavras da família.</p><div className="grid gap-2 sm:grid-cols-2">{LINK_FLAGS.map((f) => <label key={f} className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={value[f] && !(blocked && f === "canPickUp")} disabled={blocked && f === "canPickUp"} onCheckedChange={(v) => onChange({...value,[f]:v === true})}/>{LINK_FLAG_LABEL[f]}</label>)}</div>{blocked && <p className="rounded-xl bg-accent/50 p-3 text-sm">{REG_MSG.pickupBlocked}</p>}<Label>Observação (até 300 caracteres)</Label><Textarea aria-label="Observação" value={value.note} maxLength={300} onChange={(e) => onChange({...value,note:e.target.value})}/><p className="text-xs text-muted-foreground">{REG_MSG.noHealth} {value.note.length}/300</p></div>;
}
