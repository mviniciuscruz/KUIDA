import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HELP_ARTICLES } from "@/data/ajuda";
import { buildSeed } from "@/data/seed";
import {
  SUPPORT_MSG,
  answerFeedback,
  articlesFor,
  askAssistant,
  myTickets,
  newChat,
  openTicket,
  plain,
  rateTicket,
  reopenTicket,
  replyTicket,
  screenLabel,
  searchArticles,
  simulateSupportReply,
  suggestedArticles,
  teamTickets,
  urgentTopic,
  visibleTickets,
  type SupportActor,
} from "@/data/suporte";
import type { DB, Role } from "@/data/types";

const NOW = new Date(2026, 9, 10, 9, 30);
const later = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);
const PROF: SupportActor = { personId: "prof-2", role: "professora", name: "Professora" };
const COORD: SupportActor = { personId: "coord-1", role: "coordenacao", name: "Coordenação" };
const DIR: SupportActor = { personId: "dir-1", role: "direcao", name: "Direção" };
const FAM: SupportActor = { personId: "resp-1", role: "responsavel", name: "Responsável" };
const FAM2: SupportActor = { personId: "resp-2", role: "responsavel", name: "Outra família" };
const db = (): Pick<DB, "supportTickets"> => ({ supportTickets: [] });
const input = { subject: "Não consigo abrir o mapa", description: "A tela fica parada.", origin: "Mapa da turma" };
const ROLES: Role[] = ["direcao", "coordenacao", "professora", "psicologa", "responsavel"];

describe("Base de ajuda — artigos por perfil", () => {
  it("tem cerca de 20 artigos, todos com perfil, tela e passos", () => {
    expect(HELP_ARTICLES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(HELP_ARTICLES.map((a) => a.id)).size).toBe(HELP_ARTICLES.length);
    for (const a of HELP_ARTICLES) {
      expect(a.roles.length).toBeGreaterThan(0);
      expect(a.paths.length).toBeGreaterThan(0);
      expect(a.steps.length).toBeGreaterThan(1);
    }
  });

  it("cada perfil tem artigos, e só os dele", () => {
    for (const r of ROLES) {
      const list = articlesFor(r);
      expect(list.length).toBeGreaterThanOrEqual(3);
      expect(list.every((a) => a.roles.includes(r))).toBe(true);
    }
    const family = articlesFor("responsavel").map((a) => a.id);
    expect(family).toContain("recado-do-dia");
    expect(family).not.toContain("permissoes");
    expect(family).not.toContain("aprovar-registros");
    expect(family).not.toContain("caderno-de-avaliacao");
    expect(articlesFor("professora").map((a) => a.id)).not.toContain("permissoes");
    expect(articlesFor("psicologa").map((a) => a.id)).toContain("caderno-de-avaliacao");
    expect(articlesFor("coordenacao").map((a) => a.id)).not.toContain("recado-do-dia");
  });

  it("sugere até 5 artigos, primeiro os da tela atual", () => {
    for (const r of ROLES) expect(suggestedArticles(r, "/").length).toBeLessThanOrEqual(5);
    expect(suggestedArticles("professora", "/rodada")[0]!.paths).toContain("/rodada");
    expect(suggestedArticles("direcao", "/configuracoes/permissoes")[0]!.id).toBe("permissoes");
    expect(suggestedArticles("responsavel", "/familia").every((a) => a.roles.includes("responsavel"))).toBe(true);
  });

  it("a busca ignora acentos e respeita o perfil", () => {
    expect(plain("Permissões")).toBe("permissoes");
    expect(searchArticles("direcao", "permissoes")[0]!.id).toBe("permissoes");
    expect(searchArticles("direcao", "PERMISSÕES")[0]!.id).toBe("permissoes");
    expect(searchArticles("professora", "audio da turma")[0]!.id).toBe("audio-da-turma");
    expect(searchArticles("responsavel", "permissoes").map((a) => a.id)).not.toContain("permissoes");
    expect(searchArticles("direcao", "   ")).toEqual([]);
  });
});

describe("Assistente simulado", () => {
  it("nunca responde sem fonte", () => {
    const questions = ["como convido uma professora?", "como aprovo um registro", "onde vejo o mapa da turma", "como envio um recado", "o que é o caderno", "qual a cor do céu", "xyz abc"];
    for (const r of ROLES) {
      for (const q of questions) {
        const chat = askAssistant(newChat(), r, q);
        const answer = chat.lines[chat.lines.length - 1]!;
        expect(answer.from).toBe("assistente");
        if (answer.articleId) {
          const article = HELP_ARTICLES.find((a) => a.id === answer.articleId)!;
          expect(article.roles).toContain(r);
          expect(answer.text).toBe(article.steps.join("\n"));
          expect(answer.articleTitle).toBe(article.title);
          expect(chat.awaitingFeedback).toBe(true);
        } else {
          expect(answer.text).toBe(SUPPORT_MSG.noMatch);
          expect(chat.awaitingFeedback).toBe(false);
        }
      }
    }
  });

  it("sem artigo que combine, oferece uma pessoa", () => {
    const chat = askAssistant(newChat(), "professora", "qual a cor do céu");
    expect(chat.lines[1]!.text).toBe("Não encontrei isso na ajuda. Quer falar com uma pessoa?");
    expect(chat.escalation).toBeUndefined();
  });

  it("três \"Não\" abrem chamado, com a conversa anexada", () => {
    let chat = newChat();
    for (let i = 0; i < 3; i += 1) {
      expect(chat.escalation).toBeUndefined();
      chat = askAssistant(chat, "direcao", "como convido uma pessoa");
      chat = answerFeedback(chat, false);
    }
    expect(chat.noCount).toBe(3);
    expect(chat.escalation?.reason).toBe("tres_nao");
    const store = db();
    const t = openTicket(store, DIR, { ...input, subject: chat.escalation!.subject, chat: chat.lines }, NOW);
    expect(t.chat.filter((l) => l.from === "pessoa")).toHaveLength(3);
  });

  it("\"Sim\" não conta e dois \"Não\" ainda não abrem chamado", () => {
    let chat = askAssistant(newChat(), "direcao", "como convido uma pessoa");
    chat = answerFeedback(chat, true);
    chat = answerFeedback(askAssistant(chat, "direcao", "permissoes"), false);
    chat = answerFeedback(askAssistant(chat, "direcao", "permissoes"), false);
    expect(chat.noCount).toBe(2);
    expect(chat.escalation).toBeUndefined();
  });

  it("assunto urgente vai direto para uma pessoa, sem resposta de artigo", () => {
    const urgent = [
      "recebi uma cobrança errada no boleto",
      "o sistema está fora do ar",
      "acho que houve vazamento de dados",
      "quero fazer um pedido da LGPD",
      "o alerta do Guardião não chegou",
      "quero cancelar o Kuida",
    ];
    for (const q of urgent) {
      const chat = askAssistant(newChat(), "direcao", q);
      expect(chat.escalation?.reason, q).toBe("urgente");
      expect(chat.lines.some((l) => l.articleId)).toBe(false);
      expect(urgentTopic(q)).not.toBeNull();
    }
    expect(urgentTopic("como convido uma professora")).toBeNull();
  });

  it("quem pede uma pessoa é atendido por uma pessoa", () => {
    expect(askAssistant(newChat(), "responsavel", "quero falar com uma pessoa").escalation?.reason).toBe("pediu_pessoa");
    expect(askAssistant(newChat(), "professora", "tem atendente?").escalation?.reason).toBe("pediu_pessoa");
  });

  it("o assistente não recebe o banco: não lê alunos nem muda plano, permissão ou situação", () => {
    const src = readFileSync("src/data/suporte.ts", "utf8");
    for (const word of ["students", "records", "permissionOverrides", "db.people", "familyAccess", "db.school"]) expect(src).not.toContain(word);
    expect(askAssistant.length).toBe(3);
    // só os chamados são tocados por este arquivo
    expect(src.match(/db\.\w+/g)!.every((m) => m === "db.supportTickets")).toBe(true);
    const articleText = JSON.stringify(HELP_ARTICLES);
    for (const s of buildSeed().students.slice(0, 40)) expect(articleText).not.toContain(s.name);
  });
});

describe("Chamados", () => {
  it("abre com assunto, descrição, tela de origem e a conversa", () => {
    const store = db();
    const t = openTicket(store, PROF, { ...input, chat: [{ from: "pessoa", text: "oi" }] }, NOW);
    expect(t).toMatchObject({ number: 1, status: "novo", origin: "Mapa da turma", audience: "escola", ownerId: "prof-2" });
    expect(t.chat).toHaveLength(1);
    expect(() => openTicket(store, PROF, { ...input, subject: " " }, NOW)).toThrow(SUPPORT_MSG.needSubject);
    expect(() => openTicket(store, PROF, { ...input, description: "" }, NOW)).toThrow(SUPPORT_MSG.needDescription);
    expect(SUPPORT_MSG.noChildData).toBe("Não escreva dados de crianças aqui.");
  });

  it("a tela de origem nunca leva o endereço da ficha de um aluno", () => {
    expect(screenLabel("/alunos/al-12")).toBe("Ficha do aluno");
    expect(screenLabel("/")).toBe("Visão geral");
    expect(screenLabel("/familia")).toBe("Portal da Família");
  });

  it("cada pessoa vê só os próprios; a direção vê os da equipe e nunca os da família", () => {
    const store = db();
    const prof = openTicket(store, PROF, input, NOW);
    const coord = openTicket(store, COORD, input, NOW);
    const fam = openTicket(store, FAM, input, NOW);
    const fam2 = openTicket(store, FAM2, input, NOW);
    const ids = (a: SupportActor) => visibleTickets(store, a, NOW).map((t) => t.id).sort();
    expect(ids(PROF)).toEqual([prof.id]);
    expect(ids(COORD)).toEqual([coord.id]);
    expect(ids(FAM)).toEqual([fam.id]);
    expect(ids(FAM2)).toEqual([fam2.id]);
    expect(ids(DIR)).toEqual([prof.id, coord.id].sort());
    expect(teamTickets(store, DIR, NOW).every((t) => t.audience === "escola" && !t.canReply && !t.canSimulate)).toBe(true);
    expect(teamTickets(store, COORD, NOW)).toEqual([]);
    expect(() => replyTicket(store, DIR, fam.id, "oi", NOW)).toThrow(SUPPORT_MSG.notYours);
    expect(() => replyTicket(store, DIR, prof.id, "oi", NOW)).toThrow(SUPPORT_MSG.onlyOwner);
    expect(() => replyTicket(store, FAM2, fam.id, "oi", NOW)).toThrow(SUPPORT_MSG.notYours);
  });

  it("quem tem perfil da escola e de família não mistura os dois lados", () => {
    const store = db();
    const asDir: SupportActor = { personId: "todos", role: "direcao", name: "Todos" };
    const asFam: SupportActor = { personId: "todos", role: "responsavel", name: "Todos" };
    const school = openTicket(store, asDir, input, NOW);
    const family = openTicket(store, asFam, input, NOW);
    expect(myTickets(store, asFam, NOW).map((t) => t.id)).toEqual([family.id]);
    expect(visibleTickets(store, asDir, NOW).map((t) => t.id)).toEqual([school.id]);
  });

  it("ciclo completo: Novo → Em atendimento → Aguardando você → Resolvido → avaliar", () => {
    const store = db();
    const t = openTicket(store, PROF, input, NOW);
    simulateSupportReply(store, PROF, t.id, NOW);
    expect(t.status).toBe("em_atendimento");
    simulateSupportReply(store, PROF, t.id, NOW);
    expect(t.status).toBe("aguardando_voce");
    expect(() => simulateSupportReply(store, PROF, t.id, NOW)).toThrow(SUPPORT_MSG.waitingYou);
    replyTicket(store, PROF, t.id, "Acontece ao escolher a turma.", NOW);
    expect(t.status).toBe("em_atendimento");
    simulateSupportReply(store, PROF, t.id, NOW);
    expect(t.status).toBe("resolvido");
    expect(() => replyTicket(store, PROF, t.id, "oi", NOW)).toThrow(SUPPORT_MSG.resolved);
    expect(() => rateTicket(store, PROF, t.id, 6, "")).toThrow(SUPPORT_MSG.badRating);
    rateTicket(store, PROF, t.id, 5, "Rápido");
    expect(myTickets(store, PROF, NOW)[0]).toMatchObject({ rating: 5, ratingNote: "Rápido", canRate: false });
    expect(t.messages.filter((m) => m.from === "suporte")).toHaveLength(3);
  });

  it("reabre em até 7 dias, não depois", () => {
    const store = db();
    const t = openTicket(store, FAM, input, NOW);
    simulateSupportReply(store, FAM, t.id, NOW);
    simulateSupportReply(store, FAM, t.id, NOW);
    replyTicket(store, FAM, t.id, "Na tela de entrada.", NOW);
    simulateSupportReply(store, FAM, t.id, NOW);
    expect(myTickets(store, FAM, later(7))[0]!.canReopen).toBe(true);
    expect(myTickets(store, FAM, later(8))[0]!.canReopen).toBe(false);
    expect(() => reopenTicket(store, FAM, t.id, "Voltou", later(8))).toThrow(SUPPORT_MSG.reopenExpired);
    reopenTicket(store, FAM, t.id, "Voltou a acontecer", later(3));
    expect(t.status).toBe("em_atendimento");
    expect(t.resolvedAt).toBeUndefined();
  });

  it("\"Restaurar dados\" limpa os chamados: os dados de demonstração começam sem nenhum", () => {
    expect(buildSeed().supportTickets).toEqual([]);
  });
});
