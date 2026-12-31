import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  REG_MSG, TEMPLATE_HEADER, addPerson, applyImport, classRoster, emptyAddressInput, emptyContactInput, emptyLinkInput, endLink, exampleSheet,
  guessMapping, mainGuardianName, moveStudents, parseCsv, revertToSystem, saveStudent, searchContacts, seedRegistry, simulateImport, studentRegistry,
  systemFetchRows, templateRows, toCsv, updateClass, updatePerson, withRegistryDefaults, type RegistryActor, type StudentInput,
} from "@/data/cadastro";
import { fictitiousCpf, formatCep, formatCpf, formatPhone, isValidCpf, maskCpf, onlyDigits } from "@/data/cpf";
import { classGuardianRows, parseFamilyList, parseTeamList, sendFamilyBatch, sendTeamBatch } from "@/data/lote";
import type { PeopleActor } from "@/data/pessoas";
import { familyPanel, releaseRecord } from "@/data/portal";
import { buildSeed } from "@/data/seed";
import { canSeeRegistry, getReceivedTrajectory } from "@/data/store";
import {
  ARRIVING_STUDENT_ID, CODE_LENGTH, EXAMPLE_CODE, FORMER_STUDENT_ID, TRAJ_MSG, activeCode, applyChoices, cancelCode, familyFormerStudents, generateCode,
  mentionsHealth, receivedTrajectoryOf, redeemCode, scrubText, trajectoryPreview, withheldText,
} from "@/data/trajetoria";
import type { DB, Role } from "@/data/types";

const NOW = new Date(2026, 9, 10, 9, 30);
const days = (n: number) => new Date(NOW.getTime() + n * 86400000);
const DIR: RegistryActor = { role: "direcao", name: "Direção" };
const COORD: RegistryActor = { role: "coordenacao", name: "Coordenação" };
const P_DIR: PeopleActor = { personId: "dir-1", role: "direcao" };
const P_COORD: PeopleActor = { personId: "coord-1", role: "coordenacao" };
const others: Role[] = ["professora", "psicologa", "responsavel"];
const inputOf = (db: DB, id: string): StudentInput => {
  const s = db.students.find((x) => x.id === id)!;
  return { name: s.name, enrollment: s.enrollment ?? "", cpf: s.cpf ?? "", birthDate: s.birthDate, email: s.email ?? "", phone: s.phone ?? "", klassId: s.klassId, address: { ...emptyAddressInput(), ...(s.address ?? {}) } };
};
const family2 = (db: DB) => db.people.find((p) => p.email === "familia2@demo.kuida")!;
const family1 = (db: DB) => db.people.find((p) => p.email === "familia@demo.kuida")!;

describe("CPF e máscaras", () => {
  it("confere os dígitos e recusa sequências repetidas", () => {
    expect(isValidCpf("000.000.001-91")).toBe(true);
    expect(isValidCpf("000.000.001-92")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("123")).toBe(false);
    for (let n = 1; n < 200; n += 7) expect(isValidCpf(fictitiousCpf(n))).toBe(true);
    expect(fictitiousCpf(1)).toBe("000.000.001-91");
  });

  it("formata e mascara", () => {
    expect(formatCpf("00000000191")).toBe("000.000.001-91");
    expect(maskCpf("00000000191")).toBe("•••.•••.•••-91");
    expect(maskCpf("00000000191")).not.toContain("001");
    expect(formatPhone("19912345678")).toBe("(19) 91234-5678");
    expect(formatCep("13000001")).toBe("13000-001");
  });

  it("os CPFs do seed são claramente fictícios (começam com 000.000) e válidos", () => {
    const db = buildSeed();
    const cpfs = [...db.students.map((s) => s.cpf), ...db.contacts.map((c) => c.cpf)].filter((c): c is string => !!c);
    expect(cpfs.length).toBeGreaterThan(50);
    cpfs.forEach((c) => {
      expect(c.startsWith("000000")).toBe(true);
      expect(isValidCpf(c)).toBe(true);
    });
    expect(new Set(cpfs).size).toBe(cpfs.length);
  });
});

describe("Cadastro — modelo e seed", () => {
  it("uma ficha por pessoa: irmãos com a mesma mãe apontam para a mesma ficha", () => {
    const db = buildSeed();
    const fam = family2(db);
    const ids = fam.children.map((c) => db.studentLinks.find((l) => l.studentId === c.studentId && db.contacts.find((x) => x.id === l.contactId)?.name === fam.name)?.contactId);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBeTruthy();
    expect(ids[0]).toBe(ids[1]);
    expect(db.contacts.find((c) => c.id === ids[0])!.email).toBe("familia2@demo.kuida");
  });

  it("o nome do responsável nas outras telas vem do cadastro", () => {
    const db = buildSeed();
    db.students.filter((s) => s.id !== ARRIVING_STUDENT_ID).forEach((s) => expect(s.guardianName).toBe(mainGuardianName(db, s.id)));
    const st = db.students[0]!;
    const card = studentRegistry(db, DIR, st.id).people.find((p) => p.link.academic)!;
    updatePerson(db, DIR, card.linkId, { contact: { ...emptyContactInput(), name: "Nome Corrigido Exemplo" }, link: { ...card.link, note: "" } }, NOW);
    expect(db.students[0]!.guardianName).toBe("Nome Corrigido Exemplo");
  });

  it("tem financeiro e acadêmico diferentes, vizinha, avó e cadastros incompletos", () => {
    const db = buildSeed();
    const split = db.students.filter((s) => {
      const l = db.studentLinks.filter((x) => x.studentId === s.id);
      const fin = l.filter((x) => x.financial).map((x) => x.contactId);
      const aca = l.filter((x) => x.academic).map((x) => x.contactId);
      return fin.length > 0 && aca.length > 0 && !fin.some((f) => aca.includes(f));
    });
    expect(split.length).toBeGreaterThanOrEqual(1);
    expect(db.studentLinks.some((l) => l.relation === "vizinha" && l.canPickUp && !l.financial)).toBe(true);
    expect(db.studentLinks.some((l) => l.relation.startsWith("avó"))).toBe(true);
    expect(db.students.some((s) => !s.cpf)).toBe(true);
    expect(classRoster(db, DIR, null).some((r) => r.missing.length > 0)).toBe(true);
    // nenhuma classificação de família no cadastro
    expect(JSON.stringify(db.contacts) + JSON.stringify(db.studentLinks)).not.toMatch(/separad|divorci/i);
  });

  it("estado salvo antes do cadastro ganha as fichas sem perder nada", () => {
    const db = buildSeed();
    const records = db.records.length;
    const old = JSON.parse(JSON.stringify(db)) as DB;
    delete (old as Partial<DB>).contacts;
    delete (old as Partial<DB>).studentLinks;
    delete (old as Partial<DB>).importRuns;
    withRegistryDefaults(old);
    expect(old.contacts.length).toBeGreaterThan(50);
    expect(old.records).toHaveLength(records);
    const again = old.contacts.length;
    withRegistryDefaults(old);
    expect(old.contacts).toHaveLength(again);
  });
});

describe("Cadastro — permissões", () => {
  it("só direção e coordenação leem e alteram", () => {
    const db = buildSeed();
    const id = db.students[0]!.id;
    expect(() => studentRegistry(db, COORD, id)).not.toThrow();
    for (const role of others) {
      const a = { role, name: "X" };
      expect(() => studentRegistry(db, a, id)).toThrow(REG_MSG.noAccess);
      expect(() => classRoster(db, a, null)).toThrow(REG_MSG.noAccess);
      expect(() => searchContacts(db, a, "ana")).toThrow(REG_MSG.noAccess);
      expect(() => saveStudent(db, a, id, inputOf(db, id), NOW)).toThrow(REG_MSG.noAccess);
      expect(() => simulateImport(db, a, [], guessMapping(TEMPLATE_HEADER))).toThrow(REG_MSG.noAccess);
      expect(() => moveStudents(db, a, [id], db.classes[1]!.id, NOW)).toThrow(REG_MSG.noAccess);
    }
    expect(canSeeRegistry({ db, role: "professora", currentTeacherId: "prof-2" } as never)).toBe(false);
    expect(canSeeRegistry({ db, role: "psicologa", currentTeacherId: "" } as never)).toBe(false);
    expect(canSeeRegistry({ db, role: "responsavel", currentTeacherId: "" } as never)).toBe(false);
    expect(canSeeRegistry({ db, role: "coordenacao", currentTeacherId: "" } as never)).toBe(true);
  });

  it("o painel da família não traz CPF, endereço nem responsável financeiro", () => {
    const db = buildSeed();
    const fam = family1(db);
    const child = db.students.find((s) => s.id === fam.children[0]!.studentId)!;
    const text = JSON.stringify(familyPanel(db, { personId: fam.id }, child.id, NOW));
    if (child.cpf) expect(text).not.toContain(child.cpf);
    if (child.address) expect(text).not.toContain(child.address.street);
    expect(text).not.toMatch(/financial|financeiro/i);
  });

  it("telas da professora, da psicóloga e da família não leem o cadastro", () => {
    for (const file of ["src/components/portal/FamilyPortal.tsx", "src/routes/rodada.tsx", "src/routes/avaliacoes.index.tsx", "src/routes/turmas.tsx", "src/routes/alunos.index.tsx"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/studentLinks|db\.contacts|getStudentRegistry|getClassRoster/);
    }
  });
});

describe("Cadastro — regras da ficha", () => {
  it("CPF é conferido e não se repete", () => {
    const db = buildSeed();
    const [a, b] = db.students.filter((s) => s.cpf);
    expect(() => saveStudent(db, DIR, a!.id, { ...inputOf(db, a!.id), cpf: "123.456.789-00" }, NOW)).toThrow(REG_MSG.cpf);
    expect(() => saveStudent(db, DIR, a!.id, { ...inputOf(db, a!.id), cpf: b!.cpf! }, NOW)).toThrow(REG_MSG.cpfTaken);
    expect(() => saveStudent(db, DIR, a!.id, { ...inputOf(db, a!.id), cpf: "" }, NOW)).not.toThrow();
  });

  it("adicionar pessoa reaproveita quem já está cadastrado (irmãos) e não liga duas vezes", () => {
    const db = buildSeed();
    const fam = family2(db);
    const [one] = fam.children;
    const other = db.students.find((s) => !fam.children.some((c) => c.studentId === s.id))!;
    const found = searchContacts(db, DIR, fam.name.toUpperCase(), other.id);
    expect(found).toHaveLength(1);
    expect(found[0]!.students).toHaveLength(2);
    const before = db.contacts.length;
    addPerson(db, DIR, other.id, { contactId: found[0]!.contact.id, link: { ...emptyLinkInput(), relation: "tia", canPickUp: true } }, NOW);
    expect(db.contacts).toHaveLength(before);
    expect(() => addPerson(db, DIR, other.id, { contactId: found[0]!.contact.id, link: { ...emptyLinkInput(), relation: "tia" } }, NOW)).toThrow(REG_MSG.alreadyLinked);
    expect(studentRegistry(db, DIR, one!.studentId).people.find((p) => p.contactId === found[0]!.contact.id)!.otherStudents).toContain(other.name);
  });

  it("pode haver mais de um financeiro e mais de um acadêmico; observação até 300; desligar tira da ficha", () => {
    const db = buildSeed();
    const st = db.students[2]!;
    const link = addPerson(db, DIR, st.id, { contact: { ...emptyContactInput(), name: "Segundo Responsável Exemplo" }, link: { ...emptyLinkInput(), relation: "pai", financial: true, academic: true } }, NOW);
    const reg = studentRegistry(db, DIR, st.id);
    expect(reg.people.filter((p) => p.link.financial).length).toBeGreaterThanOrEqual(2);
    expect(reg.people.filter((p) => p.link.academic).length).toBeGreaterThanOrEqual(2);
    expect(() => addPerson(db, DIR, st.id, { contact: { ...emptyContactInput(), name: "Outra Pessoa Exemplo" }, link: { ...emptyLinkInput(), relation: "babá", note: "x".repeat(301) } }, NOW)).toThrow(REG_MSG.note);
    expect(() => addPerson(db, DIR, st.id, { contact: { ...emptyContactInput(), name: "Outra Pessoa Exemplo" }, link: { ...emptyLinkInput(), relation: "" } }, NOW)).toThrow(REG_MSG.relation);
    endLink(db, DIR, link.id, NOW);
    expect(studentRegistry(db, DIR, st.id).people.some((p) => p.linkId === link.id)).toBe(false);
    expect(db.contacts.some((c) => c.name === "Segundo Responsável Exemplo")).toBe(true);
  });

  it("restrição de saída desliga \"Pode buscar\"", () => {
    const db = buildSeed();
    const restricted = db.familyCircles.find((c) => c.courtRestriction)!;
    const link = addPerson(db, DIR, restricted.studentId, { contact: { ...emptyContactInput(), name: "Pessoa Com Restrição" }, link: { ...emptyLinkInput(), relation: "pai", canPickUp: true } }, NOW);
    expect(link.canPickUp).toBe(false);
    expect(studentRegistry(db, COORD, restricted.studentId).people.find((p) => p.linkId === link.id)!.pickupBlocked).toBe(true);
    const mother = addPerson(db, DIR, restricted.studentId, { contact: { ...emptyContactInput(), name: "Tia Exemplo" }, link: { ...emptyLinkInput(), relation: "tia", canPickUp: true } }, NOW);
    expect(mother.canPickUp).toBe(true);
  });

  it("editar turma e mudar alunos de turma", () => {
    const db = buildSeed();
    const k = db.classes[0]!;
    updateClass(db, COORD, k.id, { name: "Infantil 3 A", schoolYear: 2027, stage: k.stage, ageRange: "3 anos", teacherId: k.teacherId, active: false }, NOW);
    expect(db.classes[0]).toMatchObject({ name: "Infantil 3 A", schoolYear: 2027, active: false });
    expect(() => updateClass(db, COORD, k.id, { name: "", schoolYear: 2027, stage: k.stage, ageRange: "", teacherId: k.teacherId, active: true }, NOW)).toThrow(REG_MSG.klassName);
    const ids = db.students.filter((s) => s.klassId === k.id).slice(0, 3).map((s) => s.id);
    expect(moveStudents(db, DIR, ids, db.classes[1]!.id, NOW)).toBe(3);
    expect(db.students.filter((s) => ids.includes(s.id)).every((s) => s.klassId === db.classes[1]!.id)).toBe(true);
  });

  it("a busca da turma acha por aluno, matrícula ou responsável", () => {
    const db = buildSeed();
    const st = db.students[5]!;
    expect(classRoster(db, DIR, null, st.name.split(" ")[0]!).some((r) => r.studentId === st.id)).toBe(true);
    expect(classRoster(db, DIR, null, st.enrollment!).map((r) => r.studentId)).toEqual([st.id]);
    expect(classRoster(db, DIR, null, st.guardianName).some((r) => r.studentId === st.id)).toBe(true);
    const rows = classRoster(db, DIR, st.klassId);
    expect(rows.map((r) => r.name)).toEqual([...rows.map((r) => r.name)].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });
});

describe("Importação", () => {
  const sheet = (db: DB) => exampleSheet(db);
  const run = (db: DB, rows: string[][]) => applyImport(db, DIR, rows.slice(1), guessMapping(rows[0]!), "planilha", "exemplo.csv", NOW);

  it("lê CSV com ponto e vírgula e aspas, e reconhece as colunas", () => {
    const rows = parseCsv('matricula;aluno_nome;observacao\n20260001;"Silva; Ana";"disse ""oi"""\n');
    expect(rows[1]).toEqual(["20260001", "Silva; Ana", 'disse "oi"']);
    expect(parseCsv(toCsv(rows))).toEqual(rows);
    const m = guessMapping(["Matrícula", "Nome do aluno", "CPF do responsável", "Parentesco", "coluna estranha"]);
    expect(m).toMatchObject({ matricula: 0, aluno_nome: 1, pessoa_cpf: 2, relacao: 3, turma: -1 });
  });

  it("a simulação não grava nada e mostra o resumo e os problemas por linha", () => {
    const db = buildSeed();
    const before = JSON.stringify(db);
    const rows = sheet(db);
    const sim = simulateImport(db, DIR, rows.slice(1), guessMapping(rows[0]!));
    expect(JSON.stringify(db)).toBe(before);
    expect(sim.summary).toMatchObject({ lines: 6, studentsNew: 1, contactsNew: 3, linksNew: 3 });
    expect(sim.problems.map((p) => p.line)).toEqual(expect.arrayContaining([6, 7]));
    expect(sim.problems.some((p) => p.message.includes("Sem matrícula"))).toBe(true);
  });

  it("o aluno é achado pela matrícula ou pelo CPF, nunca pelo nome", () => {
    const db = buildSeed();
    const st = db.students.find((s) => s.cpf)!;
    const n = db.students.length;
    const header = ["matricula", "aluno_nome", "aluno_cpf", "turma", "aluno_telefone"];
    applyImport(db, DIR, [["", st.name, "", db.classes[0]!.name, "19900001111"]], guessMapping(header), "planilha", "x", NOW);
    expect(db.students).toHaveLength(n);
    expect(db.students.find((s) => s.id === st.id)!.phone).not.toBe("19900001111");
    applyImport(db, DIR, [["", "Outro Nome Qualquer", st.cpf!, "", "19900002222"]], guessMapping(header), "planilha", "x", NOW);
    expect(db.students).toHaveLength(n);
    expect(db.students.find((s) => s.id === st.id)!.phone).toBe("19900002222");
  });

  it("reimportar não duplica", () => {
    const db = buildSeed();
    const first = run(db, sheet(db));
    const counts = [db.students.length, db.contacts.length, db.studentLinks.length];
    expect(first.summary.studentsNew).toBe(1);
    const second = run(db, sheet(db));
    expect([db.students.length, db.contacts.length, db.studentLinks.length]).toEqual(counts);
    expect(second.summary).toMatchObject({ studentsNew: 0, contactsNew: 0, linksNew: 0, studentsUpdated: 0, contactsUpdated: 0, linksUpdated: 0 });
    expect(db.importRuns).toHaveLength(2);
    const teo = db.students.find((s) => s.enrollment === "20267010")!;
    const links = db.studentLinks.filter((l) => l.studentId === teo.id);
    expect(links.filter((l) => l.financial)).toHaveLength(1);
    expect(links.filter((l) => l.academic)).toHaveLength(1);
    expect(teo.guardianName).toBe("Lívia Exemplo Prado");
  });

  it("o que foi alterado na escola vence a importação, e dá para voltar aos dados do sistema", () => {
    const db = buildSeed();
    run(db, sheet(db));
    const teo = db.students.find((s) => s.enrollment === "20267010")!;
    saveStudent(db, COORD, teo.id, { ...inputOf(db, teo.id), name: "Teodoro Exemplo Prado" }, NOW);
    expect(studentRegistry(db, DIR, teo.id).edited).toContain("name");
    const again = run(db, sheet(db));
    expect(db.students.find((s) => s.id === teo.id)!.name).toBe("Teodoro Exemplo Prado");
    expect(again.summary.keptSchoolEdits).toBeGreaterThanOrEqual(1);
    expect(studentRegistry(db, DIR, teo.id).canRevert).toBe(true);
    revertToSystem(db, DIR, { studentId: teo.id }, NOW);
    expect(db.students.find((s) => s.id === teo.id)!.name).toBe("Téo Exemplo Prado");
    expect(studentRegistry(db, DIR, teo.id).edited).toEqual([]);
    expect(() => revertToSystem(db, DIR, { studentId: teo.id }, NOW)).toThrow(REG_MSG.noSystemData);
  });

  it("a busca simulada no sistema da escola traz irmãos com uma ficha só de responsável", () => {
    const db = buildSeed();
    const rows = systemFetchRows(db, "Sponte");
    const res = applyImport(db, DIR, rows.slice(1), guessMapping(rows[0]!), "sistema", "Sponte", NOW);
    expect(res.summary).toMatchObject({ studentsNew: 2, contactsNew: 1, linksNew: 2, problems: 0 });
    expect(db.importRuns[0]).toMatchObject({ source: "sistema", label: "Sponte" });
  });
});

describe("Convites em lote", () => {
  it("responsáveis de uma turma: quem já tem acesso fica de fora e quem tem dois filhos recebe um convite só", () => {
    const db = buildSeed();
    const fam = family2(db);
    const klassId = db.students.find((s) => s.id === fam.children[0]!.studentId)!.klassId;
    const rows = classGuardianRows(db, P_DIR, klassId);
    expect(rows.some((r) => r.email === "familia2@demo.kuida")).toBe(false);
    const withEmail = rows.filter((r) => r.email).slice(0, 3);
    const noEmail = rows.find((r) => !r.email);
    const results = sendFamilyBatch(db, P_DIR, [...withEmail, ...(noEmail ? [noEmail] : [])], NOW);
    expect(results.filter((r) => r.status === "enviado")).toHaveLength(withEmail.length);
    if (noEmail) expect(results[results.length - 1]!.status).toBe("falta_email");
    expect(sendFamilyBatch(db, P_DIR, withEmail, NOW).every((r) => r.status === "ja_convidado")).toBe(true);
  });

  it("lista colada: uma pessoa com dois filhos vira um convite só", () => {
    const db = buildSeed();
    const [a, b] = db.students;
    const rows = parseFamilyList(`nome;email;telefone;matricula;relacao\nJoana Exemplo;joana@exemplo.com;19900001234;${a!.enrollment};mãe\nJoana Exemplo;joana@exemplo.com;;${b!.enrollment};mãe\nSem Email;;;${a!.enrollment};pai\nMatrícula Errada;x@exemplo.com;;999;tia\nfamilia2;familia2@demo.kuida;;${family2(db).children.map((c) => db.students.find((s) => s.id === c.studentId)!.enrollment)[0]};mãe`);
    const before = db.invites.length;
    const res = sendFamilyBatch(db, P_COORD, rows, NOW);
    expect(res.map((r) => r.status)).toEqual(["enviado", "enviado", "falta_email", "erro", "ja_tem_acesso"]);
    expect(db.invites).toHaveLength(before + 1);
    expect(db.invites[0]!.children.map((c) => c.studentId).sort()).toEqual([a!.id, b!.id].sort());
  });

  it("equipe: a coordenação só convida professoras", () => {
    const db = buildSeed();
    const free = db.classes[3]!.id;
    const rows = parseTeamList("Nova Professora;nova.prof@exemplo.com;19900004444;Professora\nNova Coordenadora;nova.coord@exemplo.com;;Coordenação\nSem Email;;;Professora").map((r, i) => (i === 0 ? { ...r, klassId: free } : r));
    const asCoord = sendTeamBatch(db, P_COORD, rows, NOW);
    expect(asCoord.map((r) => r.status)).toEqual(["enviado", "erro", "falta_email"]);
    const asDir = sendTeamBatch(db, P_DIR, rows, NOW);
    expect(asDir.map((r) => r.status)).toEqual(["ja_convidado", "enviado", "falta_email"]);
    expect(() => sendTeamBatch(db, { personId: "prof-2", role: "professora" }, rows, NOW)).toThrow();
    expect(() => classGuardianRows(db, { personId: "prof-2", role: "professora" }, free)).toThrow();
  });
});

describe("Trajetória que a família leva", () => {
  /** Uma criança de familia@ com textos liberados cheios de coisas que não podem viajar. */
  function prepared() {
    const db = buildSeed();
    const fam = family1(db);
    const child = db.students.find((s) => s.id === fam.children[0]!.studentId)!;
    const klass = db.classes.find((k) => k.id === child.klassId)!;
    const teacher = db.teachers.find((t) => t.id === klass.teacherId)!;
    const mate = db.students.find((s) => s.klassId === child.klassId && s.id !== child.id && s.name.split(" ")[0] !== child.name.split(" ")[0])!;
    const coord = { role: "coordenacao" as const, userId: "coord-1" };
    const free = db.records.filter((r) => r.studentId === child.id && r.status === "confirmado" && !r.familyRelease && !r.involvesOtherStudentId && !r.restrictedToDirection && r.teacherId !== "coord-1");
    const first = child.name.split(" ")[0]!;
    const texts = [
      `${first} mostrou o desenho para a professora ${teacher.name} na roda da turma ${klass.name}.`,
      `${first} ajudou a guardar os livros da biblioteca do ${db.school.name}.`,
      `${first} tomou o remédio e seguiu bem na atividade de pintura.`,
    ];
    texts.forEach((t, i) => {
      const r = free[i]!;
      // a escola não deixa liberar texto com nome de colega; por isso o nome entra depois, direto no dado
      r.text = "Montou uma torre e contou as peças para mostrar ao grupo.";
      releaseRecord(db, coord, r.id, "Montou uma torre e contou as peças para mostrar ao grupo.", NOW);
      r.familyRelease!.text = t;
    });
    free[0]!.familyRelease!.text += ` Depois brincou com ${mate.name.split(" ")[0]} no parque.`;
    return { db, fam, child, klass, teacher, mate, a: { personId: fam.id } };
  }

  it("só a família gera: quem não é responsável da criança não recebe nada", () => {
    const { db, child } = prepared();
    expect(() => trajectoryPreview(db, { personId: family2(db).id }, child.id, NOW)).toThrow();
    expect(() => trajectoryPreview(db, { personId: "dir-1" }, child.id, NOW)).toThrow();
    const src = readFileSync("src/data/trajetoria.ts", "utf8");
    // a única fonte é o painel da família
    for (const word of ["db.records", "db.alerts", "db.occurrences", "db.conversations", "db.retention", "db.assessments", "db.psyEvaluations", "db.inclusionPlans", "db.healthCares", "db.restrictedCases", "db.supportPlans"]) expect(src).not.toContain(word);
  });

  it("não leva nenhum dado proibido", () => {
    const { db, child, klass, teacher, mate, a } = prepared();
    const preview = trajectoryPreview(db, a, child.id, NOW);
    const text = JSON.stringify(preview.file);
    const first = (n: string) => n.split(" ")[0]!;
    // nomes da equipe, da escola, da turma e de colegas
    db.teachers.forEach((t) => expect(text).not.toContain(t.name));
    expect(text).not.toContain(first(teacher.name));
    expect(text).not.toContain(db.psychologist.name);
    expect(text).not.toContain(db.school.name);
    expect(text).not.toContain(klass.name);
    expect(text).not.toContain(mate.name);
    expect(text).not.toContain(` ${first(mate.name)} `);
    expect(text).toContain("a professora");
    expect(text).toContain("a escola");
    expect(text).toContain("colega");
    // saúde, inclusão, psicologia, alertas, ocorrências, conversas, comparativos, radar, textos internos
    expect(text).not.toMatch(/rem[ée]dio|laudo|diagn[óo]stic|psic[óo]log|inclus[ãa]o|alerta|ocorr[êe]ncia|radar|comparativ/i);
    expect(preview.withheld).toBeGreaterThanOrEqual(1);
    expect(withheldText(2)).toBe("2 textos ficaram de fora porque falavam de saúde ou de acompanhamento.");
    expect(preview.file.items.filter((i) => i.kind === "momento").every((i) => db.records.some((r) => `mom-${r.id}` === i.id && !!r.familyRelease))).toBe(true);
    // nada além do formato combinado
    expect(Object.keys(preview.file).sort()).toEqual(["format", "generatedAt", "grades", "items", "student"]);
    expect(Object.keys(preview.file.student).sort()).toEqual(["birthDate", "name"]);
    preview.file.items.forEach((i) => expect(Object.keys(i).sort()).toEqual(["area", "date", "id", "kind", "text"]));
    if (child.cpf) expect(text).not.toContain(child.cpf);
    expect(text).not.toContain(child.guardianName);
    // "atenção" nunca aparece com esse nome
    expect(text).not.toMatch(/aten[çc][ãa]o|Pede mais apoio/i);
  });

  it("só entra o que a escola já liberou para a família", () => {
    const { db, child, a } = prepared();
    const panel = familyPanel(db, a, child.id, NOW);
    const preview = trajectoryPreview(db, a, child.id, NOW);
    const moments = preview.file.items.filter((i) => i.kind === "momento");
    expect(moments.length + preview.withheld).toBeLessThanOrEqual(panel.news.length + panel.summaries.length);
    moments.forEach((m) => expect(panel.news.some((n) => `mom-${n.id}` === m.id)).toBe(true));
    preview.file.items.filter((i) => i.kind === "resumo").forEach((m) => expect(panel.summaries.some((s) => `res-${s.id}` === m.id)).toBe(true));
  });

  it("limpeza de texto e retenção de saúde", () => {
    const db = buildSeed();
    const st = db.students[0]!;
    const mate = db.students.find((s) => s.name.split(" ")[0] !== st.name.split(" ")[0])!;
    const prof = db.teachers.find((t) => t.role === "professora")!;
    expect(scrubText(db, st.id, `A professora ${prof.name} elogiou.`)).toBe("a professora elogiou.");
    expect(scrubText(db, st.id, `Brincou com ${mate.name}.`)).toBe("Brincou com colega.");
    expect(scrubText(db, st.id, `${st.name.split(" ")[0]} leu sozinho.`)).toBe(`${st.name.split(" ")[0]} leu sozinho.`);
    expect(mentionsHealth("Foi à psicóloga na terça")).toBe(true);
    expect(mentionsHealth("Segue em acompanhamento")).toBe(true);
    expect(mentionsHealth("Montou a torre e contou as peças")).toBe(false);
    expect(mentionsHealth("Pediu para repetir a brincadeira")).toBe(false);
  });

  it("a família tira itens e liga ou desliga as notas", () => {
    const db = buildSeed();
    const fam = family2(db);
    const preview = trajectoryPreview(db, { personId: fam.id }, FORMER_STUDENT_ID, NOW);
    expect(preview.former).toBe(true);
    expect(preview.file.grades).not.toBeNull();
    const cut = applyChoices(preview.file, { includeGrades: false, removedIds: [preview.file.items[0]!.id] });
    expect(cut.grades).toBeNull();
    expect(cut.items).toHaveLength(preview.file.items.length - 1);
  });

  it("a família continua vendo a trajetória do filho que saiu, sem mudar a contagem dos irmãos", () => {
    const db = buildSeed();
    const fam = family2(db);
    expect(fam.children).toHaveLength(2);
    expect(familyFormerStudents(db, { personId: fam.id })).toHaveLength(1);
    expect(familyFormerStudents(db, { personId: family1(db).id })).toEqual([]);
    expect(db.students.some((s) => s.id === FORMER_STUDENT_ID)).toBe(false);
    expect(() => trajectoryPreview(db, { personId: family1(db).id }, FORMER_STUDENT_ID, NOW)).toThrow();
  });

  it("código de 12 caracteres, 7 dias e uso único, com cancelar", () => {
    const db = buildSeed();
    const a = { personId: family2(db).id };
    const choices = { includeGrades: true, removedIds: [] };
    const code = generateCode(db, a, FORMER_STUDENT_ID, choices, NOW);
    expect(code.code).toMatch(/^[A-Z2-9]{12}$/);
    expect(code.code).toHaveLength(CODE_LENGTH);
    expect(activeCode(db, a, FORMER_STUDENT_ID, days(6))?.code).toBe(code.code);
    expect(activeCode(db, a, FORMER_STUDENT_ID, days(8))).toBeNull();
    // escola nova
    expect(() => redeemCode(db, { role: "professora", name: "P" }, ARRIVING_STUDENT_ID, code.code, NOW)).toThrow(TRAJ_MSG.schoolOnly);
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, "AAAA-BBBB-CCCC", NOW)).toThrow(TRAJ_MSG.notFound);
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, code.code, days(8))).toThrow(TRAJ_MSG.expired);
    redeemCode(db, COORD, ARRIVING_STUDENT_ID, code.code.toLowerCase().replace(/(.{4})/g, "$1 "), days(2));
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, code.code, days(2))).toThrow(TRAJ_MSG.used);
    expect(activeCode(db, a, FORMER_STUDENT_ID, days(2))).toBeNull();
    // um código novo cancela o anterior; cancelado não vale
    const one = generateCode(db, a, FORMER_STUDENT_ID, choices, NOW);
    const two = generateCode(db, a, FORMER_STUDENT_ID, choices, NOW);
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, one.code, NOW)).toThrow(TRAJ_MSG.cancelled);
    cancelCode(db, a, two.code, NOW);
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, two.code, NOW)).toThrow(TRAJ_MSG.cancelled);
    expect(() => generateCode(db, { personId: family1(db).id }, FORMER_STUDENT_ID, choices, NOW)).toThrow();
  });

  it("o código de exemplo funciona uma vez no aluno recém-chegado e a trajetória anterior fica fora dos registros", () => {
    const db = buildSeed();
    const records = db.records.length;
    redeemCode(db, DIR, ARRIVING_STUDENT_ID, EXAMPLE_CODE, NOW);
    expect(() => redeemCode(db, DIR, ARRIVING_STUDENT_ID, EXAMPLE_CODE, NOW)).toThrow(TRAJ_MSG.used);
    expect(db.records).toHaveLength(records);
    expect(db.monthTracks.some((m) => m.studentId === ARRIVING_STUDENT_ID)).toBe(false);
    expect(receivedTrajectoryOf(db, "direcao", ARRIVING_STUDENT_ID)!.file.items.length).toBeGreaterThan(5);
    expect(receivedTrajectoryOf(db, "psicologa", ARRIVING_STUDENT_ID)).toBeNull();
    expect(receivedTrajectoryOf(db, "responsavel", ARRIVING_STUDENT_ID)).toBeNull();
    expect(getReceivedTrajectory(ARRIVING_STUDENT_ID, { db, role: "professora", currentTeacherId: "prof-2" } as never)).toBeNull();
    // painéis e sugestões não leem a trajetória recebida
    for (const f of ["src/data/paineis.ts", "src/data/sugestoes.ts", "src/data/evolucao.ts", "src/data/portal.ts"]) expect(readFileSync(f, "utf8")).not.toContain("receivedTrajectories");
  });

  it("\"Restaurar dados\" volta ao começo: sem importações, com o código de exemplo novo", () => {
    const db = buildSeed();
    expect(db.importRuns).toEqual([]);
    expect(db.receivedTrajectories).toEqual([]);
    expect(db.trajectoryCodes.map((c) => c.code)).toEqual([EXAMPLE_CODE]);
    expect(onlyDigits(db.students.find((s) => s.id === ARRIVING_STUDENT_ID)!.enrollment)).toBe("20260999");
  });
});


describe("Privacidade e consistência adicionais", () => {
  it("o perfil em uso manda: professora com outro perfil da direção não abre cadastro", () => {
    const db = buildSeed();
    const all = db.people.find((p) => p.email === "todos@demo.kuida")!;
    expect(canSeeRegistry({db,role:"professora",currentTeacherId:all.id,session:{personId:all.id,role:"professora"}})).toBe(false);
    expect(canSeeRegistry({db,role:"direcao",currentTeacherId:all.id,session:{personId:all.id,role:"direcao"}})).toBe(true);
  });
  it("repetir a geração não repete o código nem fica preso, mesmo com sorteio igual", () => {
    const db=buildSeed(); const a={personId:family2(db).id}; const choice={includeGrades:false,removedIds:[]};
    const one=generateCode(db,a,FORMER_STUDENT_ID,choice,NOW,()=>0.5);
    const two=generateCode(db,a,FORMER_STUDENT_ID,choice,NOW,()=>0.5);
    expect(one.code).not.toBe(two.code); expect(one.cancelledAt).toBeTruthy(); expect(two.code).toHaveLength(12);
  });
  it("nome sem acento também é retirado; saúde é retida mesmo se um nome for mascarado", () => {
    const db=buildSeed(); const st=db.students[0]!; const prof=db.teachers.find((t)=>t.role==="professora")!;
    prof.name="Débora Gonçalves";
    const text=scrubText(db,st.id,"A professora Debora Goncalves acompanhou a atividade.");
    expect(text).toBe("a professora acompanhou a atividade.");
    expect(mentionsHealth("A psicóloga Débora acompanhou a atividade")).toBe(true);
  });
  it("nome editado no cadastro também muda na Família da criança", () => {
    const db=buildSeed();const c=db.familyCircles[0]!;
    const reg=studentRegistry(db,DIR,c.studentId); const person=reg.people[0]!;
    updatePerson(db,DIR,person.linkId,{contact:{...emptyContactInput(),name:"Pessoa Corrigida Exemplo"},link:{...person.link,note:""}},NOW);
    expect(c.people.some((p)=>p.name==="Pessoa Corrigida Exemplo")).toBe(true);
    expect(db.contacts.filter((p)=>p.name==="Pessoa Corrigida Exemplo")).toHaveLength(1);
  });
});


describe("Reimportação depois de editar identificadores", () => {
  it("matrícula e nome da pessoa alterados na escola não criam duplicatas", () => {
    const db=buildSeed();const sheet=exampleSheet(db);const mapping=guessMapping(sheet[0]!);
    const load=()=>applyImport(db,DIR,sheet.slice(1),mapping,"planilha","exemplo",NOW);
    load();const st=db.students.find((s)=>s.enrollment==="20267010")!;
    const person=studentRegistry(db,DIR,st.id).people.find((p)=>p.link.academic)!;
    saveStudent(db,DIR,st.id,{...inputOf(db,st.id),enrollment:"MATRICULA-DA-ESCOLA"},NOW);
    updatePerson(db,DIR,person.linkId,{contact:{...emptyContactInput(),name:"Lívia Corrigida",email:"livia.corrigida@exemplo.com"},link:{...person.link,note:""}},NOW);
    const counts=[db.students.length,db.contacts.length,db.studentLinks.length];
    load();expect([db.students.length,db.contacts.length,db.studentLinks.length]).toEqual(counts);
    expect(st.enrollment).toBe("MATRICULA-DA-ESCOLA");expect(db.contacts.find((c)=>c.id===person.contactId)!.name).toBe("Lívia Corrigida");
  });
});


describe("Planilha completa e equipe", () => {
  it("importa endereço da pessoa sem trocar o que foi editado na escola", () => {
    const db=buildSeed(); const st=db.students[0]!; const header=["matricula","pessoa_nome","pessoa_cpf","pessoa_cep","pessoa_logradouro","pessoa_numero","pessoa_cidade","pessoa_uf","relacao"];
    const rows=[[st.enrollment!,"Pessoa Planilha Endereço",fictitiousCpf(903),"13000903","Rua da Importação","93","Campinas","SP","tia"]];
    applyImport(db,DIR,rows,guessMapping(header),"planilha","endereco.csv",NOW);
    const card=studentRegistry(db,DIR,st.id).people.find((p)=>p.contact.name==="Pessoa Planilha Endereço")!;
    expect(card.contact.address).toMatchObject({street:"Rua da Importação",number:"93",cep:"13000903"});
    updatePerson(db,DIR,card.linkId,{contact:{...emptyContactInput(),...card.contact,cpf:card.contact.cpf!,birthDate:"",email:"",whatsapp:"",phone:"",address:{...emptyAddressInput(),...card.contact.address,street:"Rua Alterada na Escola"}},link:{...card.link,note:""}},NOW);
    applyImport(db,DIR,rows,guessMapping(header),"planilha","endereco.csv",NOW);
    expect(db.contacts.find((c)=>c.id===card.contactId)!.address!.street).toBe("Rua Alterada na Escola");
  });
  it("a direção convida psicóloga no lote, com CRP explicitamente fictício", () => {
    const db=buildSeed();const res=sendTeamBatch(db,P_DIR,parseTeamList("Psicóloga Exemplo;psi.exemplo@exemplo.com;19900004444;Psicóloga"),NOW);
    expect(res[0]!.status).toBe("enviado");expect(db.invites[0]!.crp).toBe("06/000000");
  });
});


describe("Modelo e identificadores de importação", () => {
  it("o modelo tem CPFs fictícios válidos", () => {
    const rows=templateRows();const mapping=guessMapping(rows[0]!);
    expect(isValidCpf(rows[1]![mapping.aluno_cpf]!)).toBe(true);
    expect(isValidCpf(rows[1]![mapping.pessoa_cpf]!)).toBe(true);
  });
  it("não troca alunos quando matrícula e CPF apontam para pessoas diferentes", () => {
    const db=buildSeed(); const [one,two]=db.students.filter((s)=>s.cpf); const before=JSON.stringify(db.students);
    const result=applyImport(db,DIR,[[one!.enrollment!,two!.cpf!,"Nome errado"]],guessMapping(["matricula","aluno_cpf","aluno_nome"]),"planilha","conflito.csv",NOW);
    expect(result.problems[0]!.message).toContain("alunos diferentes");expect(JSON.stringify(db.students)).toBe(before);
  });
});
