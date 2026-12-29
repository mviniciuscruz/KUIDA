import { describe, expect, it } from "vitest";
import { WATCH_SIZE, WATCH_TEXT, ensureWatchList, pickWatchList, schoolDayFor, watchDayLabel, watchView } from "@/data/deOlhoHoje";
import {
  DIARY_ITEM_IDS,
  DIARY_MSG,
  DIARY_PERIOD_LABEL,
  diaryBoard,
  diaryOffInClass,
  diaryPeriodOf,
  diarySettingOf,
  enableDiaryForClass,
  familyDiaryDays,
  isDiaryOn,
  seedFamilyDiary,
  setDiarySetting,
  suggestedDiaryItems,
  withDiaryDefaults,
} from "@/data/diario";
import type { Actor } from "@/data/meetings";
import { PERMISSION_MODULES } from "@/data/permissoes";
import { familyPanel } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { getWatchView } from "@/data/store";
import type { DB } from "@/data/types";

const TODAY = "2026-10-10"; // sábado (relógio da demonstração)
const NOW = new Date(2026, 9, 10, 9, 0);
const KLASS = "turma-2";
const PROF: Actor = { role: "professora", userId: "prof-2" };
const OTHER_PROF: Actor = { role: "professora", userId: "prof-3" };
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIRECAO: Actor = { role: "direcao", userId: "dir-1" };
const FAMILY_EMAILS = ["familia@demo.kuida", "familia2@demo.kuida", "todos@demo.kuida"];
const classOf = (db: DB) => db.students.filter((s) => s.klassId === KLASS);
const familyKids = (db: DB) => db.people.filter((p) => FAMILY_EMAILS.includes(p.email)).flatMap((p) => p.children.map((c) => ({ personId: p.id, studentId: c.studentId })));

describe("Diário do dia: período", () => {
  it("configuração antiga, sem o campo, vale integral", () => {
    expect(diaryPeriodOf({})).toBe("integral");
    const db = buildSeed();
    const s = db.diarySettings[0]!;
    delete s.period;
    expect(diaryBoard(db, COORD, TODAY).find((r) => r.studentId === s.studentId)!.period).toBe("integral");
    expect(DIARY_PERIOD_LABEL).toEqual({ integral: "Integral", normal: "Horário normal" });
  });

  it("o período só sugere os itens, que continuam editáveis", () => {
    expect(suggestedDiaryItems("integral")).toEqual(DIARY_ITEM_IDS);
    expect(suggestedDiaryItems("normal")).toEqual(["refeicao", "agua", "passou_mal"]);
    const db = buildSeed();
    const off = diaryOffInClass(db, KLASS)[0]!;
    const saved = setDiarySetting(db, COORD, off.id, { enabled: true, items: ["refeicao", "banho"], period: "normal" }, NOW);
    expect(saved).toMatchObject({ period: "normal", items: ["refeicao", "banho"] });
    // trocar só os itens mantém o período
    expect(setDiarySetting(db, COORD, off.id, { enabled: true, items: ["agua"] }, NOW).period).toBe("normal");
  });

  it("filtra por período em /diario", () => {
    const db = buildSeed();
    const all = diaryBoard(db, COORD, TODAY);
    expect(diaryBoard(db, COORD, TODAY, undefined, "integral").every((r) => r.period === "integral")).toBe(true);
    expect(diaryBoard(db, COORD, TODAY, undefined, "normal").every((r) => r.period === "normal")).toBe(true);
    expect(diaryBoard(db, COORD, TODAY, undefined, "integral").length + diaryBoard(db, COORD, TODAY, undefined, "normal").length).toBe(all.length);
  });

  it("o nome na interface é Diário do dia", () => {
    expect(PERMISSION_MODULES.find((m) => m.id === "diario")!.label).toBe("Diário do dia");
    expect(JSON.stringify(DIARY_MSG)).not.toMatch(/integral/i);
    expect(JSON.stringify(buildSeed().alerts)).not.toMatch(/no integral/);
  });
});

describe("Ligar para a turma toda", () => {
  it("liga só quem está desligado e não mexe em quem já estava ligado", () => {
    const db = buildSeed();
    const already = classOf(db).filter((s) => isDiaryOn(db, s.id));
    expect(already.length).toBeGreaterThan(0);
    const before = already.map((s) => JSON.stringify(diarySettingOf(db, s.id)));
    const off = diaryOffInClass(db, KLASS).map((s) => s.id);
    const turned = enableDiaryForClass(db, COORD, KLASS, { period: "normal", items: ["refeicao", "agua", "passou_mal"] }, NOW);
    expect(turned.sort()).toEqual(off.sort());
    expect(already.map((s) => JSON.stringify(diarySettingOf(db, s.id)))).toEqual(before);
    turned.forEach((id) => expect(diarySettingOf(db, id)).toMatchObject({ enabled: true, period: "normal", items: ["refeicao", "agua", "passou_mal"] }));
    expect(classOf(db).every((s) => isDiaryOn(db, s.id))).toBe(true);
    // de novo: ninguém mais para ligar
    expect(enableDiaryForClass(db, DIRECAO, KLASS, { period: "integral", items: DIARY_ITEM_IDS }, NOW)).toEqual([]);
    // outras turmas não mudam
    expect(db.students.filter((s) => s.klassId === "turma-4").some((s) => diarySettingOf(db, s.id).period === "normal" && turned.includes(s.id))).toBe(false);
  });

  it("professora não configura; precisa de pelo menos um item", () => {
    const db = buildSeed();
    expect(() => enableDiaryForClass(db, PROF, KLASS, { period: "normal", items: ["agua"] }, NOW)).toThrow(DIARY_MSG.onlyManagers);
    expect(() => setDiarySetting(db, PROF, classOf(db)[0]!.id, { enabled: true, items: ["agua"], period: "normal" }, NOW)).toThrow(DIARY_MSG.onlyManagers);
    expect(() => enableDiaryForClass(db, COORD, KLASS, { period: "normal", items: [] }, NOW)).toThrow(DIARY_MSG.noItems);
    expect(() => enableDiaryForClass(db, COORD, "turma-x", { period: "normal", items: ["agua"] }, NOW)).toThrow(DIARY_MSG.klassNotFound);
  });
});

describe("Como foi o dia, para a família", () => {
  it("todas as crianças das contas de família têm o diário ligado, no integral e no horário normal, com hoje preenchido", () => {
    const db = buildSeed();
    const kids = familyKids(db);
    expect(kids.length).toBeGreaterThanOrEqual(2);
    kids.forEach((k) => expect(isDiaryOn(db, k.studentId)).toBe(true));
    const periods = new Set(kids.map((k) => diaryPeriodOf(diarySettingOf(db, k.studentId))));
    expect(periods).toEqual(new Set(["integral", "normal"]));
    kids.forEach((k) => {
      const diary = familyPanel(db, { personId: k.personId }, k.studentId, NOW).diary!;
      expect(diary[0]).toMatchObject({ date: TODAY, isToday: true });
      expect(diary[0]!.timeline.length).toBeGreaterThan(0);
      expect(diary.length).toBeGreaterThan(2);
      expect(JSON.stringify(diary)).not.toMatch(/"authorName":"[^"]/);
    });
  });

  it("a família vê nos dois períodos e não vê com o diário desligado", () => {
    const db = buildSeed();
    const kid = familyKids(db)[0]!;
    const fam = { personId: kid.personId };
    (["integral", "normal"] as const).forEach((period) => {
      setDiarySetting(db, COORD, kid.studentId, { enabled: true, items: suggestedDiaryItems(period), period }, NOW);
      expect(familyPanel(db, fam, kid.studentId, NOW).diary).not.toBeNull();
    });
    setDiarySetting(db, COORD, kid.studentId, { enabled: false, items: [] }, NOW);
    expect(familyPanel(db, fam, kid.studentId, NOW).diary).toBeNull();
  });

  it("sem lançamento hoje, hoje vem vazio na frente e os dias anteriores continuam", () => {
    const db = buildSeed();
    const kid = familyKids(db)[0]!;
    db.diaryEntries = db.diaryEntries.filter((e) => !(e.studentId === kid.studentId && e.date === TODAY));
    const days = familyDiaryDays(db, kid.studentId, TODAY)!;
    expect(days[0]).toMatchObject({ date: TODAY, isToday: true, timeline: [] });
    expect(days.slice(1).every((d) => d.date < TODAY && d.timeline.length > 0)).toBe(true);
    expect(DIARY_MSG.emptyToday).toBe("A escola ainda não registrou nada hoje.");
  });

  it("dados já salvos ganham o diário das famílias sem perder o que a pessoa lançou", () => {
    const db = buildSeed();
    const kids = familyKids(db);
    // como estava salvo antes desta versão: sem o diário das famílias, com um lançamento da pessoa
    const mine = { id: "meu-lancamento", studentId: kids[0]!.studentId, klassId: KLASS, date: TODAY, time: "10:15", item: "agua" as const, authorId: "prof-2", authorName: "Professora" };
    db.diaryEntries = [...db.diaryEntries.filter((e) => !e.id.startsWith("dia-fam-")), mine];
    db.diarySettings = db.diarySettings.filter((s) => s.studentId !== kids[1]!.studentId);
    const custom = setDiarySetting(db, COORD, kids[0]!.studentId, { enabled: true, items: ["agua"], period: "normal" }, NOW);
    delete db.diaryVersion;
    withDiaryDefaults(db);
    expect(db.diaryEntries.some((e) => e.id === "meu-lancamento")).toBe(true);
    expect(db.diaryEntries.filter((e) => e.studentId === kids[0]!.studentId && e.date === TODAY)).toHaveLength(1);
    expect(diarySettingOf(db, kids[0]!.studentId)).toEqual(custom);
    expect(isDiaryOn(db, kids[1]!.studentId)).toBe(true);
    // aplicar de novo não duplica nada
    const count = db.diaryEntries.length;
    seedFamilyDiary(db);
    withDiaryDefaults(db);
    expect(db.diaryEntries.length).toBe(count);
  });
});

describe("De olho hoje", () => {
  /** Uma turma só para o teste, sem histórico: n crianças, sem registros. */
  function room(n: number) {
    const db = buildSeed();
    db.classes.push({ id: "turma-t", name: "Turma de teste", stage: "Educação Infantil", ageRange: "4 anos", teacherId: "prof-2" });
    for (let i = 1; i <= n; i++) db.students.push({ id: `t-${String(i).padStart(2, "0")}`, name: `Criança ${String(i).padStart(2, "0")} Teste`, klassId: "turma-t", guardianName: "Responsável", support: false, birthDate: "2021-01-01", distanceBand: null });
    return db;
  }
  const WEEK = ["2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16"];

  it("são 5 por dia; turma com menos de 5 entra inteira", () => {
    expect(WATCH_SIZE).toBe(5);
    const db = room(12);
    expect(ensureWatchList(db, "turma-t", WEEK[0]!)!.studentIds).toHaveLength(5);
    const small = room(3);
    expect(ensureWatchList(small, "turma-t", WEEK[0]!)!.studentIds.sort()).toEqual(["t-01", "t-02", "t-03"]);
    expect(ensureWatchList(buildSeed(), KLASS, WEEK[0]!)!.studentIds).toHaveLength(5);
  });

  it("a turma toda passa antes de alguém repetir, salvo para completar os 5 no fim da volta", () => {
    const db = room(12);
    const d1 = ensureWatchList(db, "turma-t", WEEK[0]!)!.studentIds;
    const d2 = ensureWatchList(db, "turma-t", WEEK[1]!)!.studentIds;
    const d3 = ensureWatchList(db, "turma-t", WEEK[2]!)!.studentIds;
    expect(new Set([...d1, ...d2]).size).toBe(10);
    // no terceiro dia: os 2 que faltavam vêm primeiro, e 3 da primeira lista completam os 5
    const firstTime = d3.filter((id) => !d1.includes(id) && !d2.includes(id));
    expect(firstTime).toHaveLength(2);
    expect(d3.slice(0, 2)).toEqual(firstTime);
    expect(d3.slice(2).every((id) => d1.includes(id))).toBe(true);
    expect(new Set([...d1, ...d2, ...d3]).size).toBe(12);
    // quem acabou de passar (segunda lista) não volta antes de quem passou primeiro
    expect(d3.some((id) => d2.includes(id))).toBe(false);
  });

  it("empate: quem está há mais tempo sem registro vem antes; depois, a ordem do cadastro", () => {
    const db = room(8);
    const rec = (studentId: string, date: string) => db.records.push({ id: `r-${studentId}-${date}`, studentId, klassId: "turma-t", teacherId: "prof-2", date, text: "Brincou no parque.", track: "social", isSupportData: false, status: "confirmado" });
    ["t-01", "t-02", "t-03", "t-04"].forEach((id) => rec(id, "2026-10-09"));
    rec("t-05", "2026-10-01");
    expect(pickWatchList(db, "turma-t", WEEK[0]!)).toEqual(["t-06", "t-07", "t-08", "t-05", "t-01"]);
  });

  it("quem faltou no dia em que foi sugerido volta na próxima lista", () => {
    const db = room(12);
    const d1 = ensureWatchList(db, "turma-t", WEEK[0]!)!.studentIds;
    const absent = d1[2]!;
    db.attendance.push({ id: "falta-teste", studentId: absent, klassId: "turma-t", date: WEEK[0]!, present: false, late: false, mood: null });
    const d2 = ensureWatchList(db, "turma-t", WEEK[1]!)!.studentIds;
    expect(d2).toContain(absent);
    expect(d2.filter((id) => d1.includes(id))).toEqual([absent]);
    expect(watchView(db, PROF, "turma-t", WEEK[0]!)!.items.find((i) => i.studentId === absent)!.status).toBe("faltou");
  });

  it("a lista do dia não muda no mesmo dia, nem depois de um registro; o contador mostra o que foi registrado", () => {
    const db = room(12);
    const list = ensureWatchList(db, "turma-t", WEEK[0]!)!.studentIds;
    const first = list[0]!;
    db.records.push({ id: "r-novo", studentId: first, klassId: "turma-t", teacherId: "prof-2", date: WEEK[0]!, text: "Contou uma história na roda.", track: "aprendizagem", isSupportData: false, status: "confirmado" });
    db.audioSubmissions.push({ id: "env-novo", studentId: list[1]!, klassId: "turma-t", teacherId: "prof-2", at: `${WEEK[0]}T10:00:00.000Z`, kind: "audio", status: "recebida" });
    expect(ensureWatchList(db, "turma-t", WEEK[0]!)!.studentIds).toEqual(list);
    expect(db.watchLists.filter((l) => l.klassId === "turma-t" && l.date === WEEK[0])).toHaveLength(1);
    const view = watchView(db, PROF, "turma-t", WEEK[0]!)!;
    expect(view.items.map((i) => i.studentId)).toEqual(list);
    expect(view).toMatchObject({ done: 2, total: 5, readOnly: false, isToday: true, text: WATCH_TEXT });
    expect(view.items[0]!.status).toBe("registrado");
    expect(view.items[2]!.status).toBe("a_registrar");
  });

  it("só de segunda a sexta: no sábado da demonstração mostra a lista da segunda, com a data", () => {
    expect(schoolDayFor("2026-10-10")).toBe("2026-10-12");
    expect(schoolDayFor("2026-10-11")).toBe("2026-10-12");
    expect(schoolDayFor("2026-10-14")).toBe("2026-10-14");
    expect(watchDayLabel("2026-10-12")).toBe("segunda-feira, 12/10");
    const db = buildSeed();
    expect(watchView(db, PROF, KLASS, TODAY)).toMatchObject({ date: "2026-10-12", isToday: false });
    expect(ensureWatchList(db, KLASS, TODAY)!.date).toBe("2026-10-12");
  });

  it("não usa humor, alertas, saúde, notas nem comportamento, e não mostra motivo", () => {
    const db = room(12);
    const before = pickWatchList(db, "turma-t", WEEK[0]!);
    db.alerts.push({ id: "al-t", studentId: "t-09", rule: "choro_chegada", reason: "x", suggestedAction: "x", createdAt: "2026-10-09", status: "aberto" });
    db.attendance.push({ id: "humor-t", studentId: "t-10", klassId: "turma-t", date: "2026-10-09", present: true, late: false, mood: "triste" });
    db.occurrences.push({ ...(db.occurrences[0] ?? ({} as DB["occurrences"][number])), id: "oc-t", studentId: "t-11" });
    expect(pickWatchList(db, "turma-t", WEEK[0]!)).toEqual(before);
    const view = watchView(db, PROF, "turma-t", WEEK[0]!)!;
    expect(Object.keys(view.items[0]!).sort()).toEqual(["name", "status", "studentId"]);
    expect(WATCH_TEXT).toBe("É a vez destas crianças no rodízio. Todas passam por aqui.");
  });

  it("direção e coordenação só leem; psicóloga, família e professora de outra turma não veem", () => {
    const db = buildSeed();
    expect(watchView(db, COORD, KLASS, TODAY)!.readOnly).toBe(true);
    expect(watchView(db, DIRECAO, KLASS, TODAY)!.readOnly).toBe(true);
    expect(watchView(db, PROF, KLASS, TODAY)!.readOnly).toBe(false);
    expect(watchView(db, OTHER_PROF, KLASS, TODAY)).toBeNull();
    expect(watchView(db, { role: "psicologa", userId: db.psychologist.id }, KLASS, TODAY)).toBeNull();
    expect(watchView(db, { role: "responsavel", userId: "x" }, KLASS, TODAY)).toBeNull();
    expect(getWatchView(KLASS, { db, role: "responsavel", currentTeacherId: "prof-2" })).toBeNull();
    expect(getWatchView(KLASS, { db, role: "psicologa", currentTeacherId: "prof-2" })).toBeNull();
    // o portal da família não carrega nada do rodízio
    const kid = familyKids(db)[0]!;
    ensureWatchList(db, KLASS, TODAY);
    expect(JSON.stringify(familyPanel(db, { personId: kid.personId }, kid.studentId, NOW))).not.toMatch(/De olho hoje|rodízio|watch/i);
  });
});
