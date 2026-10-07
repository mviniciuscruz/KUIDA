import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import { canSeeRetention, coverage, visibleClasses } from "@/data/store";

const base = { db: buildSeed(), currentTeacherId: "prof-2" };

describe("permissões", () => {
  it("professora não vê o radar de rematrícula", () => {
    expect(canSeeRetention({ ...base, role: "professora" })).toBe(false);
    expect(canSeeRetention({ ...base, role: "coordenacao" })).toBe(true);
    expect(canSeeRetention({ ...base, role: "direcao" })).toBe(true);
  });

  it("professora só vê as próprias turmas", () => {
    const ks = visibleClasses({ ...base, role: "professora" });
    expect(ks.length).toBeGreaterThan(0);
    expect(ks.length).toBeLessThan(base.db.classes.length);
    ks.forEach((k) => expect([k.teacherId, k.assistantTeacherId]).toContain("prof-2"));
  });
});

describe("cobertura fictícia", () => {
  it("não fica em 100% em julho a setembro", () => {
    const s = { ...base, role: "coordenacao" as const };
    for (const m of ["2026-07", "2026-08", "2026-09"]) {
      base.db.classes.forEach((k) => expect(coverage(s, k.id, m)).toBeLessThan(100));
    }
  });
});
