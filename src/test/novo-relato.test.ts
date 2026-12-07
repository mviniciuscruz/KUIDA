import { describe, expect, it } from "vitest";
import type { Actor } from "@/data/meetings";
import { familyPanel, isVisibleToFamily, releaseBlockReason, releaseRecord, PORTAL_MSG } from "@/data/portal";
import { REPORT_MSG, canWriteReport, reportBlockReason, simulateTranscription, writeReports, type ReportInput } from "@/data/relatos";
import { MAX_AUDIO_SECONDS } from "@/data/rounds";
import { buildSeed } from "@/data/seed";
import type { DB } from "@/data/types";

const NOW = new Date(2026, 9, 10, 8, 30);
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };

const familyOf = (db: DB) => db.people.find((p) => p.email === "familia@demo.kuida")!;
const childId = (db: DB) => familyOf(db).children[0]!.studentId;
const klassOfChild = (db: DB) => db.classes.find((k) => k.id === db.students.find((s) => s.id === childId(db))!.klassId)!;
const teacherOf = (db: DB): Actor => ({ role: "professora", userId: klassOfChild(db).teacherId });
const input = (db: DB, extra: Partial<ReportInput> = {}): ReportInput => ({
  studentId: childId(db),
  klassId: klassOfChild(db).id,
  date: "2026-10-10",
  text: "Montou o quebra-cabeça de doze peças sem ajuda e mostrou para a turma.",
  track: "aprendizagem",
  isSupportData: false,
  ...extra,
});
const news = (db: DB) => JSON.stringify(familyPanel(db, { personId: familyOf(db).id }, childId(db), NOW));

describe("Novo relato — quem pode", () => {
  it("professora, coordenadora e diretora podem; família não", () => {
    expect(canWriteReport("professora")).toBe(true);
    expect(canWriteReport("coordenacao")).toBe(true);
    expect(canWriteReport("direcao")).toBe(true);
    expect(canWriteReport("responsavel")).toBe(false);
  });

  it("os três perfis salvam e o relato guarda quem escreveu e com qual perfil", () => {
    for (const actor of [COORD, DIR]) {
      const db = buildSeed();
      const { records } = writeReports(db, actor, [input(db)], NOW);
      expect(records[0]).toMatchObject({ authorId: actor.userId, authorRole: actor.role, status: "confirmado" });
      expect(records[0]!.authorName).toBe(db.people.find((p) => p.id === actor.userId)!.name);
    }
    const db = buildSeed();
    const { records } = writeReports(db, teacherOf(db), [input(db)], NOW);
    expect(records[0]).toMatchObject({ authorId: klassOfChild(db).teacherId, authorRole: "professora" });
    expect(db.records.at(-1)!.id).toBe(records[0]!.id);
  });

  it("a família não registra relato, nem do próprio filho", () => {
    const db = buildSeed();
    const before = db.records.length;
    const fam: Actor = { role: "responsavel", userId: familyOf(db).id };
    expect(() => writeReports(db, fam, [input(db)], NOW)).toThrow(REPORT_MSG.notAllowed);
    expect(db.records.length).toBe(before);
  });

  it("a professora só registra nas turmas dela; coordenação e direção em qualquer turma", () => {
    const db = buildSeed();
    const other = db.classes.find((k) => k.teacherId !== teacherOf(db).userId && k.assistantTeacherId !== teacherOf(db).userId)!;
    expect(reportBlockReason(db, teacherOf(db), other.id)).toBe(REPORT_MSG.otherClass);
    expect(reportBlockReason(db, COORD, other.id)).toBeNull();
    expect(reportBlockReason(db, DIR, other.id)).toBeNull();
  });
});

describe("Novo relato em áudio", () => {
  it("salva só os metadados do áudio, nunca o arquivo", () => {
    const db = buildSeed();
    const smuggled = { ...input(db), audio: { durationSec: 42.4, url: "blob:http://kuida/abc", blob: "AAAA" } } as ReportInput;
    const { records } = writeReports(db, COORD, [smuggled], NOW);
    const saved = records[0]!;
    expect(saved.audio).toEqual({ kind: "audio", durationSec: 42, at: NOW.toISOString() });
    expect(Object.keys(saved.audio!).sort()).toEqual(["at", "durationSec", "kind"]);
    expect(JSON.stringify(db)).not.toContain("blob:");
    expect(saved.authorRole).toBe("coordenacao");
  });

  it("respeita o limite da gravação e não mexe no rodízio da rodada", () => {
    const db = buildSeed();
    const subs = db.audioSubmissions.length;
    const { records } = writeReports(db, DIR, [input(db, { audio: { durationSec: 999 } })], NOW);
    expect(records[0]!.audio!.durationSec).toBe(MAX_AUDIO_SECONDS);
    expect(db.audioSubmissions.length).toBe(subs);
  });

  it("a transcrição simulada cita a criança escolhida", () => {
    const db = buildSeed();
    const st = db.students.find((s) => s.id === childId(db))!;
    expect(simulateTranscription(db, { klassId: st.klassId, studentId: st.id })).toContain(st.name.split(" ")[0]);
  });

  it("segue a mesma aprovação do escrito: quem gravou não libera o próprio relato", () => {
    const db = buildSeed();
    const { records } = writeReports(db, COORD, [input(db, { audio: { durationSec: 30 } })], NOW);
    expect(releaseBlockReason(db, COORD, records[0]!)).toBe(PORTAL_MSG.ownRecord);
    expect(releaseBlockReason(db, DIR, records[0]!)).toBeNull();
  });
});

describe("Novo relato e o Portal da Família", () => {
  const TEXT = "Montou o quebra-cabeça de doze peças sem ajuda e mostrou para a turma.";

  it("relato novo, escrito ou em áudio, não aparece para a família sem liberação", () => {
    const db = buildSeed();
    const { records } = writeReports(db, teacherOf(db), [input(db), input(db, { audio: { durationSec: 20 } })], NOW);
    records.forEach((r) => expect(isVisibleToFamily(db, r)).toBe(false));
    expect(news(db)).not.toContain(TEXT);
  });

  it("relato pendente não aparece no portal, mesmo com versão para a família escrita", () => {
    const db = buildSeed();
    const { records } = writeReports(db, teacherOf(db), [input(db, { audio: { durationSec: 20 } })], NOW);
    const r = records[0]!;
    releaseRecord(db, COORD, r.id, "Montou um quebra-cabeça inteiro e ficou feliz em mostrar.", NOW);
    expect(news(db)).toContain("Montou um quebra-cabeça inteiro");
    expect(news(db)).not.toContain(TEXT);
    r.status = "pendente";
    expect(isVisibleToFamily(db, r)).toBe(false);
    expect(news(db)).not.toContain("Montou um quebra-cabeça inteiro");
  });
});
