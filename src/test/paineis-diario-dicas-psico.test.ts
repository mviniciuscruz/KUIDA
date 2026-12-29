import { describe, expect, it } from "vitest";
import { FAMILY_TIPS, MAX_TIPS_PER_RELEASE, TIP_MSG, needsFamilyAttention, suggestTips, tipLibrary } from "@/data/dicas";
import { DIARY_MSG, SICK_ALERT_RULE, addDiaryEntry, diaryBoard, familyDiaryDays, setDiarySetting, undoDiaryEntry } from "@/data/diario";
import type { Actor } from "@/data/meetings";
import { PANEL_MSG, classBadge, classPanel, familiesPanel, panelPeriod, panelStudents, studentYearPanel, teacherPanel } from "@/data/paineis";
import { PERMISSION_MSG, cellState } from "@/data/permissoes";
import { accessNotice, canOpenPath } from "@/data/pessoas";
import { familyChildren, familyPanel, releaseRecord, releaseBlockReason } from "@/data/portal";
import { PSY_MSG, PSY_NOTICE, acceptFollowUp, addEvaluation, discardFollowUp, extraSignals, followUpBoard, followUpReasons, studentPsyView } from "@/data/psico";
import { buildSeed } from "@/data/seed";
import { canSeePanels, canSeePsyFollowUp, getStudentPsy, visibleAlerts } from "@/data/store";
import type { DB, PsyEvaluation, Role } from "@/data/types";

const TODAY = "2026-10-10";
const NOW = new Date(2026, 9, 10, 10, 30); // relógio da demonstração
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIRECAO: Actor = { role: "direcao", userId: "dir-1" };
const PSI = (db: DB): Actor => ({ role: "psicologa", userId: db.psychologist.id });
const profOf = (db: DB, klassId: string): Actor => ({ role: "professora", userId: db.classes.find((k) => k.id === klassId)!.teacherId });
const otherProf = (db: DB, klassId: string): Actor => ({ role: "professora", userId: db.classes.find((k) => k.id !== klassId && k.teacherId !== db.classes.find((c) => c.id === klassId)!.teacherId)!.teacherId });
const as = (db: DB, role: Role) => ({ db, role, currentTeacherId: "prof-2" });
const sorted = (names: string[]) => [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
const guardianOf = (db: DB, email = "familia@demo.kuida") => ({ personId: db.people.find((p) => p.email === email)!.id });

describe("Painéis — sem ranking, sempre em ordem alfabética", () => {
  it("turmas, professoras, famílias e alunos saem por nome, em qualquer período", () => {
    const db = buildSeed();
    for (const period of ["30d", "mes", "bimestre", "ano"]) {
      const classes = classPanel(db, COORD, { period }, TODAY).cards.map((c) => c.name);
      expect(classes).toEqual(sorted(classes));
      const teachers = teacherPanel(db, COORD, { period }, TODAY).rows.map((t) => t.name);
      expect(teachers).toEqual(sorted(teachers));
      const families = familiesPanel(db, DIRECAO, { period }, TODAY).rows;
      expect(families.map((f) => f.name)).toEqual(sorted(families.map((f) => f.name)));
      families.forEach((f) => expect(f.toApproach.map((x) => x.name)).toEqual(sorted(f.toApproach.map((x) => x.name))));
    }
    const students = panelStudents(db, COORD).map((s) => s.name);
    expect(students).toEqual(sorted(students));
    expect(classPanel(db, COORD, {}, TODAY).cards).toHaveLength(db.classes.length);
  });

  it("a ordem não muda quando os números mudam (não é por desempenho)", () => {
    const db = buildSeed();
    const before = classPanel(db, COORD, {}, TODAY).cards.map((c) => c.name);
    const first = db.classes.find((k) => k.name === before[0])!;
    db.attendance.forEach((m) => {
      if (m.klassId === first.id) { m.present = false; m.mood = null; }
    });
    db.records = db.records.filter((r) => r.klassId !== first.id);
    const after = classPanel(db, COORD, {}, TODAY).cards;
    expect(after.map((c) => c.name)).toEqual(before);
    expect(after[0]!.frequency).toBe(0);
    expect(after[0]!.badge?.badge).toBe("apoio");
    expect(teacherPanel(db, COORD, {}, TODAY).rows.map((t) => t.name)).toEqual(sorted(teacherPanel(db, COORD, {}, TODAY).rows.map((t) => t.name)));
  });

  it("nenhuma linha traz posição, pontuação ou nota de aluno", () => {
    const db = buildSeed();
    const json = JSON.stringify([classPanel(db, COORD, {}, TODAY), teacherPanel(db, COORD, {}, TODAY), familiesPanel(db, COORD, {}, TODAY)]);
    expect(json).not.toMatch(/"(rank|position|posicao|score|pontuacao)"/i);
  });

  it("selos das turmas seguem os limites e sempre trazem o motivo", () => {
    expect(classBadge({ frequency: 90, frequencyBefore: 85, well: 60, wellBefore: 60 })?.badge).toBe("avancou");
    expect(classBadge({ frequency: 88, frequencyBefore: 85, well: 70, wellBefore: 60 })?.badge).toBe("avancou");
    expect(classBadge({ frequency: 88, frequencyBefore: 85, well: 65, wellBefore: 60 })).toBeNull();
    expect(classBadge({ frequency: 79, frequencyBefore: 79, well: 60, wellBefore: 60 })?.badge).toBe("apoio");
    expect(classBadge({ frequency: 85, frequencyBefore: 90, well: 60, wellBefore: 60 })?.badge).toBe("apoio");
    expect(classBadge({ frequency: 95, frequencyBefore: 95, well: 50, wellBefore: 60 })?.badge).toBe("apoio");
    expect(classBadge({ frequency: 79, frequencyBefore: 70, well: 60, wellBefore: 60 })?.reasons.length).toBeGreaterThan(0);
    expect(classBadge({ frequency: null, frequencyBefore: null, well: null, wellBefore: null })).toBeNull();
  });

  it("selos das professoras: 'Mais engajada' só com metade dos dias; 'Pouco uso' abaixo de 1/4, com o texto pedido", () => {
    const db = buildSeed();
    const { rows, note } = teacherPanel(db, COORD, {}, TODAY);
    expect(note).toBe("Mostra o uso do Kuida, não avalia a qualidade da aula.");
    rows.forEach((t) => {
      if (t.badge?.kind === "engajada") expect(t.daysWithRecord * 2).toBeGreaterThanOrEqual(t.schoolDays);
      if (t.badge?.kind === "pouco_uso") {
        expect(t.daysWithRecord * 4).toBeLessThan(t.schoolDays);
        expect(t.badge.reason).toContain("vale conversar sobre o que está difícil");
      }
      if (t.badge) expect(t.badge.reason.length).toBeGreaterThan(10);
    });
    // sem registros no período, ninguém é "mais engajada"
    db.records = [];
    expect(teacherPanel(db, COORD, {}, TODAY).rows.every((t) => t.badge?.kind !== "engajada")).toBe(true);
  });

  it("o período padrão são os últimos 30 dias, comparados com os 30 anteriores", () => {
    const p = panelPeriod(undefined, TODAY);
    expect(p.id).toBe("30d");
    expect(p.current).toMatchObject({ from: "2026-09-11", to: "2026-10-10" });
    expect(p.previous).toMatchObject({ from: "2026-08-12", to: "2026-09-10" });
    expect(panelPeriod("qualquer", TODAY).id).toBe("30d");
    expect(panelPeriod("mes", TODAY).current.from).toBe("2026-10-01");
    expect(panelPeriod("ano", TODAY).current.from).toBe("2026-01-01");
  });

  it("painel do aluno: saúde com quantas vezes passou mal no ano", () => {
    const db = buildSeed();
    const sick = db.diaryEntries.find((e) => e.item === "passou_mal")!;
    const panel = studentYearPanel(db, COORD, sick.studentId, 2026, TODAY);
    expect(panel.health?.sick).toBe(1);
    expect(panel.health?.notices).toBeGreaterThanOrEqual(1);
    expect(panel.diary.on).toBe(true);
    expect(panel.diary.averageSleepMinutes).toBeGreaterThan(0);
    expect(panel.monthly.reduce((n, m) => n + m.sick, 0)).toBe(1);
    expect(panel.attendance.present + panel.attendance.absent).toBeGreaterThan(0);
  });
});

describe("Painéis — só direção e coordenação", () => {
  it("a professora e a psicóloga não abrem /paineis nem recebem os dados", () => {
    const db = buildSeed();
    for (const role of ["professora", "psicologa", "responsavel"] as Role[]) {
      expect(canOpenPath(role, "/paineis", { roles: [role] })).toBe(false);
      expect(canSeePanels(as(db, role))).toBe(false);
      expect(() => classPanel(db, { role }, {}, TODAY)).toThrow(PANEL_MSG.notAllowed);
      expect(() => teacherPanel(db, { role }, {}, TODAY)).toThrow(PANEL_MSG.notAllowed);
      expect(() => familiesPanel(db, { role }, {}, TODAY)).toThrow(PANEL_MSG.notAllowed);
      expect(() => studentYearPanel(db, { role }, db.students[0]!.id, 2026, TODAY)).toThrow(PANEL_MSG.notAllowed);
    }
    expect(canOpenPath("coordenacao", "/paineis", { roles: ["coordenacao"] })).toBe(true);
    expect(canOpenPath("direcao", "/paineis", { roles: ["direcao"] })).toBe(true);
  });

  it("a professora vê o aviso de acesso e a matriz não deixa ampliar", () => {
    const db = buildSeed();
    const prof = db.people.find((p) => p.email === "professora@demo.kuida")!;
    expect(accessNotice({ personId: prof.id, role: "professora" }, "/paineis", { roles: ["professora"] })).not.toBeNull();
    expect(cellState("professora", "paineis", "ver")).toMatchObject({ byDefault: false, lock: PERMISSION_MSG.lockPanels });
    expect(cellState("psicologa", "paineis", "ver").lock).toBe(PERMISSION_MSG.lockPanels);
  });
});

describe("Diário do integral", () => {
  const kid = (db: DB) => db.diarySettings.find((s) => s.enabled && s.items.includes("passou_mal"))!;
  const klassOf = (db: DB, studentId: string) => db.students.find((s) => s.id === studentId)!.klassId;

  it("dados de exemplo: pelo menos 3 alunos com o diário ligado, dias preenchidos e um 'passou mal'", () => {
    const db = buildSeed();
    expect(db.diarySettings.filter((s) => s.enabled).length).toBeGreaterThanOrEqual(3);
    expect(new Set(db.diaryEntries.map((e) => e.date)).size).toBeGreaterThanOrEqual(3);
    expect(db.diaryEntries.filter((e) => e.item === "passou_mal")).toHaveLength(1);
    expect(db.alerts.filter((a) => a.rule === SICK_ALERT_RULE)).toHaveLength(1);
  });

  it("desligado por padrão; só direção e coordenação ligam", () => {
    const db = buildSeed();
    const off = db.students.find((s) => !db.diarySettings.some((x) => x.studentId === s.id))!;
    expect(diaryBoard(db, COORD, TODAY).some((r) => r.studentId === off.id)).toBe(false);
    expect(() => setDiarySetting(db, profOf(db, off.klassId), off.id, { enabled: true, items: ["xixi"] }, NOW)).toThrow(DIARY_MSG.onlyManagers);
    expect(() => setDiarySetting(db, COORD, off.id, { enabled: true, items: [] }, NOW)).toThrow(DIARY_MSG.noItems);
    setDiarySetting(db, COORD, off.id, { enabled: true, items: ["xixi", "sono"] }, NOW);
    expect(diaryBoard(db, profOf(db, off.klassId), TODAY).some((r) => r.studentId === off.id)).toBe(true);
  });

  it("a tela lista só os alunos com o diário ligado e das turmas da professora", () => {
    const db = buildSeed();
    const s = kid(db);
    const klassId = klassOf(db, s.studentId);
    const mine = diaryBoard(db, profOf(db, klassId), TODAY);
    expect(mine.length).toBeGreaterThan(0);
    mine.forEach((r) => expect(db.diarySettings.find((x) => x.studentId === r.studentId)?.enabled).toBe(true));
    expect(diaryBoard(db, otherProf(db, klassId), TODAY).some((r) => r.studentId === s.studentId)).toBe(false);
    expect(() => addDiaryEntry(db, otherProf(db, klassId), s.studentId, { item: "xixi" }, NOW)).toThrow(DIARY_MSG.notAllowed);
  });

  it("toque simples registra na hora e conta no dia; sono calcula os minutos; refeição pede qual e quanto", () => {
    const db = buildSeed();
    const s = db.diarySettings.find((x) => x.enabled && x.items.includes("xixi") && x.items.includes("sono") && x.items.includes("refeicao"))!;
    const prof = profOf(db, klassOf(db, s.studentId));
    addDiaryEntry(db, prof, s.studentId, { item: "xixi" }, NOW);
    addDiaryEntry(db, prof, s.studentId, { item: "xixi" }, NOW);
    const sleep = addDiaryEntry(db, prof, s.studentId, { item: "sono", sleep: { from: "12:10", to: "13:40" } }, NOW);
    expect(sleep.sleep?.minutes).toBe(90);
    expect(() => addDiaryEntry(db, prof, s.studentId, { item: "sono", sleep: { from: "13:40", to: "12:10" } }, NOW)).toThrow(DIARY_MSG.sleepOrder);
    expect(() => addDiaryEntry(db, prof, s.studentId, { item: "sono" }, NOW)).toThrow(DIARY_MSG.sleepTimes);
    expect(() => addDiaryEntry(db, prof, s.studentId, { item: "refeicao", meal: { which: "almoco" } }, NOW)).toThrow(DIARY_MSG.meal);
    addDiaryEntry(db, prof, s.studentId, { item: "refeicao", meal: { which: "almoco", amount: "pouco" } }, NOW);
    const day = diaryBoard(db, prof, TODAY).find((r) => r.studentId === s.studentId)!.day;
    expect(day.counts.xixi).toBe(2);
    expect(day.sleepMinutes).toBe(90);
    expect(day.meals).toEqual([{ time: "10:30", which: "Almoço", amount: "Comeu pouco" }]);
    expect(day.timeline.map((t) => t.time)).toEqual([...day.timeline.map((t) => t.time)].sort());
  });

  it("item desligado para a criança não pode ser lançado", () => {
    const db = buildSeed();
    const s = db.diarySettings.find((x) => x.enabled && !x.items.includes("banho"))!;
    expect(() => addDiaryEntry(db, COORD, s.studentId, { item: "banho" }, NOW)).toThrow(DIARY_MSG.itemOff);
  });

  it("passou mal exige observação e cria um alerta de saúde para a coordenação", () => {
    const db = buildSeed();
    const s = kid(db);
    const prof = profOf(db, klassOf(db, s.studentId));
    const alertsBefore = db.alerts.length;
    expect(() => addDiaryEntry(db, prof, s.studentId, { item: "passou_mal" }, NOW)).toThrow(DIARY_MSG.sickNote);
    expect(() => addDiaryEntry(db, prof, s.studentId, { item: "passou_mal", note: "   " }, NOW)).toThrow(DIARY_MSG.sickNote);
    expect(db.alerts).toHaveLength(alertsBefore);
    const entry = addDiaryEntry(db, prof, s.studentId, { item: "passou_mal", note: "Reclamou de dor de cabeça depois do parque." }, NOW);
    const alert = db.alerts.find((a) => a.diaryEntryId === entry.id)!;
    expect(alert).toMatchObject({ rule: "passou_mal", status: "aberto", onlyFor: "coordenacao", studentId: s.studentId });
    expect(alert.suggestedAction).toContain("192");
    expect(visibleAlerts(as(db, "coordenacao")).some((a) => a.id === alert.id)).toBe(true);
    expect(visibleAlerts(as(db, "direcao")).some((a) => a.id === alert.id)).toBe(true);
    expect(visibleAlerts(as(db, "psicologa")).some((a) => a.id === alert.id)).toBe(false);
  });

  it("desfazer só no mesmo dia; o alerta do 'passou mal' sai junto", () => {
    const db = buildSeed();
    const s = kid(db);
    const prof = profOf(db, klassOf(db, s.studentId));
    const entry = addDiaryEntry(db, prof, s.studentId, { item: "passou_mal", note: "Vomitou depois do lanche." }, NOW);
    undoDiaryEntry(db, prof, entry.id, NOW);
    expect(db.diaryEntries.some((e) => e.id === entry.id)).toBe(false);
    expect(db.alerts.some((a) => a.diaryEntryId === entry.id)).toBe(false);
    const old = db.diaryEntries.find((e) => e.studentId === s.studentId && e.date < TODAY)!;
    expect(() => undoDiaryEntry(db, prof, old.id, NOW)).toThrow(DIARY_MSG.undoSameDay);
  });

  it("a família vê o diário só quando ele está ligado", () => {
    const db = buildSeed();
    const guardian = guardianOf(db);
    const child = familyChildren(db, guardian).find((c) => !c.blocked)!;
    // desligado (padrão): a família não recebe nada, mesmo que existam lançamentos antigos
    db.diarySettings = db.diarySettings.filter((x) => x.studentId !== child.studentId);
    db.diaryEntries = db.diaryEntries.filter((e) => e.studentId !== child.studentId);
    db.diaryEntries.push({ id: "dia-teste-1", studentId: child.studentId, klassId: "k", date: "2026-10-09", time: "09:00", item: "xixi", authorId: "prof-2", authorName: "Professora Teste" });
    expect(familyPanel(db, guardian, child.studentId, NOW).diary).toBeNull();
    expect(familyDiaryDays(db, child.studentId, TODAY)).toBeNull();
    // ligado: aparece o dia, sem o nome de quem lançou
    setDiarySetting(db, COORD, child.studentId, { enabled: true, items: ["xixi", "sono"] }, NOW);
    const diary = familyPanel(db, guardian, child.studentId, NOW).diary!;
    // hoje vem primeiro, mesmo sem lançamento; depois os dias anteriores
    expect(diary[0]).toMatchObject({ date: TODAY, isToday: true, timeline: [] });
    expect(diary[1]).toMatchObject({ date: "2026-10-09" });
    expect(diary[1]!.counts.xixi).toBe(1);
    expect(JSON.stringify(diary)).not.toContain("Professora Teste");
    // desligou de novo: some
    setDiarySetting(db, COORD, child.studentId, { enabled: false, items: ["xixi"] }, NOW);
    expect(familyPanel(db, guardian, child.studentId, NOW).diary).toBeNull();
  });
});

describe("Dicas para a família — Como ajudar em casa", () => {
  it("a biblioteca tem as dicas pedidas, todas com fonte e link", () => {
    expect(FAMILY_TIPS).toHaveLength(15);
    FAMILY_TIPS.forEach((t) => {
      expect(t.source.length).toBeGreaterThan(5);
      expect(t.url).toMatch(/^https:\/\//);
      expect(t.how.length).toBeGreaterThan(20);
    });
    expect(new Set(FAMILY_TIPS.map((t) => t.id)).size).toBe(15);
  });

  it("marca atenção quando o texto fala de choro, briga, medo…; não marca em texto neutro", () => {
    ["Chorou na chegada.", "Ficou triste na roda.", "Teve uma briga no parque.", "Levou uma mordida.", "Recusou o almoço.", "Ficou isolado no recreio.", "Estava agitada.", "Machucou o joelho.", "Disse que tem medo do escuro.", "Mostrou dificuldade na leitura."].forEach((t) =>
      expect(needsFamilyAttention(t)).toBe(true),
    );
    ["Montou um castelo com blocos e contou até dez.", "Agradeceu com um obrigado ao colega."].forEach((t) => expect(needsFamilyAttention(t)).toBe(false));
  });

  it("sugere até 3 dicas da área da trilha e da idade", () => {
    const emo5 = suggestTips("emocional", 5);
    expect(emo5.length).toBeGreaterThan(0);
    expect(emo5.length).toBeLessThanOrEqual(MAX_TIPS_PER_RELEASE);
    emo5.forEach((t) => expect(t.area).toBe("emocional"));
    expect(emo5.some((t) => t.id === "dica-birra")).toBe(true);
    expect(suggestTips("emocional", 8).some((t) => t.id === "dica-birra")).toBe(false);
    suggestTips("comportamental", 7).forEach((t) => expect(t.area).toBe("comportamento"));
    suggestTips("casa", 7).forEach((t) => expect(t.area).toBe("rotina"));
    expect(tipLibrary(4).flatMap((g) => g.tips).every((t) => (t.ageMin ?? 0) <= 4 && (t.ageMax ?? 99) >= 4)).toBe(true);
  });

  it("a novidade liberada chega ao portal com as dicas escolhidas; sem a caixa marcada, sem dicas", () => {
    const db = buildSeed();
    const guardian = guardianOf(db);
    const child = familyChildren(db, guardian).find((c) => !c.blocked)!;
    const record = db.records.find((r) => r.studentId === child.studentId && !r.familyRelease && releaseBlockReason(db, COORD, r) === null)!;
    releaseRecord(db, COORD, record.id, "Hoje a turma brincou de roda e foi um momento gostoso.", NOW, { attention: true, tipIds: ["dica-vinculo", "dica-sono"] });
    const news = familyPanel(db, guardian, child.studentId, NOW).news.find((n) => n.id === record.id)!;
    expect(news.tips.map((t) => t.id)).toEqual(["dica-vinculo", "dica-sono"]);
    news.tips.forEach((t) => expect(t.url).toMatch(/^https:/));
    releaseRecord(db, COORD, record.id, "Hoje a turma brincou de roda e foi um momento gostoso.", NOW, { attention: false, tipIds: ["dica-vinculo"] });
    expect(familyPanel(db, guardian, child.studentId, NOW).news.find((n) => n.id === record.id)!.tips).toEqual([]);
    expect(() => releaseRecord(db, COORD, record.id, "Hoje a turma brincou de roda e foi um momento gostoso.", NOW, { attention: true, tipIds: ["dica-vinculo", "dica-sono", "dica-telas", "dica-birra"] })).toThrow(TIP_MSG.max);
  });

  it("a página do portal traz a biblioteca por área, filtrada pela idade do filho", () => {
    const db = buildSeed();
    const guardian = guardianOf(db);
    const child = familyChildren(db, guardian).find((c) => !c.blocked)!;
    const { tips } = familyPanel(db, guardian, child.studentId, NOW);
    expect(tips.areas.length).toBeGreaterThanOrEqual(4);
    tips.areas.flatMap((g) => g.tips).forEach((t) => {
      expect(tips.age).toBeGreaterThanOrEqual(t.ageMin ?? 0);
      expect(tips.age).toBeLessThanOrEqual(t.ageMax ?? 99);
    });
  });
});

describe("Psicóloga — avaliações e sugestão de acompanhamento", () => {
  const quietStudent = (db: DB) => {
    const s = db.students.find((x) => !db.psyEvaluations.some((e) => e.studentId === x.id) && !db.psyFollowUps.some((f) => f.studentId === x.id))!;
    // sem nenhum sinal: nem chegada triste, nem registros, nem recados
    db.attendance.forEach((m) => { if (m.studentId === s.id && m.mood === "triste") m.mood = "neutro"; });
    db.records = db.records.filter((r) => r.studentId !== s.id);
    db.dailyNotes = db.dailyNotes.filter((n) => n.studentId !== s.id);
    return s;
  };
  const input = (indication: PsyEvaluation["indication"]) => ({ date: "2026-10-09", instrument: "Observação em sala", area: "emocional" as const, summary: "Participou das atividades e pediu ajuda quando precisou.", indication });

  it("dados de exemplo: 4 avaliações e 2 sugestões novas", () => {
    const db = buildSeed();
    expect(db.psyEvaluations).toHaveLength(4);
    expect(db.psyFollowUps.filter((f) => f.status === "nova")).toHaveLength(2);
    db.psyFollowUps.forEach((f) => expect(f.reasons.length).toBeGreaterThan(0));
  });

  it("'Observar' sem outro sinal não cria sugestão", () => {
    const db = buildSeed();
    const s = quietStudent(db);
    expect(extraSignals(db, s.id, TODAY)).toEqual([]);
    const before = db.psyFollowUps.length;
    const out = addEvaluation(db, PSI(db), s.id, input("observar"), NOW);
    expect(out.followUp).toBeNull();
    expect(db.psyFollowUps).toHaveLength(before);
    expect(followUpReasons(db, out.evaluation, TODAY)).toBeNull();
  });

  it("'Observar' com mais um sinal cria; 'Acompanhar' sempre cria; 'Dentro do esperado' nunca", () => {
    const db = buildSeed();
    const s = quietStudent(db);
    const klass = db.classes.find((k) => k.id === s.klassId)!;
    expect(addEvaluation(db, PSI(db), s.id, input("esperado"), NOW).followUp).toBeNull();
    ["2026-10-05", "2026-10-07"].forEach((date, i) =>
      db.records.push({ id: `reg-t-${i}`, studentId: s.id, klassId: klass.id, teacherId: klass.teacherId, date, text: "Ficou quieto na roda.", track: "social", isSupportData: false, status: "confirmado" }),
    );
    const out = addEvaluation(db, PSI(db), s.id, input("observar"), NOW);
    expect(out.followUp?.status).toBe("nova");
    expect(out.followUp?.reasons.join(" ")).toContain("2 registros");
    const other = quietStudent(db);
    const follow = addEvaluation(db, PSI(db), other.id, input("acompanhar"), NOW).followUp;
    expect(follow?.reasons[0]).toContain("Acompanhar");
  });

  it("chegou triste 3 vezes em 14 dias ou 2 recados da família também contam como sinal", () => {
    const db = buildSeed();
    const s = quietStudent(db);
    const marks = db.attendance.filter((m) => m.studentId === s.id && m.date > "2026-09-27" && m.present).slice(0, 3);
    marks.forEach((m) => { m.mood = "triste"; });
    expect(extraSignals(db, s.id, TODAY).join(" ")).toContain("Chegou triste 3 vezes");
    marks[0]!.mood = "feliz";
    expect(extraSignals(db, s.id, TODAY)).toEqual([]);
  });

  it("uma sugestão aberta por aluno", () => {
    const db = buildSeed();
    const s = quietStudent(db);
    expect(addEvaluation(db, PSI(db), s.id, input("acompanhar"), NOW).followUp).not.toBeNull();
    expect(addEvaluation(db, PSI(db), s.id, input("acompanhar"), NOW).followUp).toBeNull();
    expect(db.psyFollowUps.filter((f) => f.studentId === s.id && f.status === "nova")).toHaveLength(1);
  });

  it("só a psicóloga registra; aceitar exige plano e descartar exige motivo", () => {
    const db = buildSeed();
    const s = quietStudent(db);
    expect(() => addEvaluation(db, COORD, s.id, input("acompanhar"), NOW)).toThrow(PSY_MSG.onlyPsychologist);
    const [first, second] = followUpBoard(db, COORD).open;
    expect(() => acceptFollowUp(db, COORD, first!.id, { plan: "  " }, NOW)).toThrow(PSY_MSG.plan);
    const accepted = acceptFollowUp(db, PSI(db), first!.id, { plan: "Três observações na roda e conversa com a professora.", familyTalkDate: "2026-10-15" }, NOW);
    expect(accepted).toMatchObject({ status: "aceita", decision: { familyTalkDate: "2026-10-15" } });
    expect(() => acceptFollowUp(db, COORD, first!.id, { plan: "Outro plano de acompanhamento." }, NOW)).toThrow(PSY_MSG.decided);
    expect(() => discardFollowUp(db, COORD, second!.id, "", NOW)).toThrow(PSY_MSG.reason);
    expect(discardFollowUp(db, DIRECAO, second!.id, "A família já está sendo acompanhada.", NOW).status).toBe("descartada");
    const board = followUpBoard(db, COORD);
    expect(board.open).toHaveLength(0);
    expect(board.decided.map((f) => f.studentName)).toEqual(sorted(board.decided.map((f) => f.studentName)));
  });

  it("a professora não vê as avaliações psicológicas nem a tela de acompanhamento", () => {
    const db = buildSeed();
    const ev = db.psyEvaluations[0]!;
    const prof: Actor = { role: "professora", userId: db.classes.find((k) => k.id === db.students.find((s) => s.id === ev.studentId)!.klassId)!.teacherId };
    expect(() => studentPsyView(db, prof, ev.studentId)).toThrow(PSY_MSG.notAllowed);
    expect(() => followUpBoard(db, prof)).toThrow(PSY_MSG.notAllowed);
    expect(canOpenPath("professora", "/acompanhamento", { roles: ["professora"] })).toBe(false);
    expect(canSeePsyFollowUp(as(db, "professora"))).toBe(false);
    expect(getStudentPsy(ev.studentId, as(db, "professora"))).toBeNull();
    expect(cellState("professora", "acompanhamento", "ver")).toMatchObject({ byDefault: false, lock: PERMISSION_MSG.lockPsy });
    for (const role of ["psicologa", "coordenacao", "direcao"] as Role[]) {
      expect(canOpenPath(role, "/acompanhamento", { roles: [role] })).toBe(true);
      expect(studentPsyView(db, { role }, ev.studentId).evaluations.length).toBeGreaterThan(0);
    }
  });

  it("nada das avaliações ou das sugestões chega ao portal da família", () => {
    const db = buildSeed();
    const guardian = guardianOf(db);
    const child = familyChildren(db, guardian).find((c) => !c.blocked)!;
    const out = addEvaluation(db, PSI(db), child.studentId, { ...input("acompanhar"), summary: "Texto reservado da avaliação resumida." }, NOW);
    const json = JSON.stringify(familyPanel(db, guardian, child.studentId, NOW));
    expect(json).not.toContain("Texto reservado da avaliação resumida.");
    expect(json).not.toContain(out.evaluation.instrument);
    (out.followUp?.reasons ?? []).forEach((r) => expect(json).not.toContain(r));
    expect(PSY_NOTICE).toBe("Sugestão do Kuida. A psicóloga e a coordenação decidem.");
  });
});
