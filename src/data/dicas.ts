// Dicas para a família ("Como ajudar em casa") — biblioteca fixa e regras puras.
// Cada dica tem área, faixa de idade, texto curto e a fonte com link. O Kuida só SUGERE
// dicas quando a coordenação libera um registro para a família; quem escolhe é a pessoa.
// Banco real: tabela `dicas_familia` (somente leitura) e `registro_liberacoes.dicas`.
import type { RecordTrack } from "./types";

export type TipArea = "aprendizagem" | "emocional" | "social" | "rotina" | "comportamento";

export const TIP_AREAS: TipArea[] = ["aprendizagem", "emocional", "social", "rotina", "comportamento"];

export const TIP_AREA_LABEL: Record<TipArea, string> = {
  aprendizagem: "Aprendizagem",
  emocional: "Emocional",
  social: "Social",
  rotina: "Rotina",
  comportamento: "Comportamento",
};

export interface FamilyTip {
  id: string;
  area: TipArea;
  /** idade em anos completos; sem limite = todas as idades */
  ageMin?: number;
  ageMax?: number;
  title: string;
  how: string;
  source: string;
  url: string;
}

const SBP_LIVRO = "https://www.sbp.com.br/fileadmin/user_upload/2015/10/LY357-15FIS_CampanhaPrescrevaumLivroItauCrianca_LIVRO_19x23_V11.pdf";
const HARVARD = "https://developingchild.harvard.edu/resource-guides/guide-serve-and-return";
const CDC_6_8 = "https://www.cdc.gov/child-development/positive-parenting-tips/middle-childhood-6-8-years.html";
const CDC_3_5 = "https://www.cdc.gov/child-development/positive-parenting-tips/preschooler-3-5-years.html";
const UNICEF_0_5 = "https://www.unicef.org/asia-pacific/place-for-parents/positive-parenting-ages-0-5";
const UNICEF_6_10 = "https://www.unicef.org/asia-pacific/place-for-parents/positive-parenting-tips-6-10";
const UNICEF_TALK = "https://www.unicef.org/parenting/child-care/lets-talk-parenting";
const NCPI = "https://ncpi.org.br/wp-content/uploads/2024/08/A-importancia-dos-vinculos-familiares-na-primeira-infancia.pdf";
const SBP_SONO = "https://www.sbp.com.br/fileadmin/user_upload/23196c-DC_Higiene_do_Sono_-_Atualizacao_2021.pdf";
const SBP_TELAS = "https://www.sbp.com.br/pediatria-para-familias/medicina-do-adolescente/10-questoes-para-o-uso-saudavel-da-internet-para-criancas-adolescentes-e-familias";
const CDC_ESSENTIALS = "https://www.cdc.gov/parenting-toddlers/";

export const FAMILY_TIPS: FamilyTip[] = [
  // Aprendizagem
  { id: "dica-ler-junto", area: "aprendizagem", title: "Ler junto todos os dias",
    how: "Separe alguns minutos por dia para ler com a criança, no colo ou lado a lado. Deixe que ela escolha o livro, vire as páginas e conte a história do jeito dela.",
    source: "Sociedade Brasileira de Pediatria, campanha Receite um Livro (2015)", url: SBP_LIVRO },
  { id: "dica-vai-e-volta", area: "aprendizagem", title: "Conversa de vai e volta",
    how: "Quando a criança apontar, perguntar ou mostrar algo, responda com atenção e devolva a vez para ela. Esse vai e volta, repetido no dia a dia, ajuda a aprender.",
    source: "Harvard Center on the Developing Child, Serve and Return", url: HARVARD },
  { id: "dica-esforco", area: "aprendizagem", ageMin: 6, ageMax: 10, title: "Valorizar o esforço e as pequenas conquistas",
    how: "Comente o que a criança fez para chegar lá (\"você tentou de novo\", \"você treinou\"), e não só o resultado. Reconheça cada pequeno avanço.",
    source: "CDC, Positive Parenting Tips: Middle Childhood (6–8 anos)", url: CDC_6_8 },
  { id: "dica-livros-a-mao", area: "aprendizagem", ageMin: 0, ageMax: 5, title: "Livros à mão e passeios à biblioteca",
    how: "Deixe livros em um lugar que a criança alcance sozinha e, quando der, visitem juntos uma biblioteca ou livraria para ela escolher.",
    source: "CDC, Positive Parenting Tips: Preschoolers (3–5 anos)", url: CDC_3_5 },
  // Emocional
  { id: "dica-birra", area: "emocional", ageMin: 0, ageMax: 5, title: "Calma na hora da birra",
    how: "Fique por perto, respire e fale baixo. Dê nome ao que ela sente (\"você ficou brava\") e espere a calma voltar antes de conversar.",
    source: "UNICEF, Positive parenting: ages 0–5", url: UNICEF_0_5 },
  { id: "dica-sentimentos-fortes", area: "emocional", ageMin: 6, ageMax: 10, title: "Ensinar jeitos de lidar com sentimentos fortes",
    how: "Combinem juntos o que ajuda quando a raiva ou a tristeza chegam: respirar fundo, pedir um tempo, desenhar, conversar depois.",
    source: "UNICEF, Positive parenting tips: ages 6–10", url: UNICEF_6_10 },
  { id: "dica-minutos-so-de-voces", area: "emocional", title: "Alguns minutos só de vocês",
    how: "Reserve alguns minutos por dia só para a criança, sem celular e sem pressa. Deixe que ela escolha a brincadeira ou o assunto.",
    source: "UNICEF, Let's talk parenting", url: UNICEF_TALK },
  { id: "dica-vinculo", area: "emocional", title: "Vínculo seguro em casa",
    how: "Carinho, escuta e previsibilidade (saber o que vem depois) fazem a criança se sentir segura para explorar e aprender.",
    source: "Núcleo Ciência Pela Infância, A importância dos vínculos familiares na primeira infância", url: NCPI },
  // Social
  { id: "dica-escolhas-simples", area: "social", ageMin: 0, ageMax: 5, title: "Escolhas simples e brincadeiras com outras crianças",
    how: "Ofereça duas opções (\"a blusa azul ou a verde?\") e crie momentos para brincar com outras crianças, ajudando a esperar a vez e a dividir.",
    source: "CDC, Positive Parenting Tips: Preschoolers (3–5 anos)", url: CDC_3_5 },
  { id: "dica-desentendimentos", area: "social", ageMin: 6, ageMax: 10, title: "Ajudar a resolver desentendimentos",
    how: "Ouça a versão da criança, ajude a pensar em como o outro se sentiu e conversem sobre o que ela pode fazer na próxima vez.",
    source: "CDC, Positive Parenting Tips: Middle Childhood (6–8 anos)", url: CDC_6_8 },
  { id: "dica-programas-em-familia", area: "social", title: "Programas em família",
    how: "Façam coisas juntos: um jogo, cozinhar, uma caminhada, um evento do bairro. São bons momentos para conversar sem cobrança.",
    source: "CDC, Positive Parenting Tips: Middle Childhood (6–8 anos)", url: CDC_6_8 },
  // Rotina
  { id: "dica-sono", area: "rotina", title: "Sono na medida certa",
    how: "Dos 3 aos 5 anos, a criança precisa de 10 a 13 horas de sono por dia; dos 6 aos 12, de 9 a 12 horas. Horário certo para dormir e um ritual calmo ajudam.",
    source: "Sociedade Brasileira de Pediatria, Higiene do Sono (atualização 2021)", url: SBP_SONO },
  { id: "dica-telas", area: "rotina", title: "Telas com limite e companhia",
    how: "Nada de telas até os 2 anos; até 1 hora por dia dos 2 aos 5; de 1 a 2 horas dos 6 aos 10. Sempre que der, assistam juntos e conversem sobre o que viram.",
    source: "Sociedade Brasileira de Pediatria, #MenosTelas #MaisSaúde (2024)", url: SBP_TELAS },
  // Comportamento
  { id: "dica-regras-claras", area: "comportamento", title: "Regras claras e elogio ao que deu certo",
    how: "Diga o que você espera com frases curtas e positivas (\"ande devagar\") e elogie na hora, dizendo o que a criança fez bem.",
    source: "CDC, Essentials for Parenting Toddlers and Preschoolers", url: CDC_ESSENTIALS },
  { id: "dica-rotina-visivel", area: "comportamento", title: "Rotina e combinados visíveis",
    how: "Manter os mesmos horários e deixar os combinados à vista (um desenho ou cartaz na parede) ajuda a criança a saber o que vem depois.",
    source: "CDC, Essentials for Parenting Toddlers and Preschoolers", url: CDC_ESSENTIALS },
];

export const MAX_TIPS_PER_RELEASE = 3;

export const TIP_MSG = {
  max: `Escolha no máximo ${MAX_TIPS_PER_RELEASE} dicas.`,
  unknown: "Dica não encontrada na biblioteca.",
} as const;

/** Trilha do registro → área das dicas sugeridas. */
export const TRACK_TIP_AREA: Partial<Record<RecordTrack, TipArea>> = {
  aprendizagem: "aprendizagem",
  emocional: "emocional",
  comportamental: "comportamento",
  social: "social",
  casa: "rotina",
};

/** Idade em anos completos na data dada (yyyy-mm-dd). */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  if (!by || !ty) return 0;
  const before = (tm ?? 1) < (bm ?? 1) || ((tm ?? 1) === (bm ?? 1) && (td ?? 1) < (bd ?? 1));
  return Math.max(0, ty - by - (before ? 1 : 0));
}

export const tipFitsAge = (tip: FamilyTip, age: number) => age >= (tip.ageMin ?? 0) && age <= (tip.ageMax ?? 99);

export const tipAgeLabel = (tip: FamilyTip) =>
  tip.ageMin === undefined && tip.ageMax === undefined ? "Todas as idades" : `${tip.ageMin ?? 0} a ${tip.ageMax ?? 12} anos`;

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// choro, tristeza, briga, mordida, dificuldade, recusa, isolamento, agitação, machucado, medo
const ATTENTION = /\b(chor|trist|brig|mord|dificuld|recus|isol|agita|machuc|medo)/;

/** O texto fala de algo que pede a atenção da família? Só marca a caixa; a coordenação decide. */
export const needsFamilyAttention = (text: string) => ATTENTION.test(normalize(text));

/** Até 3 dicas da área da trilha e da idade da criança, na ordem da biblioteca. */
export function suggestTips(track: RecordTrack, age: number): FamilyTip[] {
  const area = TRACK_TIP_AREA[track];
  if (!area) return [];
  return FAMILY_TIPS.filter((t) => t.area === area && tipFitsAge(t, age)).slice(0, MAX_TIPS_PER_RELEASE);
}

export const tipsByIds = (ids: readonly string[] | undefined): FamilyTip[] =>
  (ids ?? []).flatMap((id) => FAMILY_TIPS.filter((t) => t.id === id));

/** Biblioteca por área, só com as dicas que servem para a idade. */
export function tipLibrary(age: number): { area: TipArea; label: string; tips: FamilyTip[] }[] {
  return TIP_AREAS.map((area) => ({ area, label: TIP_AREA_LABEL[area], tips: FAMILY_TIPS.filter((t) => t.area === area && tipFitsAge(t, age)) })).filter((g) => g.tips.length > 0);
}

/** Confere as dicas escolhidas numa liberação: existem, sem repetir, no máximo 3. */
export function validateTipIds(ids: readonly string[]): string[] {
  const unique = [...new Set(ids)];
  if (unique.length > MAX_TIPS_PER_RELEASE) throw new Error(TIP_MSG.max);
  if (unique.some((id) => !FAMILY_TIPS.some((t) => t.id === id))) throw new Error(TIP_MSG.unknown);
  return unique;
}
