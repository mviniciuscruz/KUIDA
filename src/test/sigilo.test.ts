import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  assessmentStatusList, canRequestAssessment, canScheduleSession, canSeeAssessmentDetails,
  canSeeRetention, sharedRecommendations, visibleStudents,
} from "@/data/store";
import type { Role } from "@/data/types";

const db = buildSeed();
const as = (role: Role) => ({ db, role, currentTeacherId: "prof-2" });

describe("sigilo do caderno de avaliação", () => {
  it("só a psicóloga vê detalhes da avaliação", () => {
    expect(canSeeAssessmentDetails(as("psicologa"))).toBe(true);
    (["direcao", "coordenacao", "professora"] as Role[]).forEach((r) =>
      expect(canSeeAssessmentDetails(as(r))).toBe(false),
    );
  });

  it("visão da escola traz apenas id, aluno e status", () => {
    const list = assessmentStatusList(as("coordenacao"));
    expect(list.length).toBe(6);
    list.forEach((a) => expect(Object.keys(a).sort()).toEqual(["id", "status", "studentId"]));
  });

  it("recomendações aparecem só quando compartilhadas e sem dados clínicos", () => {
    const shared = db.assessments.filter((a) => a.recommendations.shared);
    expect(shared.length).toBe(2);
    expect(shared.every((a) => a.status === "concluida")).toBe(true);
    const recs = sharedRecommendations(as("coordenacao"), shared[0]!.studentId);
    expect(recs.length).toBe(1);
    expect(Object.keys(recs[0]!).sort()).toEqual(["by", "id", "text"]);
    const notShared = db.assessments.find((a) => !a.recommendations.shared)!;
    expect(sharedRecommendations(as("coordenacao"), notShared.studentId).length).toBe(0);
  });

  it("professora só vê recomendações de alunos das próprias turmas", () => {
    const mine = new Set(visibleStudents(as("professora")).map((s) => s.id));
    db.assessments.filter((a) => a.recommendations.shared).forEach((a) => {
      const recs = sharedRecommendations(as("professora"), a.studentId);
      expect(recs.length).toBe(mine.has(a.studentId) ? 1 : 0);
    });
  });

  it("só a coordenação solicita avaliação", () => {
    expect(canRequestAssessment(as("coordenacao"))).toBe(true);
    expect(canRequestAssessment(as("professora"))).toBe(false);
    expect(canRequestAssessment(as("direcao"))).toBe(false);
  });

  it("sem autorização da família não agenda sessão", () => {
    const pending = db.assessments.find((a) => a.status === "aguardando_autorizacao")!;
    expect(canScheduleSession(pending)).toBe(false);
    const ok = db.assessments.find((a) => a.authorization)!;
    expect(canScheduleSession(ok)).toBe(true);
  });

  it("psicóloga não vê o radar de rematrícula", () => {
    expect(canSeeRetention(as("psicologa"))).toBe(false);
  });
});
