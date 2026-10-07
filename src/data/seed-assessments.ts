import type { Assessment, Instrument, Psychologist, ReportKey, Student } from "./types";

export const PSYCHOLOGIST: Psychologist = {
  id: "psi-1",
  name: "Lívia Andrade",
  crp: "CRP 06/000000 (fictício)",
};

const I = (id: string, name: string, publisher: string, domain: Instrument["domain"], ageRange: string, checked?: string): Instrument => ({
  id, name, publisher, domain, ageRange, satepsiCheckedAt: checked,
});

/** Apenas NOMES de instrumentos — nenhum conteúdo de teste. */
export const SEED_INSTRUMENTS: Instrument[] = [
  I("ins-1", "WISC-IV", "Pearson", "Funcionamento cognitivo", "6 a 16 anos", "2026-08-12"),
  I("ins-2", "WASI", "Pearson", "Funcionamento cognitivo", "6 a 89 anos", "2026-08-12"),
  I("ins-3", "SON-R 2½-7", "Hogrefe", "Funcionamento cognitivo", "2½ a 7 anos", "2026-08-12"),
  I("ins-4", "Colúmbia", "Pearson", "Funcionamento cognitivo", "3 a 9 anos", "2026-08-12"),
  I("ins-5", "d2-R", "Hogrefe", "Atenção e funções executivas", "9 a 60 anos"),
  I("ins-6", "FDT", "Hogrefe", "Atenção e funções executivas", "6 anos em diante", "2026-08-12"),
  I("ins-7", "BPA-2", "Vetor", "Atenção e funções executivas", "6 anos em diante", "2026-08-12"),
  I("ins-8", "RAVLT", "Vetor", "Memória", "6 anos em diante"),
  I("ins-9", "Figuras Complexas de Rey", "Pearson", "Memória", "4 anos em diante", "2026-08-12"),
  I("ins-10", "PROLEC", "Pearson", "Linguagem", "6 a 10 anos", "2026-08-12"),
  I("ins-11", "TDE-II", "Vetor", "Aprendizagem e desempenho acadêmico", "6 a 15 anos", "2026-08-12"),
  I("ins-12", "CBCL", "ASEBA", "Aspectos emocionais e comportamentais", "1½ a 18 anos"),
  I("ins-13", "SNAP-IV", "Domínio público", "Aspectos emocionais e comportamentais", "6 a 18 anos"),
  I("ins-14", "HTP", "Vetor", "Projetivos", "8 anos em diante", "2026-08-12"),
  I("ins-15", "Bayley-III", "Pearson", "Desenvolvimento", "1 a 42 meses"),
  I("ins-16", "Denver II", "Denver Developmental Materials", "Desenvolvimento", "0 a 6 anos"),
];

const emptyReport = (): Record<ReportKey, string> => ({
  identificacao: "",
  demanda: "",
  procedimento: "",
  analise: "",
  conclusao: "",
  referencias: "",
});

export function buildAssessments(students: Student[]): Assessment[] {
  const st = (i: number) => students[i % students.length]!;
  const base = (i: number, partial: Partial<Assessment>): Assessment => ({
    id: `av-${i + 1}`,
    studentId: st(i * 11 + 3).id,
    status: "solicitada",
    complaintSummary: "",
    complaint: "",
    referredBy: "Coordenação",
    requestedBy: "Marta Figueiredo",
    requestedAt: "2026-09-01",
    updatedAt: "2026-09-01",
    hypotheses: "",
    battery: [],
    sessions: [],
    results: [],
    report: emptyReport(),
    recommendations: { text: "", shared: false },
    ...partial,
  });

  return [
    base(0, {
      status: "solicitada",
      complaintSummary: "Dificuldade para permanecer nas atividades",
      complaint: "Professora observa que a criança levanta com frequência durante as propostas e interrompe os colegas.",
      requestedAt: "2026-10-06",
      updatedAt: "2026-10-06",
    }),
    base(1, {
      status: "aguardando_autorizacao",
      complaintSummary: "Trocas de letras na escrita",
      complaint: "Trocas frequentes de letras na escrita espontânea, observadas desde agosto.",
      referredBy: "Professora da turma",
      requestedAt: "2026-09-22",
      updatedAt: "2026-09-29",
      hypotheses: "Investigar aspectos de linguagem escrita e consciência fonológica.",
    }),
    base(2, {
      status: "em_andamento",
      complaintSummary: "Retraimento nas interações",
      complaint: "Pouca interação com colegas no parque e choro na chegada em setembro.",
      referredBy: "Família",
      requestedAt: "2026-09-05",
      updatedAt: "2026-10-03",
      hypotheses: "Aspectos emocionais ligados à adaptação; descartar dificuldades de comunicação.",
      authorization: { date: "2026-09-10", guardian: "Responsável legal", termFile: "termo-autorizacao-av3.pdf" },
      battery: [
        { instrumentId: "ins-12", justification: "Levantar percepção da família sobre comportamento e emoções." },
        { instrumentId: "ins-14", justification: "Complementar a compreensão dos aspectos emocionais." },
      ],
      sessions: [
        { id: "ses-1", date: "2026-09-24", durationMin: 50, instrumentIds: ["ins-12"], observations: "Chegou tímida, ficou mais à vontade após 10 minutos.", attachments: [], done: true },
        { id: "ses-2", date: "2026-10-14", instrumentIds: ["ins-14"], observations: "", attachments: [], done: false },
      ],
    }),
    base(3, {
      status: "devolutiva_pendente",
      complaintSummary: "Dificuldade em matemática",
      complaint: "Dificuldade persistente em contagem e resolução de problemas simples.",
      requestedAt: "2026-08-10",
      updatedAt: "2026-09-30",
      hypotheses: "Investigar desempenho acadêmico e atenção.",
      authorization: { date: "2026-08-14", guardian: "Responsável legal", termFile: "termo-autorizacao-av4.pdf" },
      battery: [
        { instrumentId: "ins-11", justification: "Mapear desempenho acadêmico relacionado à queixa." },
        { instrumentId: "ins-7", justification: "Verificar se a atenção contribui para a dificuldade." },
      ],
      sessions: [
        { id: "ses-3", date: "2026-08-28", durationMin: 45, instrumentIds: ["ins-11"], observations: "Colaborativo, pediu pausa uma vez.", attachments: ["folha-resposta-foto.jpg"], done: true },
        { id: "ses-4", date: "2026-09-11", durationMin: 40, instrumentIds: ["ins-7"], observations: "Manteve o foco durante toda a sessão.", attachments: [], done: true },
      ],
      results: [
        { id: "res-1", instrumentId: "ins-11", indexName: "Aritmética", value: "(registrado pela psicóloga)", classification: "(registrado pela psicóloga)", note: "" },
      ],
    }),
    base(4, {
      status: "concluida",
      complaintSummary: "Agitação e dificuldade de espera",
      complaint: "Dificuldade de esperar a vez e seguir combinados em atividades longas.",
      requestedAt: "2026-07-08",
      updatedAt: "2026-09-18",
      hypotheses: "Investigar atenção e funções executivas.",
      authorization: { date: "2026-07-12", guardian: "Responsável legal", termFile: "termo-autorizacao-av5.pdf" },
      battery: [{ instrumentId: "ins-6", justification: "Avaliar funções executivas ligadas à queixa." }],
      sessions: [
        { id: "ses-5", date: "2026-07-25", durationMin: 45, instrumentIds: ["ins-6"], observations: "Engajado, respondeu bem a pausas curtas.", attachments: [], done: true },
      ],
      feedback: { date: "2026-09-15", participants: "Mãe, pai e psicóloga escolar" },
      recommendations: {
        shared: true,
        text: "Dividir atividades longas em etapas curtas, com combinados visuais na mesa. Oferecer pequenas responsabilidades na rotina (como distribuir materiais). Avisar com antecedência as transições entre atividades.",
      },
    }),
    base(5, {
      status: "concluida",
      complaintSummary: "Leitura lenta",
      complaint: "Leitura silabada e lenta em relação à turma.",
      referredBy: "Professora da turma",
      requestedAt: "2026-07-15",
      updatedAt: "2026-09-25",
      hypotheses: "Investigar processos de leitura.",
      authorization: { date: "2026-07-20", guardian: "Responsável legal", termFile: "termo-autorizacao-av6.pdf" },
      battery: [{ instrumentId: "ins-10", justification: "Mapear processos de leitura relacionados à queixa." }],
      sessions: [
        { id: "ses-6", date: "2026-08-05", durationMin: 50, instrumentIds: ["ins-10"], observations: "Persistente, demonstrou cansaço ao final.", attachments: [], done: true },
      ],
      feedback: { date: "2026-09-22", participants: "Avó e psicóloga escolar" },
      recommendations: {
        shared: true,
        text: "Oferecer textos curtos com letra ampliada e mais tempo para leitura. Valorizar a leitura em voz alta em pequenos grupos, sem exposição. Usar apoio de imagens nas propostas escritas.",
      },
    }),
  ];
}
