import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  INCLUSION_MSG, CASE_STUDY_STEPS, currentVersion, inclusionOf, canSeeInclusion,
  concludeCaseStudy, savePei, startInclusionPlan, registerAdministration,
  familyPeiView, releasePeiToFamily, withdrawPeiFromFamily, diagnosisGuard,
  openHealthCrisisAlert, inclusionPanel, goalsWithoutRecentRecord,
  saveEmergencyPlan, saveMedication, simulateMedicationAuthorization, withInclusionDefaults,
  logInclusionOpened, reviewReminder, emergencyCardsOfClass,
} from "@/data/inclusao";
import { familyPanel, setFamilyAccessSuspended } from "@/data/portal";
import { canOpenPath } from "@/data/pessoas";
import { getState, resetDemo, saveRecords, signIn, submitRound, visibleAlerts } from "@/data/store";
import type { DB, InclusionPlan, HealthCare, SchoolMedication } from "@/data/types";
import type { Actor } from "@/data/meetings";

const NOW = new Date(2026, 9, 10, 9, 30);
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
const PSY: Actor = { role: "psicologa", userId: "psi-1" };
function need<T>(v: T | undefined | null): T { if (v == null) throw new Error("Exemplo não encontrado"); return v; }
const active = (db: DB) => need(db.inclusionPlans.find((p) => p.versions.length > 1));
const starting = (db: DB) => need(db.inclusionPlans.find((p) => !p.caseStudy.concludedAt));
const care = (db: DB) => need(db.healthCares.find((c) => c.medications.some((m) => c.documents.find((d) => d.id === m.prescriptionDocId)?.validUntil === "2026-12-15")));
const medication = (c: HealthCare) => need(c.medications[0]);
function teacher(db: DB, studentId: string): Actor { const st = need(db.students.find((s) => s.id === studentId)); return { role: "professora", userId: need(db.classes.find((k) => k.id === st.klassId)).teacherId }; }
const completeStudy = (p: InclusionPlan) => ({ steps: Object.fromEntries(CASE_STUDY_STEPS.map((s) => [s.id, "Fatos observados e estratégias para apoiar a participação."])) as InclusionPlan["caseStudy"]["steps"], participants: p.caseStudy.participants });
const peiInput = (p: InclusionPlan) => { const v = need(currentVersion(p)); return { kind: v.kind, goals: v.goals.map((g) => ({ ...g })), agreements: v.agreements }; };

describe("Inclusão e cuidados", () => {
  it("seed tem 3 planos em fases diferentes, 4 cuidados e uma receita vencida", () => {
    const db = buildSeed();
    expect(db.inclusionPlans).toHaveLength(3); expect(db.healthCares).toHaveLength(4);
    expect(db.inclusionPlans.filter((p) => !p.caseStudy.concludedAt)).toHaveLength(1);
    expect(db.inclusionPlans.filter((p) => currentVersion(p)?.goals.some((g) => g.reviewDate < "2026-10-10"))).toHaveLength(1);
    expect(db.healthCares.flatMap((c) => c.medications.filter((m) => (c.documents.find((d) => d.id === m.prescriptionDocId)?.validUntil ?? "") < "2026-10-10"))).toHaveLength(1);
  });
  it("professora de outra turma não vê o módulo nem cartões", () => {
    const db = buildSeed(); const p = active(db); const own = teacher(db, p.studentId);
    const other: Actor = { role: "professora", userId: need(db.classes.find((k) => k.teacherId !== own.userId)).teacherId };
    expect(inclusionOf(db, other, p.studentId, NOW)).toBeNull();
    expect(canSeeInclusion(db, own, p.studentId)).toBe(true);
  });
  it.each([COORD, DIR])("documentos médicos são visíveis à gestão ($role)", (actor) => {
    const db = buildSeed(); const c = care(db);
    expect(need(inclusionOf(db, actor, c.studentId, NOW)?.health).documents).toHaveLength(2);
  });
  it("professora da turma e psicóloga não recebem documentos médicos", () => {
    const db = buildSeed(); const c = care(db);
    for (const actor of [teacher(db, c.studentId), PSY]) {
      const v = need(inclusionOf(db, actor, c.studentId, NOW)?.health);
      expect(v.documents).toBeNull(); expect(JSON.stringify(v)).not.toContain("receita.pdf");
      expect(v.emergencyCard?.steps.length).toBeGreaterThan(0);
    }
  });
  it("estudo de caso não conclui sem a família", () => {
    const db = buildSeed(); const p = starting(db);
    expect(() => concludeCaseStudy(db, COORD, p.studentId, completeStudy(p), NOW)).toThrow(INCLUSION_MSG.familyRequired);
    expect(p.caseStudy.concludedAt).toBeUndefined();
  });
  it("conclui com a família e as quatro etapas, sem exigir laudo", () => {
    const db = buildSeed(); const p = starting(db); const input = completeStudy(p);
    concludeCaseStudy(db, COORD, p.studentId, { ...input, participants: [...input.participants, "familia"] }, NOW);
    expect(p.caseStudy.concludedAt).toBe("2026-10-10T09:30");
    expect(db.healthCares.some((c) => c.studentId === p.studentId)).toBe(false);
  });
  it("não conclui com uma etapa vazia", () => {
    const db = buildSeed(); const p = starting(db); const input = completeStudy(p);
    expect(() => concludeCaseStudy(db, COORD, p.studentId, { steps: { ...input.steps, estrategias: "" }, participants: ["familia"] }, NOW)).toThrow(INCLUSION_MSG.stepsRequired);
  });
  it("PEI gera versão nova ao editar e preserva conteúdo anterior", () => {
    const db = buildSeed(); const p = active(db); const old = need(currentVersion(p)); const before = JSON.stringify(old.goals);
    const input = peiInput(p); const goal = need(input.goals[0]); goal.objective = "Pedir uma pausa com o cartão na atividade";
    const v = savePei(db, COORD, p.studentId, input, NOW);
    expect(v.version).toBe(3); expect(old.status).toBe("substituida"); expect(JSON.stringify(old.goals)).toBe(before);
    expect(v.goals[0]?.objective).toBe("Pedir uma pausa com o cartão na atividade");
  });
  it("PEI não começa antes do estudo de caso", () => {
    const db = buildSeed(); const p = starting(db);
    expect(() => savePei(db, COORD, p.studentId, peiInput(active(db)), NOW)).toThrow(INCLUSION_MSG.caseStudyFirst);
  });
  it("medicação não registra sem receita", () => {
    const db = buildSeed(); const c = care(db); const m = medication(c); delete m.prescriptionDocId;
    expect(() => registerAdministration(db, COORD, c.studentId, m.id, "", NOW)).toThrow(INCLUSION_MSG.noPrescription);
    expect(m.administrations).toHaveLength(1);
  });
  it("medicação não registra sem autorização assinada", () => {
    const db = buildSeed(); const c = care(db); const m = medication(c); delete m.authorization;
    expect(() => registerAdministration(db, COORD, c.studentId, m.id, "", NOW)).toThrow(INCLUSION_MSG.noPrescription);
  });
  it("medicação não registra com receita vencida", () => {
    const db = buildSeed(); const c = need(db.healthCares.find((c) => c.documents.some((d) => d.validUntil === "2026-09-30"))); const m = medication(c);
    expect(() => registerAdministration(db, teacher(db, c.studentId), c.studentId, m.id, "", NOW)).toThrow("A receita venceu em 30/09/2026");
    expect(m.administrations).toHaveLength(0);
  });
  it("administração válida registra nome, horário e observação", () => {
    const db = buildSeed(); const c = care(db); const m = medication(c); const actor = teacher(db, c.studentId);
    const entry = registerAdministration(db, actor, c.studentId, m.id, "Sem intercorrência", NOW);
    expect(entry.at).toBe("2026-10-10T09:30"); expect(entry.by).toBe(need(db.teachers.find((t) => t.id === actor.userId)).name); expect(entry.note).toBe("Sem intercorrência");
  });
  it("mudar dose recolhe autorização; exige nova assinatura", () => {
    const db = buildSeed(); const c = care(db); const m = medication(c);
    saveMedication(db, COORD, c.studentId, { ...m, dose: "Nova dose da receita" }, NOW);
    expect(m.authorization).toBeUndefined();
    simulateMedicationAuthorization(db, COORD, c.studentId, m.id, NOW);
    expect(m.authorization?.signedAt).toBe("2026-10-10T09:30");
  });
  it("família vê só versão liberada do PEI, sem estudo de caso ou estratégias internas", () => {
    const db = buildSeed(); const p = active(db); const person = need(db.people.find((x) => x.children.some((c) => c.studentId === p.studentId)));
    const v = familyPanel(db, { personId: person.id }, p.studentId, NOW).inclusionPlan;
    expect(v?.version).toBe(2); expect(v?.goals).toHaveLength(3);
    expect(JSON.stringify(v)).not.toContain(p.caseStudy.steps.demandas);
    expect(JSON.stringify(v)).not.toContain(need(currentVersion(p)?.goals[0]).strategies);
    const input = peiInput(p); need(input.goals[0]).objective = "Nova meta ainda interna"; savePei(db, COORD, p.studentId, input, NOW);
    expect(familyPeiView(db, p.studentId)?.version).toBe(2);
    releasePeiToFamily(db, COORD, p.studentId, NOW); expect(familyPeiView(db, p.studentId)?.version).toBe(3);
    withdrawPeiFromFamily(db, COORD, p.studentId, NOW); expect(familyPeiView(db, p.studentId)).toBeNull();
  });
  it("acesso suspenso continua bloqueando o PEI da família", () => {
    const db = buildSeed(); const p = active(db); const person = need(db.people.find((x) => x.children.some((c) => c.studentId === p.studentId)));
    setFamilyAccessSuspended(db, COORD, person.id, p.studentId, true, NOW);
    expect(() => familyPanel(db, { personId: person.id }, p.studentId, NOW)).toThrow();
  });
  it("Guardião bloqueia hipótese de diagnóstico e aceita fato observado", () => {
    expect(diagnosisGuard("acho que ele é autista")).toBe(INCLUSION_MSG.diagnosis);
    expect(diagnosisGuard("Parece TDAH, não para sentado")).toBe(INCLUSION_MSG.diagnosis);
    expect(diagnosisGuard("Cobre os ouvidos quando o sinal toca")).toBeNull();
  });
  it("crise de saúde abre alerta para coordenação, sem aparecer para professora", () => {
    const db = buildSeed(); const c = care(db); const a = openHealthCrisisAlert(db, c.studentId, "Teve hipoglicemia durante a aula", NOW);
    expect(a?.rule).toBe("crise_saude"); expect(a?.onlyFor).toBe("coordenacao");
    expect(visibleAlerts({ db, role: "coordenacao", currentTeacherId: "prof-2" }).some((x) => x.id === a?.id)).toBe(true);
    expect(visibleAlerts({ db, role: "professora", currentTeacherId: teacher(db, c.studentId).userId }).some((x) => x.id === a?.id)).toBe(false);
  });
  it("painel não ordena por desempenho, mesmo mudando todos os registros de metas", () => {
    const db = buildSeed(); const before = need(inclusionPanel(db, COORD, NOW));
    expect(before.rows.map((r) => r.name)).toEqual([...before.rows.map((r) => r.name)].sort((a,b) => a.localeCompare(b,"pt-BR")));
    db.records = db.records.filter((r) => !r.inclusionGoalId); db.inclusionPlans.reverse();
    expect(need(inclusionPanel(db, COORD, NOW)).rows.map((r) => r.studentId)).toEqual(before.rows.map((r) => r.studentId));
  });
  it("painel exclusivo da gestão; não abre para professora, psicóloga ou responsável", () => {
    const db = buildSeed();
    for (const role of ["professora", "psicologa", "responsavel"] as const) {
      expect(inclusionPanel(db, { role }, NOW)).toBeNull(); expect(canOpenPath(role, "/inclusao")).toBe(false);
    }
    expect(canOpenPath("coordenacao", "/inclusao")).toBe(true);
  });
  it("datas de revisão e metas sem registro usam limite de 30 dias", () => {
    const db = buildSeed(); const p = active(db); const v = need(currentVersion(p)); const g = need(v.goals[0]);
    db.records = db.records.filter((r) => r.inclusionGoalId !== g.id);
    const st = need(db.students.find((s) => s.id === p.studentId));
    db.records.push({ id:"test",studentId:st.id,klassId:st.klassId,teacherId:"prof-2",date:"2026-09-10",text:"Fato",track:"inclusao",inclusionGoalId:g.id,isSupportData:true,status:"confirmado" });
    expect(goalsWithoutRecentRecord(db,p,"2026-10-10").some((x)=>x.id===g.id)).toBe(true);
    need(db.records.find((r)=>r.id==="test")).date="2026-09-11";
    expect(goalsWithoutRecentRecord(db,p,"2026-10-10").some((x)=>x.id===g.id)).toBe(false);
    g.reviewDate="2026-10-10"; expect(reviewReminder(p,"2026-10-10")).toContain("hoje");
  });
  it("plano de emergência não salva sem documento do médico", () => {
    const db = buildSeed(); const c = care(db); const plan = need(c.emergencyPlan);
    expect(()=>saveEmergencyPlan(db,COORD,c.studentId,{...plan,documentId:"inexistente"},NOW)).toThrow(INCLUSION_MSG.emergencyNeedsDoc);
  });
  it("migração mantém dados e não duplica exemplos", () => {
    const db = buildSeed(); const old = db.inclusionPlans; withInclusionDefaults(db); expect(db.inclusionPlans).toBe(old); expect(db.records.filter((r)=>r.id==="reg-inc-1")).toHaveLength(1);
  });
  it("leitura de inclusão entra no histórico", () => {
    const db=buildSeed(); const p=active(db); logInclusionOpened(db,teacher(db,p.studentId),p.studentId,NOW);
    expect(db.accessLog[0]?.what).toContain("Abriu Inclusão e cuidados");
  });
});


describe("Guardião no caminho de gravação real do protótipo", () => {
  it("saveRecords recusa hipótese de diagnóstico e não guarda o registro", () => {
    resetDemo(); signIn("professora@demo.kuida", "kuida-demo");
    const state = getState();
    const k = need(state.db.classes.find((x) => x.teacherId === state.currentTeacherId));
    const st = need(state.db.students.find((x) => x.klassId === k.id));
    const count = state.db.records.length;
    expect(() => saveRecords([{ studentId: st.id, klassId: k.id, teacherId: k.teacherId, date: "2026-10-10", text: "acho que ele é autista", track: "aprendizagem", isSupportData: false }])).toThrow(INCLUSION_MSG.diagnosis);
    expect(getState().db.records).toHaveLength(count);
  });
  it("submitRound recusa hipótese de diagnóstico no relato escrito", () => {
    resetDemo(); signIn("professora@demo.kuida", "kuida-demo");
    const state = getState(); const k = need(state.db.classes.find((x) => x.teacherId === state.currentTeacherId));
    const st = need(state.db.students.find((x) => x.klassId === k.id));
    expect(() => submitRound({ studentId: st.id, klassId: k.id, kind: "texto", text: "acho que ele é autista" })).toThrow(INCLUSION_MSG.diagnosis);
    expect(getState().db.audioSubmissions).toHaveLength(0);
  });
  it("painel destaca receita vencendo em até 30 dias, sem mostrar condições", () => {
    const db = buildSeed(); const panel = need(inclusionPanel(db, COORD, NOW));
    const expiring = panel.rows.flatMap((r) => r.expiring);
    expect(expiring.filter((e) => e.expired)).toHaveLength(1);
    expect(expiring.filter((e) => !e.expired)).toHaveLength(2);
    expect(JSON.stringify(panel)).not.toContain("diabetes");
  });
});
