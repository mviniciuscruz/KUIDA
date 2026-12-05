import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  LABEL_ERROR,
  canEditQuestions,
  clampPerStudent,
  cycleStart,
  isQuestionTrack,
  localDate,
  nextCycleStart,
  questionsForStudent,
  roundStudents,
  validateQuestionText,
} from "@/data/rounds";
import { SUGGESTED_QUESTIONS, type AudioSubmission, type DB } from "@/data/types";

// quarta-feira, 9 de dezembro de 2026 (semana ISO 50, par)
const NOW = new Date(2026, 11, 9, 10, 30);

function seed(): DB {
  return buildSeed();
}

function submission(db: DB, studentId: string, teacherId: string, at: Date): AudioSubmission {
  const klassId = db.students.find((s) => s.id === studentId)!.klassId;
  return {
    id: `env-${db.audioSubmissions.length}`,
    studentId,
    klassId,
    teacherId,
    at: at.toISOString(),
    kind: "audio",
    durationSec: 30,
    status: "recebida",
  };
}

describe("perguntas de recorrência", () => {
  it("a escola começa com ciclo semanal, 3 perguntas por aluno e as 3 perguntas padrão", () => {
    const db = seed();
    expect(db.questionSettings).toEqual({ cycle: "semanal", perStudent: 3 });
    expect(db.schoolQuestions.map((q) => q.text)).toEqual([
      "Como a criança resolveu um desafio ou uma atividade hoje?",
      "Como a criança mostrou o que estava sentindo hoje? O que ela fez ou disse?",
      "Como foi a interação com os colegas hoje? Descreva um momento.",
    ]);
    expect(db.schoolQuestions.every((q) => q.active)).toBe(true);
  });

  it("tem 16 sugestões e nenhuma na trilha Casa", () => {
    expect(SUGGESTED_QUESTIONS).toHaveLength(16);
    expect(SUGGESTED_QUESTIONS.every((q) => isQuestionTrack(q.track))).toBe(true);
    expect(isQuestionTrack("casa")).toBe(false);
  });

  it("todas as sugestões passam na validação", () => {
    SUGGESTED_QUESTIONS.forEach((q) => expect(validateQuestionText(q.text)).toBeNull());
  });

  it("aceita texto entre 5 e 200 caracteres", () => {
    expect(validateQuestionText("abcd")).not.toBeNull();
    expect(validateQuestionText("abcde")).toBeNull();
    expect(validateQuestionText("a".repeat(200))).toBeNull();
    expect(validateQuestionText("a".repeat(201))).not.toBeNull();
  });

  it("bloqueia rótulo ou diagnóstico, sem diferenciar maiúsculas e acentos", () => {
    for (const t of [
      "A criança parece AUTISTA?",
      "Ela tem TDAH?",
      "Ficou hiperativo hoje?",
      "Qual o diagnostico dela?",
      "Já tem LAUDO?",
      "Algum transtorno aparente?",
      "Mostrou alguma deficiência?",
      "Tem alguma doenca?",
      "Tomou o remedio hoje?",
    ]) {
      expect(validateQuestionText(t)).toBe(LABEL_ERROR);
    }
  });

  it("perguntas por aluno ficam entre 1 e 5", () => {
    expect(clampPerStudent(0)).toBe(1);
    expect(clampPerStudent(9)).toBe(5);
    expect(clampPerStudent(3)).toBe(3);
  });

  it("só Direção e Coordenação editam", () => {
    expect(canEditQuestions({ role: "direcao" })).toBe(true);
    expect(canEditQuestions({ role: "coordenacao" })).toBe(true);
    expect(canEditQuestions({ role: "professora" })).toBe(false);
    expect(canEditQuestions({ role: "psicologa" })).toBe(false);
  });
});

describe("início do ciclo", () => {
  it("diário começa hoje à 0h", () => {
    const s = cycleStart("diario", NOW);
    expect(localDate(s)).toBe("2026-12-09");
    expect(s.getHours()).toBe(0);
  });

  it("semanal começa na segunda-feira à 0h", () => {
    expect(localDate(cycleStart("semanal", NOW))).toBe("2026-12-07");
    expect(localDate(cycleStart("semanal", new Date(2026, 11, 13, 23)))).toBe("2026-12-07"); // domingo
    expect(localDate(nextCycleStart("semanal", NOW))).toBe("2026-12-14");
  });

  it("quinzenal começa na segunda-feira da semana ISO ímpar", () => {
    expect(localDate(cycleStart("quinzenal", NOW))).toBe("2026-11-30"); // semana 49
    expect(localDate(cycleStart("quinzenal", new Date(2026, 11, 2)))).toBe("2026-11-30");
    expect(localDate(nextCycleStart("quinzenal", NOW))).toBe("2026-12-14"); // semana 51
  });

  it("mensal começa no dia 1", () => {
    expect(localDate(cycleStart("mensal", NOW))).toBe("2026-12-01");
    expect(localDate(nextCycleStart("mensal", NOW))).toBe("2027-01-01");
  });
});

describe("rodada", () => {
  const db0 = seed();
  const klass = db0.classes.find((k) => k.teacherId === "prof-2")!;

  it("começa com todos os alunos da turma pendentes, em ordem alfabética", () => {
    const r = roundStudents(seed(), klass.id, "prof-2", NOW);
    expect(r.total).toBeGreaterThan(0);
    expect(r.pending).toHaveLength(r.total);
    const names = r.pending.map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });

  it("envio da professora no ciclo tira o aluno da lista; envio de ciclo anterior não", () => {
    const db = seed();
    const [a, b] = roundStudents(db, klass.id, "prof-2", NOW).pending;
    db.audioSubmissions.push(submission(db, a!.id, "prof-2", new Date(2026, 11, 8, 9)));
    db.audioSubmissions.push(submission(db, b!.id, "prof-2", new Date(2026, 11, 4, 9)));
    const r = roundStudents(db, klass.id, "prof-2", NOW);
    expect(r.done.map((d) => d.student.id)).toEqual([a!.id]);
    expect(r.pending.some((s) => s.id === b!.id)).toBe(true);
  });

  it("registro da professora com data no ciclo também conta", () => {
    const db = seed();
    const [a] = roundStudents(db, klass.id, "prof-2", NOW).pending;
    db.records.push({
      id: "reg-t",
      studentId: a!.id,
      klassId: klass.id,
      teacherId: "prof-2",
      date: "2026-12-07",
      text: "Montou o quebra-cabeça.",
      track: "aprendizagem",
      isSupportData: false,
      status: "confirmado",
    });
    expect(roundStudents(db, klass.id, "prof-2", NOW).done.map((d) => d.student.id)).toEqual([
      a!.id,
    ]);
  });

  it("envio ou registro de outra professora não conta", () => {
    const db = seed();
    const [a] = roundStudents(db, klass.id, "prof-2", NOW).pending;
    db.audioSubmissions.push(submission(db, a!.id, "prof-1", new Date(2026, 11, 8, 9)));
    db.records.push({
      id: "reg-t",
      studentId: a!.id,
      klassId: klass.id,
      teacherId: "prof-1",
      date: "2026-12-08",
      text: "Leu em voz alta.",
      track: "aprendizagem",
      isSupportData: false,
      status: "confirmado",
    });
    expect(roundStudents(db, klass.id, "prof-2", NOW).done).toHaveLength(0);
  });
});

describe("perguntas da vez", () => {
  function withFive() {
    const db = seed();
    db.schoolQuestions = ["A", "B", "C", "D", "E"].map((t, i) => ({
      id: t,
      text: `Pergunta ${t}`,
      track: "social" as const,
      active: true,
      order: i + 1,
    }));
    db.questionSettings.perStudent = 2;
    return db;
  }

  it("mostra N perguntas ativas em ordem", () => {
    const db = withFive();
    const st = db.students[0]!;
    expect(questionsForStudent(db, st.id).map((q) => q.id)).toEqual(["A", "B"]);
  });

  it("desloca em envios anteriores × perguntas por aluno, com volta ao começo", () => {
    const db = withFive();
    const st = db.students[0]!;
    db.audioSubmissions.push(submission(db, st.id, "prof-2", NOW));
    expect(questionsForStudent(db, st.id).map((q) => q.id)).toEqual(["C", "D"]);
    db.audioSubmissions.push(submission(db, st.id, "prof-2", NOW));
    expect(questionsForStudent(db, st.id).map((q) => q.id)).toEqual(["E", "A"]);
    // outro aluno segue do início
    expect(questionsForStudent(db, db.students[1]!.id).map((q) => q.id)).toEqual(["A", "B"]);
  });

  it("pula as perguntas desativadas", () => {
    const db = withFive();
    db.schoolQuestions[0]!.active = false;
    expect(questionsForStudent(db, db.students[0]!.id).map((q) => q.id)).toEqual(["B", "C"]);
  });
});
