import { describe, expect, it } from "vitest";
import { studentAcademicView } from "@/data/academico";
import { FAMILY_SITUATION_LABEL, monthsBetween, situationTally, studentEvolution, trackSituation } from "@/data/evolucao";
import { registerCourtRestriction } from "@/data/familia";
import { goalFollowUps, inclusionOf } from "@/data/inclusao";
import type { Actor } from "@/data/meetings";
import { PORTAL_MSG as MSG, familyComparison, familyPanel, setFamilyAccessSuspended, type FamilyActor } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { studentSituation } from "@/data/store";
import { MONTHS, TRACKS, type DB, type Person } from "@/data/types";

// "Hoje" da demonstração: 10/10/2026.
const NOW = new Date(2026, 9, 10, 8, 30);
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
/** conta cujo primeiro filho tem plano de inclusão com versão liberada para a família */
const WITH_PLAN = "familia2@demo.kuida";
const EMAILS = ["familia@demo.kuida", "familia2@demo.kuida", "todos@demo.kuida"];

const byEmail = (db: DB, email: string): Person => db.people.find((p) => p.email === email)!;
const family = (db: DB, email = EMAILS[0]!): FamilyActor => ({ personId: byEmail(db, email).id });
const childOf = (db: DB, email = EMAILS[0]!) => byEmail(db, email).children[0]!.studentId;
const compare = (db: DB, choice: { period?: string; compare?: string } = {}, email = EMAILS[0]!) =>
  familyComparison(db, family(db, email), childOf(db, email), NOW, choice);
const approved = (db: DB, id: string, month: string) => db.summaries.some((s) => s.studentId === id && s.month === month && s.status === "aprovado");
/** Aprova (ou cria aprovado) o resumo do mês, como a coordenação faria. */
function approve(db: DB, id: string, month: string) {
  const s = db.summaries.find((x) => x.studentId === id && x.month === month);
  if (s) s.status = "aprovado";
  else db.summaries.push({ id: `sum-teste-${month}`, studentId: id, month, text: "Resumo do mês.", status: "aprovado", createdAt: `${month}-28` });
}

describe("Evolução no portal bate com a ficha do aluno", () => {
  it("cada trilha de cada mês aprovado tem a mesma situação que a professora vê", () => {
    const db = buildSeed();
    EMAILS.forEach((email) => {
      byEmail(db, email).children.forEach(({ studentId }) => {
        const state = { db, role: "coordenacao" as const, currentTeacherId: "coord-1" };
        let checked = 0;
        MONTHS.forEach((month) => {
          const c = familyComparison(db, family(db, email), studentId, NOW, { period: `m-${month}` });
          // mês sem chamada não entra no seletor: o portal volta ao mês atual
          if (c.period.id !== `m-${month}`) return;
          const teacher = studentEvolution(db, studentId, [month])[0]!;
          if (!approved(db, studentId, month)) {
            expect(c.evolution.tracks.every((t) => t.current.length === 0)).toBe(true);
            return;
          }
          TRACKS.forEach((t) => {
            const mine = c.evolution.tracks.find((x) => x.track === t.id)?.current[0];
            const theirs = teacher.tracks.find((x) => x.track === t.id);
            // mesma situação da lista de alunos e da linha do tempo da ficha
            expect(mine?.situation ?? null).toBe(studentSituation(state, studentId, t.id, month));
            expect(mine?.situation ?? null).toBe(theirs?.situation ?? null);
            if (mine && theirs && mine.items.length) {
              expect(mine.items).toEqual(theirs.items.map((i) => ({ discipline: i.discipline, situation: i.situation })));
            }
            if (mine) checked++;
          });
          // o resumo "X avançaram, Y seguiram bem" é a mesma conta sobre os dados da professora
          expect(c.evolution.tally.current).toEqual(situationTally([teacher]));
        });
        expect(checked).toBeGreaterThan(0);
      });
    });
  });

  it("sem escolha, mostra o mês atual comparado com o mês anterior", () => {
    const db = buildSeed();
    const id = childOf(db);
    approve(db, id, "2026-10");
    const c = compare(db);
    expect(c.period.id).toBe("m-2026-10");
    expect(c.previous?.id).toBe("m-2026-09");
    c.evolution.tracks.forEach((t) => {
      expect(t.current.map((m) => m.month)).toEqual(trackSituation(db, id, t.track, "2026-10") ? ["2026-10"] : []);
      expect(t.previous[0]?.situation ?? null).toBe(approved(db, id, "2026-09") ? trackSituation(db, id, t.track, "2026-09") : null);
    });
    expect(c.evolution.tally.previous).toEqual(situationTally(studentEvolution(db, id, approved(db, id, "2026-09") ? ["2026-09"] : [])));
  });

  it("a tendência compara o último mês de cada período", () => {
    const db = buildSeed();
    const id = childOf(db);
    approve(db, id, "2026-10");
    approve(db, id, "2026-09");
    db.monthTracks = db.monthTracks.filter((m) => m.studentId !== id);
    const mark = (track: "emocional" | "social", month: string, situation: "avancou" | "estavel" | "atencao") =>
      db.monthTracks.push({ id: `mt-teste-${track}-${month}`, studentId: id, month, track, summary: "Resumo interno.", situation });
    mark("emocional", "2026-09", "atencao");
    mark("emocional", "2026-10", "avancou");
    mark("social", "2026-09", "estavel");
    mark("social", "2026-10", "atencao");
    const c = compare(db);
    expect(c.evolution.tracks.find((t) => t.track === "emocional")).toMatchObject({ trend: "melhor", trendText: "Melhor do que em setembro" });
    expect(c.evolution.tracks.find((t) => t.track === "social")).toMatchObject({ trend: "apoio", trendText: "Pede mais apoio do que em setembro" });
  });

  it("em 'Últimos 3 meses' traz um indicador por mês aprovado, na ordem", () => {
    const db = buildSeed();
    const id = childOf(db);
    ["2026-08", "2026-09", "2026-10"].forEach((m) => approve(db, id, m));
    const c = compare(db, { period: "ultimos-3-meses" });
    const teacher = studentEvolution(db, id, ["2026-08", "2026-09", "2026-10"]);
    c.evolution.tracks.forEach((t) => {
      expect(t.current.map((m) => [m.month, m.situation])).toEqual(
        teacher.flatMap((m) => m.tracks.filter((x) => x.track === t.track).map((x) => [m.month, x.situation])),
      );
    });
    expect(c.evolution.tally.current).toEqual(situationTally(teacher));
    expect(monthsBetween("2026-11-20", "2027-01-05")).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("notas e faltas do portal são as mesmas da coordenação", () => {
    const db = buildSeed();
    let fundamental = 0;
    EMAILS.forEach((email) => {
      byEmail(db, email).children.forEach(({ studentId }) => {
        const mine = familyPanel(db, family(db, email), studentId, NOW).academic;
        const theirs = studentAcademicView(db, COORD, studentId, "2026-10-10");
        expect(mine.kind).toBe(theirs.kind);
        if (mine.kind === "fundamental" && theirs.kind === "fundamental") {
          fundamental++;
          expect(mine.subjects).toEqual(theirs.subjects);
          expect(mine.attendance).toEqual(theirs.attendance);
        }
      });
    });
    expect(fundamental).toBeGreaterThan(0);
  });

  it("o acompanhamento das metas liberadas bate com a linha do tempo do plano de inclusão", () => {
    const db = buildSeed();
    const id = childOf(db, WITH_PLAN);
    const view = inclusionOf(db, COORD, id, NOW)!.plan!;
    const plan = view.plan;
    const released = plan.versions.find((v) => v.version === plan.familyRelease!.version)!;
    const ids = released.goals.map((g) => g.id);
    const counts = (from: string, to: string) => goalFollowUps(db, id, ids, from, to).map((f) => f.count);

    const c = compare(db, {}, WITH_PLAN);
    expect(c.evolution.goals.map((g) => g.objective)).toEqual(released.goals.map((g) => g.objective));
    expect(c.evolution.goals.map((g) => g.current.count)).toEqual(counts("2026-10-01", "2026-10-31"));
    expect(c.evolution.goals.map((g) => g.previous?.count)).toEqual(counts("2026-09-01", "2026-09-30"));

    // mesma contagem dos itens que a professora vê na linha do tempo do plano
    const wide = compare(db, { period: "ultimos-3-meses" }, WITH_PLAN);
    const timeline = view.timeline.filter((i) => (i.kind === "registro" || i.kind === "audio") && i.goal && i.date >= wide.period.from && i.date <= wide.period.to);
    expect(wide.evolution.goals.reduce((n, g) => n + g.current.count, 0)).toBe(timeline.length);
    expect(timeline.length).toBeGreaterThan(0);
  });
});

describe("Evolução no portal: o que nunca sai", () => {
  it("mês com resumo aguardando ou rejeitado não mostra indicador e avisa que está em preparação", () => {
    const db = buildSeed();
    const id = childOf(db);
    approve(db, id, "2026-10");
    expect(compare(db).evolution.empty).toBe(false);
    db.summaries.filter((s) => s.studentId === id && s.month === "2026-10").forEach((s) => (s.status = "aguardando"));
    const c = compare(db);
    expect(c.evolution.tracks.every((t) => t.current.length === 0)).toBe(true);
    expect(c.evolution.tally.current).toEqual({ avancou: 0, estavel: 0, atencao: 0 });
    expect(c.evolution.pendingMonths).toEqual(["Outubro"]);
    db.summaries.filter((s) => s.studentId === id && s.month === "2026-10").forEach((s) => (s.status = "rejeitado"));
    expect(compare(db).evolution.tracks.every((t) => t.current.length === 0)).toBe(true);
  });

  it("nunca traz o texto interno da professora, estratégias, estudo de caso nem registros de apoio", () => {
    const db = buildSeed();
    const id = childOf(db, WITH_PLAN);
    MONTHS.forEach((m) => approve(db, id, m));
    db.monthTracks.filter((m) => m.studentId === id).forEach((m) => (m.summary = "TEXTO-INTERNO-DA-TRILHA"));
    db.records.filter((r) => r.studentId === id && r.inclusionGoalId).forEach((r) => (r.text = "REGISTRO-DE-APOIO-INTERNO"));
    const plan = db.inclusionPlans.find((p) => p.studentId === id)!;
    plan.caseStudy.steps.demandas = "ESTUDO-DE-CASO-INTERNO";
    plan.versions.forEach((v) => v.goals.forEach((g) => (g.strategies = "ESTRATEGIA-INTERNA")));
    db.assessments.forEach((a) => Object.assign(a, { report: "CADERNO-DA-PSICOLOGA" }));
    const all = [compare(db, {}, WITH_PLAN), compare(db, { period: "ultimos-3-meses" }, WITH_PLAN)];
    expect(all[0]!.evolution.empty).toBe(false);
    const out = JSON.stringify(all);
    ["TEXTO-INTERNO-DA-TRILHA", "REGISTRO-DE-APOIO-INTERNO", "ESTUDO-DE-CASO-INTERNO", "ESTRATEGIA-INTERNA", "CADERNO-DA-PSICOLOGA"].forEach((secret) => expect(out).not.toContain(secret));
  });

  it("metas só aparecem quando a coordenação liberou a versão para a família", () => {
    const db = buildSeed();
    const id = childOf(db, WITH_PLAN);
    expect(compare(db, {}, WITH_PLAN).evolution.goals.length).toBeGreaterThan(0);
    delete db.inclusionPlans.find((p) => p.studentId === id)!.familyRelease;
    expect(compare(db, {}, WITH_PLAN).evolution.goals).toEqual([]);
  });

  it("criança de outra família, acesso suspenso e restrição judicial bloqueiam a evolução", () => {
    const db = buildSeed();
    const me = byEmail(db, EMAILS[0]!);
    const id = childOf(db);
    const other = db.students.find((s) => !me.children.some((c) => c.studentId === s.id))!;
    expect(() => familyComparison(db, family(db), other.id, NOW)).toThrow(MSG.notYourChild);

    const suspended = buildSeed();
    setFamilyAccessSuspended(suspended, COORD, byEmail(suspended, EMAILS[0]!).id, childOf(suspended), true, NOW);
    expect(() => compare(suspended)).toThrow(MSG.notYourChild);

    registerCourtRestriction(db, DIR, id, { person: me.name, description: "Não pode retirar a criança.", documentRef: "Processo 0001" }, NOW);
    expect(() => compare(db)).toThrow(MSG.court);
  });

  it("usa palavras simples para a família", () => {
    expect(FAMILY_SITUATION_LABEL).toEqual({ avancou: "Avançou", estavel: "Seguiu bem", atencao: "Pede mais apoio" });
  });
});
