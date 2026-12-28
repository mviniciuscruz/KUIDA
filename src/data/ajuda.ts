// Central de ajuda: artigos curtos, escritos pelo Kuida, sobre como usar cada função.
// Banco real: conteúdo fixo do aplicativo (não é dado da escola).
export interface HelpArticle {
  id: string;
  group: string;
  title: string;
  steps: string[];
  /** quem costuma usar */
  forWhom: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "audio-da-turma", group: "Registros", title: "Áudio da turma: um áudio só para várias crianças", forWhom: "Professora",
    steps: [
      "Na Rodada ou na Visão geral, abra \"Áudio da turma\" e escolha a turma.",
      "Fale (ou escreva) uma frase por criança, dizendo o nome dela.",
      "O Kuida separa por criança. Se houver duas crianças com o mesmo nome, ele pergunta de qual você falou. Ele nunca adivinha.",
      "Cada registro segue para a coordenação aprovar. As perguntas sem resposta ficam em \"Perguntas para você\".",
    ],
  },
  {
    id: "campos-de-experiencia", group: "Pedagógico", title: "Campos de experiência nos registros", forWhom: "Professora e coordenação",
    steps: [
      "Nas turmas da educação infantil, cada registro recebe uma sugestão de campo de experiência pelo texto.",
      "Na ficha, aba \"Parecer e portfólio\", confirme ou troque o campo. Sem sugestão segura, o registro fica \"sem campo\".",
      "Nas turmas do fundamental os campos não aparecem; as trilhas continuam valendo para todos.",
    ],
  },
  {
    id: "mapa-da-turma", group: "Pedagógico", title: "Mapa da turma", forWhom: "Professora, coordenação e direção",
    steps: [
      "Abra \"Mapa da turma\" no menu e escolha a turma e o período.",
      "Cada célula mostra quantos registros aprovados a criança tem naquele campo.",
      "Célula vazia traz \"Que tal observar?\": é um lembrete, não uma nota. As crianças ficam em ordem alfabética, sem ranking.",
    ],
  },
  {
    id: "parecer-com-origem", group: "Pedagógico", title: "Parecer descritivo com origem", forWhom: "Professora e coordenação",
    steps: [
      "Na ficha, aba \"Parecer e portfólio\", escolha o período e toque em \"Montar rascunho\".",
      "O rascunho usa só registros aprovados da criança. Cada frase tem um número que abre o registro de origem.",
      "Onde falta registro, o Kuida pergunta \"O que você observou?\" em vez de preencher. O que você escrever ganha o selo \"Escrito pela professora\".",
      "Envie para a coordenação, que aprova ou devolve com comentário. Quem escreveu não aprova.",
      "Se um registro usado for recolhido, corrigido ou receber alerta, o parecer mostra \"Precisa de revisão\" e não é entregue até resolver.",
      "A família recebe só o texto, sem os números e sem os registros internos.",
    ],
  },
  {
    id: "mini-historias", group: "Pedagógico", title: "Mini-histórias e portfólio", forWhom: "Professora e coordenação",
    steps: [
      "Em \"Nova mini-história\", escolha de 1 a 5 registros aprovados e escreva um texto curto com título.",
      "Outras crianças citadas viram \"um colega\". A aprovação é a mesma do parecer.",
      "O portfólio reúne novidades liberadas, mini-histórias, pareceres e produções, na ficha e no portal da família.",
    ],
  },
  {
    id: "imagens", group: "Pedagógico", title: "Imagens e autorização de uso", forWhom: "Direção",
    steps: [
      "Só entra imagem com autorização de uso registrada para aquela criança. Sem autorização, a imagem não aparece.",
      "A direção vê e registra a situação da autorização na ficha, no bloco Portfólio.",
      "Na demonstração as imagens são ilustrações do próprio Kuida: não há foto de criança nem envio de arquivo.",
    ],
  },
  {
    id: "sem-internet", group: "Registros", title: "Sem internet", forWhom: "Professora",
    steps: [
      "Na Rodada e no Áudio da turma há o interruptor de demonstração \"Simular sem internet\".",
      "Com ele ligado, o envio fica em \"Aguardando conexão\".",
      "Quando a conexão volta, cada envio sai uma vez só, sem duplicar.",
      "No aplicativo real, o que ficar guardado no aparelho será protegido e apagado após o envio.",
    ],
  },
];
