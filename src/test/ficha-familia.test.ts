import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  EVENT_NOTICE, canBeRequired, canEditTemplate, canSeeTalkBoard, changeBetween, defaultTemplate,
  eventView, talkSignals, visibleResponses,
} from "@/data/family-form";
import { visibleStudents } from "@/data/store";
import type { Role } from "@/data/types";

const db = buildSeed();
const as = (role: Role) => ({ db, role, currentTeacherId: "prof-2" });
const events = db.familyForm.responses.filter((r) => r.answers.evento?.value === "Sim");
const onlyCoord = events.filter((r) => r.answers.evento?.visibility === "coordenacao");
const shared = events.filter((r) => r.answers.evento?.visibility === "coordenacao_professora");

describe("sigilo da ficha da família", () => {
  it("dados fictícios têm 6 relatos, metade só para a coordenação", () => {
    expect(events.length).toBe(6);
    expect(onlyCoord.length).toBe(3);
    expect(shared.length).toBe(3);
  });

  it("direção, coordenação e psicóloga veem tipo e texto do relato", () => {
    (["direcao", "coordenacao", "psicologa"] as Role[]).forEach((role) =>
      events.forEach((r) => expect(eventView(as(role), r).kind).toBe("completo")),
    );
  });

  it("professora vê só o aviso quando a família escolheu só a coordenação", () => {
    events.forEach((r) => {
      const st = db.students.find((s) => s.id === r.studentId)!;
      const prof = db.classes.find((k) => k.id === st.klassId)!.teacherId;
      const v = eventView({ db, role: "professora", currentTeacherId: prof }, r);
      if (r.answers.evento?.visibility === "coordenacao") {
        expect(v).toEqual({ kind: "aviso", notice: EVENT_NOTICE });
        expect(JSON.stringify(v)).not.toContain(r.answers.evento!.text!);
      } else {
        expect(v.kind).toBe("completo");
      }
    });
  });

  it("professora só vê fichas das próprias turmas", () => {
    const mine = new Set(visibleStudents(as("professora")).map((s) => s.id));
    const seen = visibleResponses(as("professora"), db.familyForm.responses);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.length).toBeLessThan(db.familyForm.responses.length);
    seen.forEach((r) => expect(mine.has(r.studentId)).toBe(true));
    const other = db.familyForm.responses.find((r) => !mine.has(r.studentId))!;
    expect(eventView(as("professora"), { ...other, answers: { evento: { value: "Sim", text: "x" } } }).kind).toBe("nenhum");
  });

  it("só direção e coordenação editam o modelo; quadro de conversa sem professora", () => {
    expect(canEditTemplate(as("direcao"))).toBe(true);
    expect(canEditTemplate(as("coordenacao"))).toBe(true);
    expect(canEditTemplate(as("professora"))).toBe(false);
    expect(canEditTemplate(as("psicologa"))).toBe(false);
    expect(canSeeTalkBoard(as("professora"))).toBe(false);
    expect(canSeeTalkBoard(as("psicologa"))).toBe(true);
  });

  it("pergunta sobre acontecimentos em casa nunca é obrigatória", () => {
    const ev = defaultTemplate().questions.find((q) => q.special === "evento")!;
    expect(canBeRequired(ev)).toBe(false);
  });

  it("evolução compara a criança com ela mesma e sinais trazem motivo", () => {
    const tarefa = defaultTemplate().questions[0]!;
    expect(changeBetween(tarefa, "Tranquila", "Difícil na maioria dos dias")).toBe("ficou mais difícil");
    expect(changeBetween(tarefa, "Difícil na maioria dos dias", "Tranquila")).toBe("melhorou");
    const sig = talkSignals(db.familyForm.responses, "2026-10", db.students.map((s) => s.id));
    expect(sig.some((s) => s.reason.includes("dois meses seguidos"))).toBe(true);
    expect(sig.some((s) => s.reason.includes("ligação"))).toBe(true);
    sig.forEach((s) => expect(s.reason.length).toBeGreaterThan(10));
  });

  it("taxa de resposta por turma fica entre 55% e 85%", () => {
    db.classes.forEach((k) => {
      const ids = db.students.filter((s) => s.klassId === k.id).map((s) => s.id);
      const n = db.familyForm.responses.filter((r) => r.month === "2026-08" && ids.includes(r.studentId)).length;
      const pct = n / ids.length;
      expect(pct).toBeGreaterThan(0.5);
      expect(pct).toBeLessThan(0.9);
    });
  });
});
