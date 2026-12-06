// Biblioteca "Como apoiar" — somente leitura, curada, com a fonte em cada cartão.
// Organizada por necessidade de apoio, nunca por "doença". Banco real: tabela
// `biblioteca_apoio` (catálogo do Kuida, igual para todas as escolas).

export interface DuaCard {
  id: string;
  title: string;
  idea: string;
  examples: string[];
  source: string;
}

export interface SupportCard {
  id: string;
  title: string;
  observe: string[];
  strategies: string[];
  withFamily: string[];
  dontDo: string[];
  sources: string[];
}

const CAST = "CAST – Diretrizes DUA 3.0";
const DECRETO = "Decreto 12.686/2025";
const LBI = "LBI (Lei 13.146/2015), arts. 27 e 28";
const NT = "Nota Técnica MEC 04/2014";

export const DUA_CARDS: DuaCard[] = [
  {
    id: "dua-engajamento",
    title: "Múltiplos meios de engajamento",
    idea: "O porquê da aprendizagem: oferecer mais de um caminho para a criança se interessar, persistir e se regular.",
    examples: [
      "Deixar escolher entre dois temas ou dois materiais para a mesma atividade.",
      "Dividir a tarefa em etapas curtas, com um combinado visível do que vem depois.",
      "Combinar um jeito de pedir pausa (cartão, gesto) e um lugar para se acalmar.",
    ],
    source: CAST,
  },
  {
    id: "dua-representacao",
    title: "Múltiplos meios de representação",
    idea: "O quê da aprendizagem: apresentar a mesma informação de formas diferentes.",
    examples: [
      "Explicar falando e mostrando: imagem, objeto concreto ou demonstração.",
      "Deixar o passo a passo escrito ou desenhado no quadro durante toda a atividade.",
      "Antecipar as palavras novas antes da leitura, com exemplos do dia a dia.",
    ],
    source: CAST,
  },
  {
    id: "dua-acao",
    title: "Múltiplos meios de ação e expressão",
    idea: "O como da aprendizagem: aceitar mais de uma forma de a criança mostrar o que aprendeu.",
    examples: [
      "Permitir responder falando, desenhando, apontando ou escrevendo.",
      "Oferecer apoio para planejar: lista do que fazer primeiro, depois e por último.",
      "Liberar recursos de acesso: lápis adaptado, teclado, prancha de comunicação.",
    ],
    source: CAST,
  },
];

export const SUPPORT_CARDS: SupportCard[] = [
  {
    id: "apoio-comunicacao",
    title: "Comunicação e linguagem",
    observe: [
      "Como a criança pede, recusa e chama a atenção (fala, gesto, olhar, levar pela mão).",
      "Em que momentos a comunicação flui melhor e em quais ela desiste.",
    ],
    strategies: [
      "Dar tempo para responder antes de repetir a pergunta.",
      "Usar CAA — comunicação alternativa: prancha com figuras, cartões ou aplicativo, sempre ao alcance.",
      "Oferecer escolhas concretas (\"este ou este?\") mostrando os objetos.",
    ],
    withFamily: [
      "Quais palavras, gestos ou figuras a criança já usa em casa.",
      "Usar os mesmos símbolos na escola e em casa.",
    ],
    dontDo: [
      "Não falar pela criança nem completar a frase antes de ela tentar.",
      "Não retirar a prancha ou o dispositivo de comunicação como consequência.",
    ],
    sources: [DECRETO, LBI, "Lei 12.764/2012", CAST],
  },
  {
    id: "apoio-interacao",
    title: "Interação e previsibilidade",
    observe: [
      "Como reage a mudanças de rotina e às trocas de atividade.",
      "Com quem e em que brincadeiras procura ficar perto dos colegas.",
    ],
    strategies: [
      "Rotina visual do dia, revista com a criança na chegada.",
      "Antecipar mudanças: avisar antes de passeio, professora substituta ou troca de sala.",
      "Avisar as transições com tempo (\"faltam 2 minutos\") e um sinal combinado.",
    ],
    withFamily: [
      "Avisar a escola quando a rotina de casa mudar.",
      "Contar o que ajuda a criança a se acalmar.",
    ],
    dontDo: [
      "Não forçar contato físico ou visual.",
      "Não expor a criança na frente da turma quando ela se desorganizar.",
    ],
    sources: ["Lei 12.764/2012", DECRETO, NT, CAST],
  },
  {
    id: "apoio-atencao",
    title: "Atenção e organização",
    observe: [
      "Em quais atividades a criança mantém o foco por mais tempo.",
      "O que acontece logo antes de ela se levantar ou deixar a tarefa.",
    ],
    strategies: [
      "Tarefas curtas, com começo e fim claros.",
      "Instruções uma de cada vez, com apoio visual.",
      "Pausas ativas combinadas: entregar um material, beber água, alongar.",
      "Lugar perto da professora e longe de janela e porta.",
    ],
    withFamily: [
      "Combinar a mesma forma de organizar a mochila e a tarefa de casa.",
      "Trocar o que funcionou na semana, na escola e em casa.",
    ],
    dontDo: [
      "Não tirar o recreio como consequência de não terminar a tarefa.",
      "Não comparar o ritmo da criança com o dos colegas.",
    ],
    sources: ["Lei 14.254/2021", LBI, CAST],
  },
  {
    id: "apoio-leitura",
    title: "Leitura e escrita",
    observe: [
      "Diferença entre o que a criança explica falando e o que consegue escrever.",
      "Como reage quando precisa ler em voz alta.",
    ],
    strategies: [
      "Mais tempo para ler e escrever.",
      "Prova oral ou com ledor, e enunciados curtos.",
      "Fonte ampliada, com mais espaço entre as linhas.",
      "Avaliar o conteúdo sem descontar a ortografia quando ela não é o objetivo.",
    ],
    withFamily: [
      "Leitura compartilhada em casa, sem cobrança de desempenho.",
      "Avisar se a criança já tem acompanhamento fora da escola.",
    ],
    dontDo: [
      "Não pedir leitura em voz alta para a turma sem combinar antes.",
      "Não encher o caderno de correções em vermelho.",
    ],
    sources: ["Lei 14.254/2021 (acompanhamento para dislexia e dificuldades de leitura e escrita)", LBI, CAST],
  },
  {
    id: "apoio-sensorial",
    title: "Sensorial",
    observe: [
      "Reações a barulho, luz, cheiros, texturas e toque (por exemplo: cobre os ouvidos quando o sinal toca).",
      "Momentos do dia em que a criança procura ou evita estímulos.",
    ],
    strategies: [
      "Canto calmo na sala, que a criança pode usar sem pedir.",
      "Fones abafadores disponíveis em momentos barulhentos.",
      "Luz mais suave e lugar longe de fontes de ruído.",
    ],
    withFamily: [
      "O que incomoda e o que acalma em casa.",
      "Roupas e materiais com os quais a criança se sente bem.",
    ],
    dontDo: [
      "Não obrigar a tocar em texturas ou a ficar em ambientes que a desorganizam.",
      "Não tratar a reação como birra.",
    ],
    sources: ["Lei 12.764/2012", DECRETO, CAST],
  },
  {
    id: "apoio-motricidade",
    title: "Motricidade e acessibilidade física",
    observe: [
      "Como a criança se desloca, senta e segura os materiais.",
      "Onde a escola tem degraus, portas ou móveis que atrapalham.",
    ],
    strategies: [
      "Mobiliário e materiais adaptados: engrossador de lápis, tesoura adaptada, plano inclinado.",
      "Caminhos livres na sala e lugar de fácil acesso.",
      "Mais tempo nos deslocamentos e nas atividades que exigem coordenação.",
    ],
    withFamily: [
      "Quais recursos a criança já usa em casa.",
      "Como prefere receber ajuda na locomoção e na higiene.",
    ],
    dontDo: [
      "Não fazer pela criança o que ela consegue fazer com mais tempo.",
      "Não deixá-la de fora de passeio ou de educação física: adapte a proposta.",
    ],
    sources: [LBI, DECRETO, NT],
  },
  {
    id: "apoio-visual",
    title: "Deficiência visual",
    observe: [
      "A que distância e com que tamanho de letra a criança lê com conforto.",
      "Como se orienta na sala e no pátio.",
    ],
    strategies: [
      "Material ampliado, com bom contraste, ou em braille, conforme o estudo de caso.",
      "Descrever em voz alta o que está no quadro e nas imagens.",
      "Manter móveis e materiais sempre no mesmo lugar e avisar quando mudar.",
    ],
    withFamily: [
      "Recursos ópticos e tecnologia que a criança já usa.",
      "Como a criança prefere ser guiada.",
    ],
    dontDo: [
      "Não mudar a sala de lugar sem avisar.",
      "Não usar só \"aqui\" e \"ali\": diga onde.",
    ],
    sources: [LBI, DECRETO, NT, CAST],
  },
  {
    id: "apoio-auditiva",
    title: "Deficiência auditiva",
    observe: [
      "Como a criança acompanha as conversas em grupo e as instruções.",
      "Se usa Libras, leitura labial, aparelho ou implante.",
    ],
    strategies: [
      "Libras como língua de instrução quando for a língua da criança, com intérprete.",
      "Posicionamento na sala: de frente para a professora, com boa luz no rosto de quem fala.",
      "Apoio visual para tudo o que for dito: escrita, imagens, legendas.",
    ],
    withFamily: [
      "Qual é a língua da criança em casa.",
      "Cuidados com o aparelho ou o implante durante as atividades.",
    ],
    dontDo: [
      "Não falar de costas nem cobrindo a boca.",
      "Não gritar: fale com clareza, no ritmo normal.",
    ],
    sources: [LBI, DECRETO, NT, CAST],
  },
  {
    id: "apoio-altas-habilidades",
    title: "Altas habilidades",
    observe: [
      "Em que assuntos a criança vai além do que foi proposto.",
      "Como reage quando termina muito antes dos colegas.",
    ],
    strategies: [
      "Enriquecimento: projetos, desafios e pesquisas dentro do tema da turma.",
      "Aprofundamento no assunto de interesse, com produto final combinado.",
      "Agrupamentos variados, para aprender e ensinar.",
    ],
    withFamily: [
      "Interesses que a criança explora em casa.",
      "Cuidar para que o desafio não vire cobrança.",
    ],
    dontDo: [
      "Não dar mais do mesmo: mais exercícios iguais não é enriquecimento.",
      "Não usar a criança como ajudante fixa dos colegas.",
    ],
    sources: [DECRETO, NT, CAST],
  },
  {
    id: "apoio-saude-cronica",
    title: "Saúde crônica",
    observe: [
      "Sinais de alerta descritos no plano do médico da criança.",
      "Como a criança se sente ao fazer o cuidado perto dos colegas.",
    ],
    strategies: [
      "Rotina de cuidado combinada, feita com discrição e sem expor a criança.",
      "Cartão de emergência à mão da professora; equipe sabendo onde fica a medicação.",
      "Avisar a família antes de festas, passeios e atividades com alimento.",
      "Plano de atividades quando houver afastamento.",
    ],
    withFamily: [
      "Manter o plano do médico e a receita em dia.",
      "Avisar a escola quando o tratamento mudar.",
    ],
    dontDo: [
      "Não medicar sem receita e sem autorização assinada.",
      "Não comentar a condição da criança com outras famílias.",
      "Não tirar a criança de atividades sem orientação do médico.",
    ],
    sources: [
      "Lei 13.722/2018 (Lei Lucas)",
      "SBP – medicamentos na escola",
      "ASBAI/SBP – anafilaxia",
      "Liga Brasileira de Epilepsia",
      "SBD/ISPAD – diabetes na escola",
    ],
  },
];
