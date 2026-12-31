import { seedRegistry } from "./cadastro";
import { seedTrajectory } from "./trajetoria";
import { ensureNamesake } from "./audio-turma";
import { emptyOffline } from "./offline";
import { seedPedagogy } from "./pedagogico";
import { seedVoo } from "./voo";
import { buildAcademicSeed } from "./academico";
import { buildCommuteSeed } from "./commute";
import { buildPeopleSeed } from "./pessoas";
import { buildMeetingSeed, nameSchoolParticipants } from "./meetings";
import { DEMO_TODAY, buildTestimonialSeed, syncConcernAlerts } from "./depoimentos";
import { buildFamilyCircleSeed } from "./familia";
import { seedFamilyPortal } from "./portal";
import { SCHOOL_HOURS, buildDailyNoteSeed, noteDemoNow, syncDirectionAlerts } from "./recados";
import { defaultQuestionSettings, defaultSchoolQuestions } from "./rounds";
import {
  MONTHS,
  type Alert_,
  type ChatMessage,
  type Conversation,
  type DB,
  type Discipline,
  type FamilySummary,
  type Klass,
  type MonthTrack,
  type Occurrence,
  type Parecer,
  type Record_,
  type RetentionItem,
  type School,
  type Situation,
  type Student,
  type SupportPlan,
  type Teacher,
  type TrackId,
} from "./types";
import { seedInclusion } from "./inclusao";
import { seedSuggestions } from "./sugestoes";
import { seedDiary, seedFamilyDiary } from "./diario";
import { seedPsy } from "./psico";
import { seedFamilyTips } from "./portal";
import { buildFamilyForm } from "./family-form";
import { PSYCHOLOGIST, SEED_INSTRUMENTS, buildAssessments } from "./seed-assessments";

// Gerador determinístico simples para que a demonstração seja sempre igual.
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
const rand = rng(20261007);
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

const FIRST_F = [
  "Ana Clara","Maria Eduarda","Helena","Alice","Laura","Manuela","Sophia","Isabella","Cecília","Valentina",
  "Beatriz","Lívia","Antonella","Júlia","Mariana","Luiza","Esther","Olívia","Yasmin","Rebeca",
  "Clara","Bianca","Agatha","Melissa","Catarina","Heloísa","Elisa","Aurora","Lorena","Sarah",
];
const FIRST_M = [
  "Miguel","Arthur","Gael","Théo","Heitor","Ravi","Davi","Bernardo","Noah","Gabriel",
  "Samuel","Pedro","Lucas","Benjamin","Matheus","Joaquim","Nicolas","Benício","Enzo","Rafael",
  "Vicente","Caio","Antônio","Felipe","Otávio","Murilo","Bryan","Levi","Tomás","Isaac",
];
const LAST = [
  "Silva","Santos","Oliveira","Souza","Rodrigues","Ferreira","Alves","Pereira","Lima","Gomes",
  "Costa","Ribeiro","Martins","Carvalho","Almeida","Lopes","Soares","Fernandes","Vieira","Barbosa",
  "Rocha","Dias","Nascimento","Andrade","Moreira","Nunes","Marques","Machado","Freitas","Cardoso",
];

const GUARDIAN_F = ["Patrícia","Fernanda","Juliana","Camila","Renata","Simone","Aline","Tatiane","Vanessa","Cristiane","Luciana","Débora"];
const GUARDIAN_M = ["Marcelo","Rodrigo","Fábio","André","Eduardo","Leandro","Thiago","Márcio","Paulo","Diego"];

const CLASS_DEFS: { name: string; stage: Klass["stage"]; ageRange: string }[] = [
  { name: "Infantil 3", stage: "Educação Infantil", ageRange: "3 anos" },
  { name: "Infantil 4", stage: "Educação Infantil", ageRange: "4 anos" },
  { name: "Infantil 5", stage: "Educação Infantil", ageRange: "5 anos" },
  { name: "1º ano", stage: "Ensino Fundamental", ageRange: "6 anos" },
  { name: "2º ano", stage: "Ensino Fundamental", ageRange: "7 anos" },
  { name: "3º ano", stage: "Ensino Fundamental", ageRange: "8 anos" },
];

const TEACHER_NAMES = [
  "Adriana Prado","Beatriz Nogueira","Carla Mendonça","Daniela Rezende",
  "Elisa Tavares","Fabiana Queiroz","Gabriela Assis","Helena Bastos",
];

const DISCIPLINES: Discipline[] = ["Linguagem", "Matemática", "Natureza e Sociedade", "Arte", "Movimento"];

// Fatos observados — sempre factuais, sem rótulo ou diagnóstico.
const FACTS: Record<TrackId, string[]> = {
  aprendizagem: [
    "Recortou sozinho pela primeira vez, seguindo a linha do desenho",
    "Escreveu o próprio nome sem olhar o crachá",
    "Contou até 20 apontando os objetos um a um",
    "Reconheceu as letras do nome em uma palavra nova do mural",
    "Resolveu uma conta de somar usando os dedos e depois sem eles",
    "Leu em voz alta um trecho de três linhas, parando nos pontos",
    "Montou o quebra-cabeça de 24 peças sem pedir ajuda",
    "Explicou para a turma como a planta do canteiro cresceu",
    "Copiou do quadro a frase completa dentro da linha",
    "Pediu para repetir a atividade de massinha para melhorar o resultado",
    "Separou os crachás por letra inicial com acerto em 8 de 10",
    "Perguntou o que significa 'reciclar' e trouxe exemplo de casa",
  ],
  emocional: [
    "Chorou na chegada pela terceira vez na semana",
    "Entrou na sala sozinha, sem precisar do colo",
    "Pediu para ficar perto da professora durante a roda",
    "Falou que estava com saudade da mãe e aceitou o abraço de um colega",
    "Dormiu no descanso sem o paninho, pela primeira vez",
    "Ficou quieto durante a manhã e não quis participar da roda",
    "Comemorou em voz alta quando terminou a atividade",
    "Chorou ao perder no jogo e depois voltou a jogar",
    "Contou que teve pesadelo e pediu para desenhar sobre isso",
    "Chegou sorrindo e foi direto para a brincadeira",
  ],
  comportamental: [
    "Guardou os brinquedos antes de ser chamado",
    "Levantou da cadeira várias vezes durante a atividade de escrita",
    "Esperou a vez de falar na roda nas duas rodadas",
    "Jogou o material no chão quando a atividade acabou",
    "Cumpriu o combinado de lavar as mãos antes do lanche sem lembrar",
    "Saiu da fila duas vezes no caminho do parque",
    "Avisou a professora quando precisou ir ao banheiro",
    "Terminou a tarefa no tempo combinado",
    "Interrompeu a leitura três vezes para contar algo de casa",
  ],
  social: [
    "Empurrou um colega no parque; conversei com os dois",
    "Convidou um colega novo para brincar de casinha",
    "Dividiu o lanche com quem esqueceu a lancheira",
    "Brincou sozinho durante todo o recreio",
    "Pediu desculpa sem ser pedido depois de uma discussão de brinquedo",
    "Organizou um jogo de pega-pega com cinco colegas",
    "Ficou chateado por não ser escolhido no grupo e procurou a professora",
    "Ajudou um colega a amarrar o tênis",
    "Discutiu por um lugar na roda e aceitou a solução combinada",
  ],
  casa: [
    "A família contou que está dormindo mais cedo nas últimas duas semanas",
    "A mãe relatou que pediu para ler o livro da escola em casa",
    "A família avisou que a avó está hospedada em casa este mês",
    "O pai contou que está comendo melhor no jantar",
    "A família informou mudança de endereço e troca de rota do transporte",
    "A mãe relatou choro na hora de sair para a escola em três manhãs",
    "A família contou que o irmão mais novo nasceu neste mês",
    "A família disse que ele passou a contar o dia da escola no jantar",
  ],
};

const SUMMARY_SNIPPETS: Record<TrackId, Record<Situation, string[]>> = {
  aprendizagem: {
    avancou: ["Mostrou avanço claro em relação ao próprio mês anterior nas propostas de escrita e contagem."],
    estavel: ["Mantém o mesmo ritmo do mês anterior, participando das propostas com apoio pontual."],
    atencao: ["Precisou de mais apoio do que no mês anterior para concluir as atividades propostas."],
  },
  emocional: {
    avancou: ["As chegadas ficaram mais tranquilas ao longo do mês."],
    estavel: ["Segue com o mesmo padrão de acolhimento da chegada e da despedida."],
    atencao: ["Houve mais episódios de choro e busca de colo do que no mês anterior."],
  },
  comportamental: {
    avancou: ["Cumpriu os combinados da rotina com menos lembretes do que antes."],
    estavel: ["Cumpre a maior parte dos combinados com lembretes habituais."],
    atencao: ["Precisou de mais lembretes para seguir a rotina neste mês."],
  },
  social: {
    avancou: ["Ampliou as brincadeiras em grupo e buscou mais colegas."],
    estavel: ["Mantém o mesmo grupo de brincadeira e participa das propostas coletivas."],
    atencao: ["Houve mais conflitos de convivência registrados neste mês."],
  },
  casa: {
    avancou: ["A família relatou mudanças positivas na rotina de casa."],
    estavel: ["A família relata rotina de casa sem alterações."],
    atencao: ["A família relatou mudanças na rotina de casa que merecem acompanhamento."],
  },
};

const SITUATIONS: Situation[] = ["avancou", "estavel", "atencao"];

function dayIn(month: string, day: number) {
  return `${month}-${String(day).padStart(2, "0")}`;
}

export function buildSeed(): DB {
  const school: School = {
    id: "esc-1",
    name: "Escola Girassol",
    city: "Campinas, SP",
    phone: "(19) 3232-1010",
    planName: "PEI",
    // horário da escola: fora dele, mensagens e recados ficam guardados até a próxima janela
    messageWindowStart: SCHOOL_HOURS.start,
    messageWindowEnd: SCHOOL_HOURS.end,
  };

  const teachers: Teacher[] = TEACHER_NAMES.map((name, i) => ({
    id: `prof-${i + 1}`,
    name,
    role: "professora",
  }));
  teachers.push({ id: "coord-1", name: "Marta Figueiredo", role: "coordenacao" });
  teachers.push({ id: "dir-1", name: "Regina Salles", role: "direcao" });
  teachers.push({ id: PSYCHOLOGIST.id, name: PSYCHOLOGIST.name, role: "psicologa" });

  const classes: Klass[] = CLASS_DEFS.map((c, i) => ({
    id: `turma-${i + 1}`,
    name: c.name,
    stage: c.stage,
    ageRange: c.ageRange,
    teacherId: `prof-${i + 1}`,
    assistantTeacherId: i < 2 ? `prof-${7 + i}` : undefined,
  }));

  const usedNames = new Set<string>();
  const students: Student[] = [];
  let sid = 1;
  classes.forEach((k) => {
    const n = int(14, 16);
    for (let i = 0; i < n; i++) {
      let name = "";
      do {
        const first = rand() > 0.5 ? pick(FIRST_F) : pick(FIRST_M);
        name = `${first} ${pick(LAST)} ${pick(LAST)}`;
      } while (usedNames.has(name));
      usedNames.add(name);
      students.push({
        id: `al-${sid++}`,
        name,
        klassId: k.id,
        guardianName: `${rand() > 0.35 ? pick(GUARDIAN_F) : pick(GUARDIAN_M)} ${name.split(" ")[2]}`,
        support: false,
        birthDate: "2020-04-12",
        distanceBand: null,
      });
    }
  });

  // 8 alunos com perfil de apoio, espalhados pelas turmas
  const supportIdx = [3, 12, 24, 37, 45, 58, 66, 79];
  supportIdx.forEach((i) => {
    if (students[i]) students[i].support = true;
  });

  const records: Record_[] = [];
  const monthTracks: MonthTrack[] = [];
  let rid = 1;
  let mtid = 1;

  students.forEach((st, index) => {
    const klass = classes.find((k) => k.id === st.klassId)!;
    // alguns alunos ficam sem registro recente (para gerar alerta e cobertura < 100%)
    const silentInOctober = index % 17 === 0;
    const cryingCase = index % 13 === 0;

    const classIdx = classes.findIndex((k) => k.id === st.klassId);
    // cobertura realista: cresce ao longo dos meses e varia por turma (~60% a 95%)
    const classOffset = [0.04, -0.06, 0.08, -0.02, -0.1, 0.03][classIdx % 6]!;
    MONTHS.forEach((month, mi) => {
      if (month === "2026-10" && silentInOctober) return;
      const target = [0.66, 0.74, 0.82, 0.88][mi]! + classOffset;
      const mates = students.filter((o) => o.klassId === st.klassId);
      const pos = mates.indexOf(st);
      const slot = (pos + mi * 5 + classIdx * 3) % mates.length;
      if (slot >= Math.round(target * mates.length)) return;
      const tracks: TrackId[] = ["aprendizagem", "emocional", "comportamental", "social"];
      if (rand() > 0.45) tracks.push("casa");

      tracks.forEach((track) => {
        const nFacts = track === "aprendizagem" ? int(2, 3) : int(1, 3);
        const facts: string[] = [];
        for (let f = 0; f < nFacts; f++) {
          let text = pick(FACTS[track]);
          if (cryingCase && track === "emocional" && month === "2026-10") {
            text = "Chorou na chegada pela terceira vez na semana";
          }
          if (facts.includes(text)) continue;
          facts.push(text);
          const other =
            track === "social" && text.includes("colega")
              ? students.find((o) => o.klassId === st.klassId && o.id !== st.id)?.id
              : undefined;
          records.push({
            id: `reg-${rid++}`,
            studentId: st.id,
            klassId: st.klassId,
            teacherId: klass.teacherId,
            date: dayIn(month, int(2, 27)),
            text,
            track,
            discipline: track === "aprendizagem" ? pick(DISCIPLINES) : undefined,
            involvesOtherStudentId: other,
            isSupportData: st.support && rand() > 0.7,
            status: "confirmado",
          });
        }

        const situation: Situation =
          cryingCase && track === "emocional" && mi >= 2
            ? "atencao"
            : rand() > 0.72
              ? "avancou"
              : rand() > 0.22
                ? "estavel"
                : "atencao";

        if (track === "aprendizagem") {
          DISCIPLINES.slice(0, 3).forEach((d) => {
            const s = pick(SITUATIONS);
            monthTracks.push({
              id: `mt-${mtid++}`,
              studentId: st.id,
              month,
              track,
              discipline: d,
              summary: SUMMARY_SNIPPETS[track][s][0],
              situation: s,
            });
          });
        } else {
          monthTracks.push({
            id: `mt-${mtid++}`,
            studentId: st.id,
            month,
            track,
            summary: SUMMARY_SNIPPETS[track][situation][0],
            situation,
          });
        }
      });
    });
  });

  // Resumos para as famílias
  const summaries: FamilySummary[] = [];
  students.forEach((st, i) => {
    MONTHS.forEach((month, mi) => {
      const first = st.name.split(" ")[0];
      const text =
        `Olá! Seguem observações de ${first} em ${month === "2026-07" ? "julho" : month === "2026-08" ? "agosto" : month === "2026-09" ? "setembro" : "outubro"}. ` +
        `Nas atividades, participou das propostas da turma e mostrou avanços em relação ao próprio mês anterior. ` +
        `Na convivência, brincou com os colegas e seguiu os combinados da rotina. Qualquer dúvida, estamos à disposição.`;
      const aguardando = mi === MONTHS.length - 1 && i % 4 === 0;
      const read = !aguardando && (i + mi) % 5 !== 0;
      summaries.push({
        id: `res-${st.id}-${month}`,
        studentId: st.id,
        month,
        text,
        status: aguardando ? "aguardando" : "aprovado",
        createdAt: dayIn(month, 28),
        decidedBy: aguardando ? undefined : "Marta Figueiredo",
        sentAt: aguardando ? undefined : dayIn(month, 29),
        readAt: aguardando ? undefined : read ? dayIn(month, 30) : undefined,
        familyReply:
          !aguardando && read && i % 3 === 0
            ? "Obrigada pelo retorno! Em casa também notamos que está mais animado."
            : undefined,
      });
    });
  });

  // Planos de apoio
  const supportPlans: SupportPlan[] = students
    .filter((s) => s.support)
    .map((s) => ({
      studentId: s.id,
      updatedAt: "2026-10-02",
      goals: [
        {
          id: `${s.id}-g1`,
          title: "Participar da roda de conversa por 10 minutos seguidos",
          strategies: [
            "Lugar fixo ao lado da professora",
            "Aviso de 2 minutos antes da troca de atividade",
            "Objeto de apoio nas mãos durante a roda",
          ],
          progress: MONTHS.map((m, i) => ({
            month: m,
            situation: (i === 0 ? "atencao" : i < 3 ? "estavel" : "avancou") as Situation,
            note:
              i === 0
                ? "Permaneceu cerca de 3 minutos na roda"
                : i < 3
                  ? "Permaneceu entre 5 e 7 minutos"
                  : "Permaneceu os 10 minutos em 4 dias da semana",
          })),
        },
        {
          id: `${s.id}-g2`,
          title: "Pedir ajuda com palavras quando não conseguir realizar a tarefa",
          strategies: ["Cartão com a frase 'preciso de ajuda'", "Combinado revisado toda segunda-feira"],
          progress: MONTHS.map((m, i) => ({
            month: m,
            situation: (i < 2 ? "atencao" : "estavel") as Situation,
            note: i < 2 ? "Usou o cartão uma vez na semana" : "Pediu ajuda falando, sem o cartão, em 3 ocasiões",
          })),
        },
      ],
    }));

  const occurrences: Occurrence[] = students
    .filter((_, i) => i % 11 === 0)
    .map((s, i) => ({
      id: `oc-${i + 1}`,
      studentId: s.id,
      date: dayIn("2026-09", int(3, 25)),
      title: "Conflito no parque",
      description:
        "Houve disputa por um brinquedo no parque. Conversei com as crianças envolvidas separadamente e retomamos o combinado de pedir a vez.",
      registeredBy: "Marta Figueiredo",
    }));

  const pareceres: Parecer[] = students.map((s) => {
    const first = s.name.split(" ")[0];
    return {
      studentId: s.id,
      period: "Julho a outubro de 2026",
      text:
        `${first} participou das propostas da turma ao longo do período. ` +
        `Nas atividades de linguagem e matemática, avançou em relação ao próprio desempenho anterior, concluindo as tarefas com apoio pontual da professora. ` +
        `Na convivência, brincou com diferentes colegas e, nos momentos de conflito, aceitou retomar os combinados. ` +
        `Nas chegadas, demonstrou crescente autonomia na separação da família. ` +
        `Seguimos acompanhando o percurso com registros diários da professora.`,
    };
  });

  // Alertas por regras simples e visíveis
  const alerts: Alert_[] = [];
  let aid = 1;
  students.forEach((st, i) => {
    if (i % 13 === 0) {
      alerts.push({
        id: `alt-${aid++}`,
        studentId: st.id,
        rule: "choro_chegada",
        reason: "3 registros de choro na chegada nos últimos 7 dias (06/10, 08/10 e 09/10).",
        suggestedAction: "Combinar com a família uma despedida curta e avisar a professora na portaria.",
        createdAt: "2026-10-09",
        status: "aberto",
      });
    }
    if (i % 17 === 0) {
      alerts.push({
        id: `alt-${aid++}`,
        studentId: st.id,
        rule: "sem_registro",
        reason: "Nenhum registro da professora nas últimas 3 semanas.",
        suggestedAction: "Pedir à professora um relato por áudio sobre o aluno nesta semana.",
        createdAt: "2026-10-05",
        status: "aberto",
      });
    }
    if (i % 19 === 0) {
      alerts.push({
        id: `alt-${aid++}`,
        studentId: st.id,
        rule: "familia_sem_leitura",
        reason: "A família não abriu os 3 últimos resumos enviados.",
        suggestedAction: "Ligar para a família e confirmar o número que recebe as mensagens.",
        createdAt: "2026-10-03",
        status: "aberto",
      });
    }
    if (i % 29 === 0) {
      alerts.push({
        id: `alt-${aid++}`,
        studentId: st.id,
        rule: "conflito_repetido",
        reason: "2 registros de conflito no parque na mesma semana (07/10 e 09/10).",
        suggestedAction: "Planejar com a professora uma mediação de brincadeira em grupo pequeno.",
        createdAt: "2026-10-09",
        status: "encerrado",
        resolution: {
          note: "Conversei com a família e combinamos mediação nas brincadeiras do parque por duas semanas.",
          by: "Marta Figueiredo",
          at: "2026-10-10",
        },
      });
    }
  });

  const retention: RetentionItem[] = students
    .filter((_, i) => i % 15 === 0)
    .map((s, i) => ({
      id: `ret-${i + 1}`,
      studentId: s.id,
      signals: [
        "Família parou de abrir os resumos: não abriu os 2 últimos resumos mensais",
        "Alertas emocionais: choro na chegada aumentou em outubro",
        "Queda na aprendizagem: duas disciplinas passaram de Estável para Atenção",
        "Ocorrência registrada em setembro",
        "Faltas: 6 faltas nas últimas 4 semanas",
      ].filter((_, k) => k === 0 || (k + i) % 2 === 0 || k === 4 - (i % 3)),
      suggestedAction:
        "Coordenação liga para a família esta semana para ouvir como está sendo o ano e oferecer um encontro presencial.",
      status: i % 3 === 0 ? "acompanhando" : "atencao",
    }));

  const conversations: Conversation[] = students.slice(0, 12).map((s, i) => {
    const first = s.name.split(" ")[0];
    const msgs: ChatMessage[] = [
      {
        id: `m-${i}-1`,
        from: "assistente",
        text: `Olá! Sou o assistente virtual da Escola Girassol. Envio as observações da professora sobre ${first} e aviso a coordenação quando precisar de uma pessoa.`,
        at: "2026-10-01 17:10",
      },
      {
        id: `m-${i}-2`,
        from: "assistente",
        text: `Resumo de setembro de ${first}: participou das propostas da turma e avançou nas atividades de escrita em relação ao mês anterior. Nas brincadeiras, interagiu com os colegas e seguiu os combinados.`,
        at: "2026-10-01 17:11",
      },
      {
        id: `m-${i}-3`,
        from: "familia",
        text: i % 2 === 0 ? "Que bom! Em casa está contando sobre a escola no jantar." : "Obrigada. Gostaria de conversar com a coordenação sobre a adaptação.",
        at: "2026-10-01 19:40",
      },
      {
        id: `m-${i}-4`,
        from: "assistente",
        text:
          i % 2 === 0
            ? "Obrigado pelo retorno! Vou registrar sua observação na trilha Casa para a professora."
            : "Combinado. Já encaminhei seu pedido para a coordenação, que entra em contato no horário de atendimento.",
        at: "2026-10-01 19:42",
      },
    ];
    return { id: `conv-${i + 1}`, studentId: s.id, messages: msgs, escalated: i % 2 !== 0 };
  });

  const meetingSeed = buildMeetingSeed(students, classes);
  // faixas de distância e chamada: gerador próprio, para não alterar o restante dos dados fictícios
  const commute = buildCommuteSeed(students);
  students.forEach((st) => {
    st.distanceBand = commute.bands[st.id] ?? null;
  });
  nameSchoolParticipants({ ...meetingSeed, teachers });

  const db: DB = {
    testimonials: buildTestimonialSeed(students, teachers, classes),
    dailyNotes: buildDailyNoteSeed(students, teachers, classes),
    familyCircles: buildFamilyCircleSeed(students, classes, teachers.find((t) => t.role === "direcao")?.name),
    attendance: commute.marks,
    ...buildAcademicSeed(students, classes),
    school,
    teachers,
    classes,
    students,
    records,
    monthTracks,
    summaries,
    supportPlans,
    occurrences,
    pareceres,
    alerts,
    retention,
    conversations,
    psychologist: PSYCHOLOGIST,
    instruments: SEED_INSTRUMENTS.map((i) => ({ ...i })),
    assessments: buildAssessments(students),
    familyForm: buildFamilyForm(students, classes),
    questionSettings: defaultQuestionSettings(),
    schoolQuestions: defaultSchoolQuestions(),
    audioSubmissions: [],
    ...meetingSeed,
    inclusionPlans: [],
    healthCares: [],
    legalChecklist: [],
    weeklySuggestions: [],
    diarySettings: [],
    diaryEntries: [],
    psyEvaluations: [],
    psyFollowUps: [],
    watchLists: [],
    classAudios: [],
    classAudioDoubts: [],
    restrictedCases: [],
    descriptiveReports: [],
    miniStories: [],
    productions: [],
    imageConsents: [],
    offline: emptyOffline(),
    supportTickets: [],
    contacts: [],
    studentLinks: [],
    importRuns: [],
    trajectoryCodes: [],
    receivedTrajectories: [],
    formerStudents: [],
    voo: { settings: { klassIds: [], channels: { checkin: true, desabafo: true, pergunta: true, enquete: true, conversa: true, relato: true, leitura: true, socorro: true }, themes: { emocoes: { role: "psicologa", hours: 24 }, convivencia: { role: "coordenacao", hours: 24 }, estudos: { role: "coordenacao", hours: 24 }, casa: { role: "psicologa", hours: 24 }, seguranca: { role: "psicologa", hours: 24 } }, tone: "proximo", orangeRoles: ["psicologa", "coordenacao"], onCall: { name: "", phone: "" }, retentionMonths: 12 }, consents: [], checkins: [], messages: [], polls: [], talkRequests: [], reports: [], cases: [] },
    people: [],
    invites: [],
    familyAccess: [],
    permissionOverrides: [],
    permissionLog: [],
    accessLog: [
      { id: "log-1", at: "2026-10-03 09:12", by: PSYCHOLOGIST.name, role: "psicologa", what: "Abriu a avaliação av-3" },
      { id: "log-2", at: "2026-10-06 14:30", by: "Marta Figueiredo", role: "coordenacao", what: "Solicitou a avaliação av-1" },
    ],
  };
  // preocupação da família sem resposta há mais de 2 dias úteis vira alerta
  const [y, m, d] = DEMO_TODAY.split("-").map(Number);
  syncConcernAlerts(db, new Date(y!, m! - 1, d!, 9, 0));
  // recado do dia com suspeita de violência vira alerta só para a direção
  syncDirectionAlerts(db, noteDemoNow());
  // contas de demonstração: uma pessoa pode ter vários perfis e também ser família
  db.people = buildPeopleSeed(db);
  // portal da família: o que já foi liberado para as três contas de responsável
  seedFamilyPortal(db);
  // inclusão e cuidados: planos de inclusão, cuidados de saúde e checklist legal da escola
  seedInclusion(db);
  // sugestão semanal: propostas fictícias da semana atual e da anterior, em duas turmas
  seedSuggestions(db);
  // diário do dia: 3 alunos com o diário ligado e a semana preenchida
  seedDiary(db);
  // diário do dia: todas as crianças das contas de família, no integral e no horário normal
  seedFamilyDiary(db);
  // psicóloga: 4 avaliações resumidas e 2 sugestões de acompanhamento
  seedPsy(db);
  // dicas "Como ajudar em casa" na novidade mais recente de cada filho das contas de família
  seedFamilyTips(db);
  // áudio da turma: a turma do exemplo precisa de duas crianças com o mesmo primeiro nome
  ensureNamesake(db);
  // pedagógico: autorização de imagem, produções, mini-história e parecer com origem de exemplo
  seedPedagogy(db);
  // cadastro: uma ficha por pessoa ligada ao aluno; o nome do responsável nas outras telas vem daqui
  seedRegistry(db);
  // trajetória: um filho que já saiu da escola e um aluno recém-chegado com código de exemplo
  seedTrajectory(db, DEMO_TODAY);
  // Kuida Voo: turma da 1ª série do médio, conta do aluno e exemplos do Pouso (sem conteúdo de autolesão)
  seedVoo(db, DEMO_TODAY);
  return db;
}
