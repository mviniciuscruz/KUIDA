import { describe, expect, it } from "vitest";
import {
  COMMUTE_MSG,
  MAX_HIGHLIGHTS,
  canSeeCommute,
  commuteReport,
  schoolDays,
  weekdayIndex,
} from "@/data/commute";
import { buildSeed } from "@/data/seed";
import { DISTANCE_BANDS, type AttendanceMark, type DB, type DistanceBand, type Role, type Student } from "@/data/types";

const DIR = { role: "direcao" as Role };
const DAYS = schoolDays("2026-10-09", 20);

type Pattern = (dayIndex: number, date: string) => Partial<Pick<AttendanceMark, "present" | "late" | "mood">>;

/** Base pequena e controlada: grupos de alunos por faixa, cada grupo com um padrão de chamada. */
function craft(groups: { band: DistanceBand | null; count: number; pattern?: Pattern }[]) {
  const students: Student[] = [];
  const attendance: AttendanceMark[] = [];
  groups.forEach((g, gi) => {
    for (let i = 0; i < g.count; i++) {
      const id = `t-${gi}-${i}`;
      students.push({
        id,
        name: `Criança ${gi}-${i} Sobrenome`,
        klassId: "k1",
        guardianName: "Responsável",
        support: false,
        birthDate: "2020-01-01",
        distanceBand: g.band,
      });
      DAYS.forEach((date, di) => {
        const p = { present: true, late: false, mood: "feliz" as const, ...g.pattern?.(di, date) };
        attendance.push({
          id: `m-${id}-${di}`,
          studentId: id,
          klassId: "k1",
          date,
          present: p.present,
          late: p.present && p.late,
          mood: p.present ? p.mood : null,
        });
      });
    }
  });
  return { students, attendance };
}

/** Falta nos primeiros `n` dos 20 dias. */
const absentFirst = (n: number): Pattern => (di) => ({ present: di >= n });

describe("deslocamento: quem vê", () => {
  it("só a direção consegue calcular", () => {
    const db = buildSeed();
    expect(() => commuteReport(db, DIR, { days: 40 })).not.toThrow();
    for (const role of ["coordenacao", "professora", "psicologa"] as Role[]) {
      expect(canSeeCommute({ role })).toBe(false);
      expect(() => commuteReport(db, { role }, { days: 40 })).toThrow(COMMUTE_MSG.onlyDirection);
    }
  });
});

describe("deslocamento: grupo mínimo", () => {
  it("faixa com menos de 10 alunos não mostra números", () => {
    const db = craft([
      { band: "ate_1km", count: 12 },
      { band: "mais_5km", count: 9, pattern: absentFirst(10) },
    ]);
    const r = commuteReport(db, DIR, { days: 20 });
    expect(r.bands.find((b) => b.band === "ate_1km")?.numbers?.students).toBe(12);
    expect(r.bands.find((b) => b.band === "mais_5km")?.numbers).toBeNull();
    // faixa pequena também não gera ponto de atenção, por maior que seja a diferença
    expect(r.highlights.join(" ")).not.toContain("mais de 5 km");
  });

  it("vale também depois do filtro de turma", () => {
    const db: DB = buildSeed();
    const klassId = db.classes[0]!.id;
    const r = commuteReport(db, DIR, { days: 40, klassId });
    r.bands.forEach((b) => {
      const count = db.students.filter((s) => s.klassId === klassId && s.distanceBand === b.band).length;
      if (count < 10) expect(b.numbers).toBeNull();
      else expect(b.numbers?.students).toBe(count);
    });
    expect(r.bands.some((b) => b.numbers === null)).toBe(true);
  });
});

describe("deslocamento: sem nomes", () => {
  it("nenhum nome ou id de aluno aparece no resultado do cálculo", () => {
    const db = buildSeed();
    for (const days of [20, 40] as const) {
      const json = JSON.stringify(commuteReport(db, DIR, { days }));
      db.students.forEach((s) => {
        expect(json).not.toContain(s.name);
        expect(json).not.toContain(s.name.split(" ")[0]!);
        expect(json).not.toContain(`"${s.id}"`);
        expect(json).not.toContain(s.guardianName);
      });
    }
  });
});

describe("deslocamento: alunos sem faixa", () => {
  it("ficam fora do cálculo e são contados à parte", () => {
    const db = craft([
      { band: "ate_1km", count: 10 },
      { band: "1_3km", count: 10 },
      { band: null, count: 4, pattern: () => ({ present: false }) },
    ]);
    const r = commuteReport(db, DIR, { days: 20 });
    expect(r.withoutBand).toBe(4);
    expect(r.school?.students).toBe(20);
    // os quatro só faltaram; se entrassem, a presença da escola cairia
    expect(r.school?.presence).toBe(100);
  });

  it("os dados fictícios têm 5 alunos sem CEP e as quatro faixas", () => {
    const db = buildSeed();
    const r = commuteReport(db, DIR, { days: 40 });
    expect(r.withoutBand).toBe(5);
    expect(r.period?.days).toBe(40);
    const total = r.bands.reduce((n, b) => n + (b.numbers?.students ?? 0), 0);
    expect(total).toBe(db.students.length - 5);
    expect(r.bands.map((b) => b.band)).toEqual(DISTANCE_BANDS);
    expect(db.attendance.every((m) => weekdayIndex(m.date) >= 0)).toBe(true);
    expect(db.attendance.every((m) => m.present || (m.mood === null && !m.late))).toBe(true);
  });
});

describe("deslocamento: pontos de atenção", () => {
  it("só aparecem com diferença de 5 pontos ou mais", () => {
    // tudo igual entre as faixas: nada a apontar
    const calm = commuteReport(craft([{ band: "ate_1km", count: 25 }, { band: "mais_5km", count: 25 }]), DIR, { days: 20 });
    expect(calm.highlights).toEqual([]);

    // 4 pontos: 2 de 25 alunos da faixa faltam sempre → 92% contra 96% na escola
    const four = craft([
      { band: "ate_1km", count: 25 },
      { band: "mais_5km", count: 23 },
      { band: "mais_5km", count: 2, pattern: () => ({ present: false }) },
    ]);
    const r4 = commuteReport(four, DIR, { days: 20 });
    expect(Math.round(r4.school!.presence - r4.bands[3]!.numbers!.presence)).toBe(4);
    expect(r4.highlights).toEqual([]);

    // 10 pontos: 5 de 25 faltam sempre → 80% contra 90% na escola
    const ten = craft([
      { band: "ate_1km", count: 25 },
      { band: "mais_5km", count: 20 },
      { band: "mais_5km", count: 5, pattern: () => ({ present: false }) },
    ]);
    const r10 = commuteReport(ten, DIR, { days: 20 });
    expect(r10.highlights).toHaveLength(1);
    expect(r10.highlights[0]).toContain("Alunos a mais de 5 km faltam mais");
    expect(r10.highlights[0]).toContain("80% de presença contra 90% na escola");
    expect(r10.highlights[0]).toContain("Vale conversar com as famílias sobre transporte.");
  });

  it("aponta o dia da semana quando a diferença é maior nele", () => {
    const db = craft([
      { band: "ate_1km", count: 20 },
      { band: "mais_5km", count: 20, pattern: (_di, date) => ({ present: weekdayIndex(date) !== 0 }) },
    ]);
    const r = commuteReport(db, DIR, { days: 20 });
    expect(r.highlights[0]).toContain("faltam mais às segundas-feiras (0% de presença contra 50% na escola)");
  });

  it("no máximo 3 pontos de atenção", () => {
    const bad: Pattern = (di) => ({ present: di % 2 === 0, late: true, mood: "triste" });
    const db = craft([
      { band: "ate_1km", count: 40 },
      { band: "1_3km", count: 40 },
      { band: "3_5km", count: 12, pattern: bad },
      { band: "mais_5km", count: 12, pattern: bad },
    ]);
    const r = commuteReport(db, DIR, { days: 20 });
    expect(r.highlights).toHaveLength(MAX_HIGHLIGHTS);
  });
});
