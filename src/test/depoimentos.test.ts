import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import {
  CONCERN_ALERT_RULE,
  MASK,
  TESTIMONIAL_MSG as MSG,
  addTestimonialNote,
  answerMarketingConsent,
  archiveTestimonial,
  canSeeTestimonialsArea,
  detectGuardianFlags,
  isConcernOverdue,
  logTestimonialsOpened,
  markTestimonialRead,
  registerInPersonTestimonial,
  replyToTestimonial,
  requestMarketingConsent,
  setTestimonialKind,
  suggestKind,
  syncConcernAlerts,
  takeToCasaTrack,
  testimonialsOf,
  visibleTestimonials,
} from "@/data/depoimentos";
import type { Actor } from "@/data/meetings";
import type { DB } from "@/data/types";

// "Hoje" da demonstração: sábado, 10/10/2026.
const NOW = new Date(2026, 9, 10, 9, 0);

const PROF: Actor = { role: "professora", userId: "prof-2" }; // Infantil 4
const AUX: Actor = { role: "professora", userId: "prof-8" }; // auxiliar do Infantil 4
const OUTRA_PROF: Actor = { role: "professora", userId: "prof-3" }; // Infantil 5
const COORD: Actor = { role: "coordenacao", userId: "coord-1" };
const DIR: Actor = { role: "direcao", userId: "dir-1" };
const PSI: Actor = { role: "psicologa", userId: "psi-1" };

const seed = () => buildSeed();
const get = (db: DB, id: string) => db.testimonials.find((t) => t.id === id)!;
const klassOf = (db: DB, studentId: string) => db.students.find((s) => s.id === studentId)!.klassId;
/** Aluno do depoimento — os nomes e ids do seed mudam a cada geração, os depoimentos não. */
const studentOf = (db: DB, id: string) => get(db, id).studentId;

/** Ids fixos do seed. */
const CONCERN = "dep-1"; // preocupação sem resposta desde 07/10 (Infantil 4)
const OTHER_CHILD = "dep-4"; // cita outra criança pelo nome (Infantil 4)
const PRAISE = "dep-9"; // elogio (Infantil 3)
const VIOLENCE = "dep-14"; // suspeita de negligência (1º ano)
const ABOUT_CHILD = "dep-2"; // sobre a criança (Infantil 4)

describe("dados fictícios", () => {
  it("tem cerca de 15 depoimentos em 6 alunos, dos 4 tipos", () => {
    const db = seed();
    expect(db.testimonials.length).toBeGreaterThanOrEqual(14);
    expect(db.testimonials.length).toBeLessThanOrEqual(17);
    expect(new Set(db.testimonials.map((t) => t.studentId)).size).toBe(6);
    expect(new Set(db.testimonials.map((t) => t.kind))).toEqual(
      new Set(["sobre_a_crianca", "elogio", "sugestao", "preocupacao"]),
    );
  });

  it("tem 1 preocupação sem resposta há 3 dias e 1 depoimento que cita outra criança", () => {
    const db = seed();
    const concern = get(db, CONCERN);
    expect(concern.kind).toBe("preocupacao");
    expect(concern.reply).toBeUndefined();
    expect(concern.receivedAt.slice(0, 10)).toBe("2026-10-07");
    expect(db.testimonials.filter((t) => t.guardianFlags.some((f) => f.type === "outra_crianca"))).toHaveLength(1);
    expect(get(db, OTHER_CHILD).guardianFlags[0]!.type).toBe("outra_crianca");
  });

  it("sugere o tipo por palavras-chave e o Guardião marca o que precisa de cuidado", () => {
    const db = seed();
    expect(suggestKind("Queria agradecer à professora pela paciência na adaptação")).toBe("elogio");
    expect(suggestKind("Ele anda com medo de ir ao banheiro da escola")).toBe("preocupacao");
    expect(suggestKind("Seria possível avisar antes os dias de passeio?")).toBe("sugestao");
    expect(suggestKind("Ela chegou em casa contando a história do sapo")).toBe("sobre_a_crianca");
    const types = (text: string) => detectGuardianFlags(db, studentOf(db, CONCERN), text).map((f) => f.type);
    expect(types("O médico pediu repouso.")).toEqual(["saude"]);
    expect(types("Apareceu com uma marca roxa no braço.")).toEqual(["violencia"]);
    expect(types("Tem família que nunca participa.")).toEqual(["juizo_outra_familia"]);
    expect(types("Ela dormiu cedo.")).toEqual([]);
  });
});

describe("1. quem vê", () => {
  it("direção vê todos; coordenação vê todos menos o que foi encaminhado à direção", () => {
    const db = seed();
    expect(visibleTestimonials(db, DIR)).toHaveLength(db.testimonials.length);
    expect(visibleTestimonials(db, COORD)).toHaveLength(db.testimonials.length - 1);
  });

  it("professora vê só os depoimentos dos alunos das turmas dela", () => {
    const db = seed();
    const mine = visibleTestimonials(db, PROF);
    expect(mine.length).toBeGreaterThan(0);
    mine.forEach((t) => expect(klassOf(db, t.studentId)).toBe("turma-2"));
    // a auxiliar da turma também vê; a professora de outra turma não vê nenhum deles
    expect(visibleTestimonials(db, AUX).map((t) => t.id)).toEqual(mine.map((t) => t.id));
    const others = visibleTestimonials(db, OUTRA_PROF);
    others.forEach((t) => expect(klassOf(db, t.studentId)).toBe("turma-3"));
    expect(testimonialsOf(db, OUTRA_PROF, studentOf(db, CONCERN))).toEqual([]);
    expect(() => markTestimonialRead(db, OUTRA_PROF, CONCERN, NOW)).toThrow(MSG.noAccess);
  });

  it("psicóloga não vê nada", () => {
    const db = seed();
    expect(canSeeTestimonialsArea(PSI)).toBe(false);
    expect(visibleTestimonials(db, PSI)).toEqual([]);
    expect(() => markTestimonialRead(db, PSI, CONCERN, NOW)).toThrow(MSG.noAccess);
    expect(() => logTestimonialsOpened(db, PSI, studentOf(db, CONCERN), NOW)).toThrow(MSG.noAccess);
  });
});

describe("2. nome de outra criança", () => {
  it("aparece como [outra criança] para a professora; coordenação e direção veem o original", () => {
    const db = seed();
    const original = get(db, OTHER_CHILD);
    const name = original.guardianFlags.find((f) => f.type === "outra_crianca")!.excerpt;
    expect(original.text).toContain(name);

    const forTeacher = testimonialsOf(db, PROF, original.studentId).find((t) => t.id === OTHER_CHILD)!;
    expect(forTeacher.text).not.toContain(name);
    expect(forTeacher.text).toContain(MASK);
    expect(forTeacher.masked).toBe(true);
    expect(JSON.stringify(forTeacher.guardianFlags)).not.toContain(name);

    [COORD, DIR].forEach((a) => {
      const view = testimonialsOf(db, a, original.studentId).find((t) => t.id === OTHER_CHILD)!;
      expect(view.text).toBe(original.text);
      expect(view.masked).toBe(false);
    });
    // a visão mascarada não altera o que está guardado
    expect(get(db, OTHER_CHILD).text).toContain(name);
  });

  it("o depoimento nunca aparece na ficha da outra criança", () => {
    const db = seed();
    const original = get(db, OTHER_CHILD);
    const name = original.guardianFlags.find((f) => f.type === "outra_crianca")!.excerpt;
    const cited = db.students.filter((s) => s.id !== original.studentId && s.name.split(" ")[0] === name);
    expect(cited.length).toBeGreaterThan(0);
    cited.forEach((s) => {
      expect(testimonialsOf(db, DIR, s.id).some((t) => t.id === OTHER_CHILD)).toBe(false);
    });
  });
});

describe("3. suspeita de violência ou negligência", () => {
  it("só a direção vê, com o aviso de encaminhamento", () => {
    const db = seed();
    const t = get(db, VIOLENCE);
    const teacherOfClass: Actor = { role: "professora", userId: "prof-4" };
    expect(testimonialsOf(db, DIR, t.studentId).find((x) => x.id === VIOLENCE)!.directionOnly).toBe(true);
    expect(testimonialsOf(db, COORD, t.studentId).some((x) => x.id === VIOLENCE)).toBe(false);
    expect(testimonialsOf(db, teacherOfClass, t.studentId).some((x) => x.id === VIOLENCE)).toBe(false);
    expect(() => replyToTestimonial(db, COORD, VIOLENCE, "Vamos conversar.", NOW)).toThrow(MSG.noAccess);
    expect(() => addTestimonialNote(db, teacherOfClass, VIOLENCE, "Vi a marca hoje.", NOW)).toThrow(MSG.noAccess);
  });

  it("um depoimento novo com suspeita sai da lista da professora que anotou", () => {
    const db = seed();
    const t = registerInPersonTestimonial(
      db,
      PROF,
      { studentId: studentOf(db, CONCERN), authorName: "Tia Rosa", relation: "responsável", text: "Contou que ela apanha quando chora." },
      NOW,
    );
    expect(t.guardianFlags.map((f) => f.type)).toContain("violencia");
    expect(testimonialsOf(db, PROF, t.studentId).some((x) => x.id === t.id)).toBe(false);
    expect(testimonialsOf(db, DIR, t.studentId).some((x) => x.id === t.id)).toBe(true);
    // e não abre alerta visível para outros perfis
    syncConcernAlerts(db, new Date(2026, 9, 20, 9, 0));
    expect(db.alerts.some((a) => a.testimonialId === t.id)).toBe(false);
  });
});

describe("4. preocupação precisa de resposta", () => {
  it("sem resposta há mais de 2 dias úteis gera alerta com o motivo", () => {
    const db = seed();
    const alerts = db.alerts.filter((a) => a.rule === CONCERN_ALERT_RULE);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.testimonialId).toBe(CONCERN);
    expect(alerts[0]!.status).toBe("aberto");
    expect(alerts[0]!.reason).toContain("ainda não recebeu resposta");
    // o texto da família não vai para o alerta
    expect(alerts[0]!.reason).not.toContain("banheiro");
  });

  it("conta dias úteis: o fim de semana não entra no prazo", () => {
    const db = seed();
    const t = get(db, CONCERN); // quarta, 07/10 às 08:10
    expect(isConcernOverdue(t, new Date(2026, 9, 9, 8, 0))).toBe(false); // sexta, antes de fechar 2 dias úteis
    expect(isConcernOverdue(t, new Date(2026, 9, 9, 8, 30))).toBe(true);
    const friday = get(db, "dep-7"); // sexta, 09/10 às 18:40
    expect(isConcernOverdue(friday, new Date(2026, 9, 12, 12, 0))).toBe(false); // segunda
    expect(isConcernOverdue(friday, new Date(2026, 9, 13, 19, 0))).toBe(true); // terça à noite
    syncConcernAlerts(db, new Date(2026, 9, 13, 19, 0));
    expect(db.alerts.filter((a) => a.rule === CONCERN_ALERT_RULE)).toHaveLength(2);
    // rodar de novo não duplica
    syncConcernAlerts(db, new Date(2026, 9, 14, 9, 0));
    expect(db.alerts.filter((a) => a.rule === CONCERN_ALERT_RULE)).toHaveLength(2);
  });

  it("responder fecha o alerta", () => {
    const db = seed();
    replyToTestimonial(db, COORD, CONCERN, "Vamos acompanhar a ida ao banheiro esta semana.", NOW);
    const t = get(db, CONCERN);
    expect(t.status).toBe("respondido");
    expect(t.reply!.by).toBe("Marta Figueiredo");
    const alert = db.alerts.find((a) => a.testimonialId === CONCERN)!;
    expect(alert.status).toBe("encerrado");
    expect(alert.resolution!.by).toBe("Marta Figueiredo");
  });

  it("só coordenação ou direção respondem; a professora lê e deixa nota interna", () => {
    const db = seed();
    expect(() => replyToTestimonial(db, PROF, CONCERN, "Vou conversar com ela.", NOW)).toThrow(MSG.onlyManagersReply);
    expect(get(db, CONCERN).reply).toBeUndefined();
    addTestimonialNote(db, PROF, CONCERN, "Ela pediu para ir acompanhada duas vezes hoje.", NOW);
    expect(get(db, CONCERN).internalNotes).toHaveLength(1);
    expect(get(db, CONCERN).internalNotes[0]!.by).toBe("Beatriz Nogueira");
    // a nota não responde à família nem fecha o alerta
    expect(db.alerts.find((a) => a.testimonialId === CONCERN)!.status).toBe("aberto");
    replyToTestimonial(db, DIR, CONCERN, "Obrigada por contar. Vamos cuidar disso.", NOW);
    expect(get(db, CONCERN).reply!.by).toBe("Regina Salles");
  });
});

describe("5. nada é apagado pela professora", () => {
  it("professora não arquiva; coordenação e direção arquivam e o depoimento continua guardado", () => {
    const db = seed();
    const total = db.testimonials.length;
    expect(() => archiveTestimonial(db, PROF, ABOUT_CHILD, NOW)).toThrow(MSG.onlyManagersArchive);
    expect(get(db, ABOUT_CHILD).status).toBe("lido");
    archiveTestimonial(db, COORD, ABOUT_CHILD, NOW);
    expect(get(db, ABOUT_CHILD).status).toBe("arquivado");
    archiveTestimonial(db, DIR, PRAISE, NOW);
    expect(db.testimonials).toHaveLength(total);
    expect(testimonialsOf(db, COORD, studentOf(db, ABOUT_CHILD)).some((t) => t.id === ABOUT_CHILD)).toBe(true);
  });

  it("só coordenação ou direção corrigem o tipo sugerido", () => {
    const db = seed();
    expect(() => setTestimonialKind(db, PROF, CONCERN, "elogio", NOW)).toThrow(MSG.onlyManagersKind);
    setTestimonialKind(db, COORD, ABOUT_CHILD, "elogio", NOW);
    expect(get(db, ABOUT_CHILD).kind).toBe("elogio");
  });
});

describe("6. uso fora da escola", () => {
  it("marketingConsent começa false em todos, inclusive nos registrados pessoalmente", () => {
    const db = seed();
    expect(db.testimonials.every((t) => t.marketingConsent === false)).toBe(true);
    const t = registerInPersonTestimonial(
      db,
      COORD,
      { studentId: studentOf(db, PRAISE), authorName: "Débora Costa", relation: "mãe", text: "Obrigada pela festa, foi linda." },
      NOW,
    );
    expect(t.marketingConsent).toBe(false);
    expect(t.channel).toBe("presencial");
    expect(t.registeredBy).toBe("Marta Figueiredo");
    expect(t.kind).toBe("elogio");
  });

  it("só a direção pede autorização, só para elogio, e o pedido não muda o consentimento", () => {
    const db = seed();
    expect(() => requestMarketingConsent(db, COORD, PRAISE, NOW)).toThrow(MSG.onlyDirectionMarketing);
    expect(() => requestMarketingConsent(db, { role: "professora", userId: "prof-1" }, PRAISE, NOW)).toThrow(
      MSG.onlyDirectionMarketing,
    );
    expect(() => requestMarketingConsent(db, DIR, CONCERN, NOW)).toThrow(MSG.onlyPraise);
    expect(() => requestMarketingConsent(db, DIR, ABOUT_CHILD, NOW)).toThrow(MSG.onlyPraise);
    expect(() => answerMarketingConsent(db, PRAISE, true, NOW)).toThrow(MSG.noRequest);

    requestMarketingConsent(db, DIR, PRAISE, NOW);
    expect(get(db, PRAISE).marketingRequest!.by).toBe("Regina Salles");
    expect(get(db, PRAISE).marketingConsent).toBe(false);
    expect(() => requestMarketingConsent(db, DIR, PRAISE, NOW)).toThrow(MSG.alreadyRequested);

    answerMarketingConsent(db, PRAISE, true, NOW);
    expect(get(db, PRAISE).marketingConsent).toBe(true);
  });

  it("se a família não autoriza, continua false", () => {
    const db = seed();
    requestMarketingConsent(db, DIR, PRAISE, NOW);
    answerMarketingConsent(db, PRAISE, false, NOW);
    expect(get(db, PRAISE).marketingConsent).toBe(false);
  });
});

describe("7. levar para a trilha Casa", () => {
  it("nunca é automático: o seed não tem registro vindo de depoimento", () => {
    const db = seed();
    expect(db.records.some((r) => r.testimonialId)).toBe(false);
    expect(db.testimonials.some((t) => t.recordId)).toBe(false);
    markTestimonialRead(db, COORD, ABOUT_CHILD, NOW);
    expect(db.records.some((r) => r.testimonialId)).toBe(false);
  });

  it("só por ação da coordenação e só para depoimento sobre a criança", () => {
    const db = seed();
    expect(() => takeToCasaTrack(db, PROF, ABOUT_CHILD, NOW)).toThrow(MSG.onlyCoordinationCasa);
    expect(() => takeToCasaTrack(db, DIR, ABOUT_CHILD, NOW)).toThrow(MSG.onlyCoordinationCasa);
    expect(() => takeToCasaTrack(db, COORD, CONCERN, NOW)).toThrow(MSG.onlyAboutChild);
    expect(db.records.some((r) => r.testimonialId)).toBe(false);
  });

  it("cria o registro na trilha Casa e mantém o vínculo nos dois lados", () => {
    const db = seed();
    const before = db.records.length;
    const record = takeToCasaTrack(db, COORD, ABOUT_CHILD, NOW);
    expect(db.records).toHaveLength(before + 1);
    expect(record.track).toBe("casa");
    expect(record.studentId).toBe(get(db, ABOUT_CHILD).studentId);
    expect(record.testimonialId).toBe(ABOUT_CHILD);
    expect(get(db, ABOUT_CHILD).recordId).toBe(record.id);
    expect(record.text).toContain("história do sapo");
    // o depoimento original continua lá, e não vai duas vezes
    expect(get(db, ABOUT_CHILD).text).toContain("história do sapo");
    expect(() => takeToCasaTrack(db, COORD, ABOUT_CHILD, NOW)).toThrow(MSG.alreadyInCasa);
  });

  it("o nome de outra criança não vai para o registro", () => {
    const db = seed();
    const name = get(db, OTHER_CHILD).guardianFlags[0]!.excerpt;
    const record = takeToCasaTrack(db, COORD, OTHER_CHILD, NOW);
    expect(record.text).not.toContain(name);
    expect(record.text).toContain("um colega");
  });
});

describe("8. leitura entra no histórico de acesso", () => {
  it("abrir a lista e marcar como lido ficam registrados com quem leu", () => {
    const db = seed();
    const before = db.accessLog.length;
    logTestimonialsOpened(db, PROF, studentOf(db, CONCERN), NOW);
    expect(db.accessLog).toHaveLength(before + 1);
    expect(db.accessLog[0]).toMatchObject({ by: "Beatriz Nogueira", role: "professora", at: "2026-10-10 09:00" });
    expect(db.accessLog[0]!.what).toContain("depoimentos da família de");

    markTestimonialRead(db, PROF, CONCERN, NOW);
    expect(db.accessLog).toHaveLength(before + 2);
    expect(db.accessLog[0]!.what).toContain("Leu um depoimento");
    expect(get(db, CONCERN).status).toBe("lido");
    expect(get(db, CONCERN).readBy).toEqual([{ by: "Beatriz Nogueira", at: "2026-10-10T09:00" }]);
  });

  it("o histórico não guarda o texto do depoimento", () => {
    const db = seed();
    markTestimonialRead(db, DIR, VIOLENCE, NOW);
    replyToTestimonial(db, COORD, CONCERN, "Vamos acompanhar.", NOW);
    const logged = db.accessLog.map((l) => l.what).join(" ");
    expect(logged).not.toContain("marca roxa");
    expect(logged).not.toContain("banheiro");
  });

  it("quem não pode ver não consegue registrar leitura", () => {
    const db = seed();
    const before = db.accessLog.length;
    expect(() => logTestimonialsOpened(db, OUTRA_PROF, studentOf(db, CONCERN), NOW)).toThrow(MSG.noAccess);
    expect(db.accessLog).toHaveLength(before);
  });
});

describe("registrar depoimento recebido pessoalmente", () => {
  it("professora registra só para alunos das turmas dela; psicóloga não registra", () => {
    const db = seed();
    const input = { studentId: db.students.find((x) => x.klassId === "turma-3")!.id, authorName: "Aline Ferreira", relation: "mãe", text: "Contou que ela leu a placa da padaria." };
    expect(() => registerInPersonTestimonial(db, PROF, input, NOW)).toThrow(MSG.notYourClass);
    expect(() => registerInPersonTestimonial(db, PSI, input, NOW)).toThrow(MSG.cannotRegister);
    const t = registerInPersonTestimonial(db, OUTRA_PROF, input, NOW);
    expect(t).toMatchObject({ status: "novo", channel: "presencial", format: "texto", registeredBy: "Carla Mendonça" });
    expect(() => registerInPersonTestimonial(db, DIR, { ...input, text: "Oi" }, NOW)).toThrow(MSG.shortText);
  });
});
