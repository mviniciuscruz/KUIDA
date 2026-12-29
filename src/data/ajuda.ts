// Central de ajuda: artigos curtos, escritos pelo Kuida, sobre como usar cada função.
// Banco real: conteúdo fixo do aplicativo (não é dado da escola). Cada artigo diz para quais
// perfis serve e em quais telas ele é útil; a busca e o assistente (suporte.ts) só leem daqui.
import type { Role } from "./types";

export interface HelpArticle {
  id: string;
  group: string;
  title: string;
  steps: string[];
  /** quem costuma usar (texto) */
  forWhom: string;
  /** perfis que enxergam o artigo */
  roles: Role[];
  /** telas em que o artigo é útil ("/" vale só para a tela inicial) */
  paths: string[];
  /** palavras extras para a busca */
  keywords?: string;
}

const TODOS: Role[] = ["direcao", "coordenacao", "professora", "psicologa", "responsavel"];
const FAMILIA: Role[] = ["responsavel"];

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "audio-da-turma", roles: ["professora", "coordenacao", "direcao"], paths: ["/audio-turma", "/rodada"], group: "Registros", title: "Áudio da turma: um áudio só para várias crianças", forWhom: "Professora",
    steps: [
      "Na Rodada ou na Visão geral, abra \"Áudio da turma\" e escolha a turma.",
      "Fale (ou escreva) uma frase por criança, dizendo o nome dela.",
      "O Kuida separa por criança. Se houver duas crianças com o mesmo nome, ele pergunta de qual você falou. Ele nunca adivinha.",
      "Cada registro segue para a coordenação aprovar. As perguntas sem resposta ficam em \"Perguntas para você\".",
    ],
  },
  {
    id: "de-olho-hoje", roles: ["professora"], paths: ["/", "/rodada"], group: "Registros", title: "De olho hoje: 5 crianças por dia, em rodízio", forWhom: "Professora",
    steps: [
      "No topo da tela inicial e da Rodada, o cartão \"De olho hoje\" traz 5 crianças da turma para observar e registrar naquele dia.",
      "É um rodízio: vem primeiro quem está há mais tempo sem aparecer. Todas passam por aqui; não há motivo nem ordem de importância.",
      "Toque em \"Registrar\" para abrir o relato daquela criança. O contador mostra quantas já foram registradas.",
      "A lista não muda ao longo do dia. Quem faltou volta na próxima lista. É só uma sugestão: você pode registrar qualquer outra criança.",
    ],
  },
  {
    id: "diario-do-dia", roles: ["coordenacao", "direcao", "professora"], paths: ["/diario"], group: "Registros", title: "Diário do dia: integral e horário normal", forWhom: "Coordenação, direção e professora",
    steps: [
      "A direção ou a coordenação liga o diário na ficha do aluno e escolhe o período: Integral ou Horário normal.",
      "O período só sugere os itens (no horário normal: refeição, água e passou mal). Eles continuam editáveis.",
      "Em \"Diário do dia\", com uma turma escolhida, \"Ligar para a turma toda\" liga só quem está desligado.",
      "A família vê \"Como foi o dia\" no portal, com o dia de hoje primeiro.",
    ],
  },
  {
    id: "campos-de-experiencia", roles: ["professora", "coordenacao"], paths: ["/alunos", "/mapa-turma"], group: "Pedagógico", title: "Campos de experiência nos registros", forWhom: "Professora e coordenação",
    steps: [
      "Nas turmas da educação infantil, cada registro recebe uma sugestão de campo de experiência pelo texto.",
      "Na ficha, aba \"Parecer e portfólio\", confirme ou troque o campo. Sem sugestão segura, o registro fica \"sem campo\".",
      "Nas turmas do fundamental os campos não aparecem; as trilhas continuam valendo para todos.",
    ],
  },
  {
    id: "mapa-da-turma", roles: ["professora", "coordenacao", "direcao"], paths: ["/mapa-turma"], group: "Pedagógico", title: "Mapa da turma", forWhom: "Professora, coordenação e direção",
    steps: [
      "Abra \"Mapa da turma\" no menu e escolha a turma e o período.",
      "Cada célula mostra quantos registros aprovados a criança tem naquele campo.",
      "Célula vazia traz \"Que tal observar?\": é um lembrete, não uma nota. As crianças ficam em ordem alfabética, sem ranking.",
    ],
  },
  {
    id: "parecer-com-origem", roles: ["professora", "coordenacao"], paths: ["/alunos", "/parecer", "/aprovacoes"], group: "Pedagógico", title: "Parecer descritivo com origem", forWhom: "Professora e coordenação",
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
    id: "mini-historias", roles: ["professora", "coordenacao"], paths: ["/alunos"], group: "Pedagógico", title: "Mini-histórias e portfólio", forWhom: "Professora e coordenação",
    steps: [
      "Em \"Nova mini-história\", escolha de 1 a 5 registros aprovados e escreva um texto curto com título.",
      "Outras crianças citadas viram \"um colega\". A aprovação é a mesma do parecer.",
      "O portfólio reúne novidades liberadas, mini-histórias, pareceres e produções, na ficha e no portal da família.",
    ],
  },
  {
    id: "imagens", roles: ["direcao"], paths: ["/alunos"], group: "Pedagógico", title: "Imagens e autorização de uso", forWhom: "Direção",
    steps: [
      "Só entra imagem com autorização de uso registrada para aquela criança. Sem autorização, a imagem não aparece.",
      "A direção vê e registra a situação da autorização na ficha, no bloco Portfólio.",
      "Na demonstração as imagens são ilustrações do próprio Kuida: não há foto de criança nem envio de arquivo.",
    ],
  },
  {
    id: "sem-internet", roles: ["professora"], paths: ["/rodada", "/audio-turma"], group: "Registros", title: "Sem internet", forWhom: "Professora",
    steps: [
      "Na Rodada e no Áudio da turma há o interruptor de demonstração \"Simular sem internet\".",
      "Com ele ligado, o envio fica em \"Aguardando conexão\".",
      "Quando a conexão volta, cada envio sai uma vez só, sem duplicar.",
      "No aplicativo real, o que ficar guardado no aparelho será protegido e apagado após o envio.",
    ],
  },
  {
    id: "entrar-e-trocar-perfil", group: "Conta e acesso", title: "Entrar, trocar de perfil e sair", forWhom: "Todos", roles: TODOS, paths: ["/login"],
    keywords: "login senha acessar conta perfil trocar sair entrar",
    steps: [
      "Na tela de entrada, digite e-mail e senha e toque em \"Entrar\". Na demonstração, \"Entrar com uma conta de demonstração\" entra com um toque.",
      "Quem tem mais de um perfil escolhe um deles em \"Entrar como\".",
      "Para mudar depois, toque no seu nome, no alto da tela, e em \"Trocar perfil\".",
      "Para sair, toque no seu nome e em \"Sair\".",
    ],
  },
  {
    id: "ajuda-e-chamados", group: "Conta e acesso", title: "Pedir ajuda e acompanhar um chamado", forWhom: "Todos", roles: TODOS, paths: ["/ajuda", "/familia/ajuda"],
    keywords: "suporte chamado atendimento assistente ajuda reabrir avaliar",
    steps: [
      "Toque em \"Ajuda\", no alto de qualquer tela. O painel mostra artigos para a tela em que você está e uma busca.",
      "\"Conversar com o assistente do Kuida\" responde com o texto dos artigos e mostra de qual artigo veio.",
      "\"Falar com uma pessoa\" abre um chamado. Não escreva dados de crianças no chamado.",
      "Em \"Meus chamados\" você acompanha a situação, responde, reabre em até 7 dias depois de resolvido e avalia o atendimento.",
    ],
  },
  {
    id: "convidar-pessoas", group: "Pessoas e permissões", title: "Convidar uma pessoa e cuidar dos perfis", forWhom: "Direção e coordenação", roles: ["direcao", "coordenacao"], paths: ["/pessoas", "/configuracoes/usuarios-e-perfis"],
    keywords: "convite usuario cadastro desativar reativar professora responsavel",
    steps: [
      "Abra \"Pessoas\" no menu e toque em \"Convidar pessoa\".",
      "Preencha nome, e-mail e os perfis. Para professora, marque as turmas em que dá aula; para responsável, os alunos e o parentesco.",
      "A direção convida qualquer perfil. A coordenação convida só Professora e Responsável.",
      "Para mudar os perfis de quem já tem acesso, a direção usa \"Editar perfis\". \"Desativar\" fecha o acesso da pessoa e \"Reativar\" devolve.",
    ],
  },
  {
    id: "permissoes", group: "Pessoas e permissões", title: "Permissões: o que cada perfil vê e faz", forWhom: "Direção", roles: ["direcao"], paths: ["/configuracoes/permissoes", "/configuracoes"],
    keywords: "permissao matriz acesso travas auditoria liberar",
    steps: [
      "Abra \"Configurações\" e depois \"Permissões\".",
      "A tabela mostra o que cada perfil pode ver e fazer em cada tela. Quem tem vários perfis soma o que cada um permite.",
      "\"Travas que ninguém pode liberar\" lista o que fica sempre fechado.",
      "\"Restaurar padrão\" volta à matriz original. O \"Registro de auditoria\" guarda as mudanças.",
    ],
  },
  {
    id: "restaurar-demonstracao", group: "Pessoas e permissões", title: "Restaurar os dados da demonstração", forWhom: "Direção", roles: ["direcao"], paths: ["/configuracoes/escola", "/configuracoes"],
    keywords: "restaurar reiniciar limpar dados ficticios demonstracao zerar",
    steps: [
      "Abra \"Configurações\" e depois \"Escola\".",
      "Toque em \"Restaurar dados fictícios\".",
      "Tudo o que foi lançado na demonstração volta ao começo, inclusive os chamados de suporte.",
    ],
  },
  {
    id: "aprovar-registros", group: "Aprovações e família", title: "Aprovar registros", forWhom: "Coordenação e direção", roles: ["coordenacao", "direcao"], paths: ["/aprovacoes"],
    keywords: "aprovacao fila aprovar registro guardiao decisao caminho",
    steps: [
      "Abra \"Aprovações\": ali fica a fila de registros e de resumos para as famílias.",
      "Em cada registro, toque em \"Aprovar\". Quando o Guardião marcou um alerta, o botão vira \"Decidir e aprovar\" e pede o texto da decisão.",
      "Quem escreveu o registro não aprova o próprio.",
      "\"Caminho do registro\" mostra quem fez cada passo e quando.",
    ],
  },
  {
    id: "liberar-para-a-familia", group: "Aprovações e família", title: "Liberar um registro para a família", forWhom: "Coordenação e direção", roles: ["coordenacao", "direcao"], paths: ["/alunos"],
    keywords: "liberar familia portal novidade recolher compartilhar",
    steps: [
      "Na ficha do aluno, abra a aba \"Portal da família\".",
      "No registro aprovado, toque em \"Liberar para a família\" e reescreva com acolhimento: o que a criança fez ou disse, sem rótulos e sem o nome de colegas.",
      "Marque \"É algo para atenção da família\" quando quiser enviar junto dicas de \"Como ajudar em casa\".",
      "\"Recolher\" tira a novidade do portal. Um alerta novo no registro recolhe sozinho.",
    ],
  },
  {
    id: "alertas", group: "Aprovações e família", title: "Cuidar de um alerta", forWhom: "Equipe da escola", roles: ["coordenacao", "direcao", "professora", "psicologa"], paths: ["/alertas"],
    keywords: "alerta encerrar providencia motivo atencao",
    steps: [
      "Abra \"Alertas\". Todo alerta mostra o motivo e sugere uma ação. A decisão é sempre de uma pessoa.",
      "Escreva a providência tomada: ela é obrigatória para encerrar.",
      "Toque em \"Encerrar alerta\". Ele passa para \"Alertas encerrados\", com a providência.",
    ],
  },
  {
    id: "sugestoes-da-semana", group: "Aprovações e família", title: "Sugestões da semana", forWhom: "Coordenação e direção", roles: ["coordenacao", "direcao"], paths: ["/sugestoes"],
    keywords: "sugestao semanal combinado aceitar ajustar descartar",
    steps: [
      "Abra \"Sugestões da semana\" e escolha a semana e a turma.",
      "Cada sugestão traz \"O que o Kuida viu\", com os registros que levaram a ela.",
      "Toque em \"Aceitar\", \"Ajustar\" ou \"Descartar\". Ao descartar, escolha o motivo.",
      "O que foi aceito vira combinado. Quando acontecer, marque \"Feito\" e, se quiser, conte como foi.",
    ],
  },
  {
    id: "rodada-de-audios", group: "Registros", title: "Rodada de áudios: um áudio por aluno", forWhom: "Professora", roles: ["professora"], paths: ["/rodada"],
    keywords: "rodada audio gravar ciclo pergunta guia comentar",
    steps: [
      "Abra \"Rodada de áudios\" e escolha a turma. A lista mostra quem ainda falta comentar neste ciclo.",
      "Toque no botão de gravar do aluno e fale um áudio curto. A pergunta guia é só inspiração.",
      "Toque em \"Enviar\". Aparece \"Enviado. A coordenação vai revisar.\"",
    ],
  },
  {
    id: "novo-relato", group: "Registros", title: "Novo relato: escrito ou em áudio", forWhom: "Equipe da escola", roles: ["professora", "coordenacao", "direcao"], paths: ["/", "/registros", "/alunos"],
    keywords: "relato registro escrever gravar transcricao trilha",
    steps: [
      "Toque em \"Novo relato\". Na ficha e na lista de alunos, \"Gravar relato\" já abre o relato daquela criança.",
      "Escolha \"Escrever\" ou \"Gravar áudio\" (até 2 minutos).",
      "No áudio, a transcrição aparece para você revisar e corrigir o texto antes de salvar.",
      "Revise a trilha sugerida e salve.",
    ],
  },
  {
    id: "pedir-avaliacao", group: "Psicóloga", title: "Pedir uma avaliação à psicóloga", forWhom: "Coordenação", roles: ["coordenacao", "direcao", "professora"], paths: ["/avaliacoes"],
    keywords: "avaliacao psicologa solicitar pedido fatos",
    steps: [
      "Abra \"Avaliações\". Quem tem a permissão vê o botão \"Solicitar avaliação\".",
      "Escolha o aluno e descreva fatos observados, sem rótulos ou hipóteses diagnósticas.",
      "O pedido entra na fila da psicóloga escolar. O conteúdo da avaliação não aparece para direção, coordenação ou professora.",
    ],
  },
  {
    id: "caderno-de-avaliacao", group: "Psicóloga", title: "Caderno de avaliação", forWhom: "Psicóloga", roles: ["psicologa"], paths: ["/avaliacoes"],
    keywords: "caderno avaliacao sigilo instrumentos laudo sessao",
    steps: [
      "Abra \"Avaliações\": é o seu \"Caderno de avaliação\", com conteúdo sigiloso.",
      "As abas são \"Avaliações\", \"Nova avaliação\" e \"Meus instrumentos\".",
      "Queixa, hipóteses, sessões, resultados, anexos e laudo não aparecem para direção, coordenação ou professora.",
    ],
  },
  {
    id: "avaliacao-resumo", group: "Psicóloga", title: "Registrar a avaliação resumo na ficha", forWhom: "Psicóloga, coordenação e direção", roles: ["psicologa", "coordenacao", "direcao"], paths: ["/alunos", "/acompanhamento"],
    keywords: "psicologa resumo acompanhamento indicacao ficha",
    steps: [
      "Na ficha do aluno, abra a aba \"Psicóloga\". A psicóloga toca em \"Registrar avaliação\".",
      "Preencha data, área, instrumento, resultado resumido e indicação. Escreva o que foi observado, sem rótulo.",
      "O resumo é lido pela psicóloga, pela coordenação e pela direção. A família e a professora não veem esta aba.",
      "Quando uma avaliação pede acompanhamento, a sugestão aparece em \"Acompanhamento psicológico\", para aceitar ou descartar.",
    ],
  },
  {
    id: "familia-com-quem-falar", group: "Família", title: "Com quem falar: a escola ou o suporte do Kuida", forWhom: "Família", roles: FAMILIA, paths: ["/familia"],
    keywords: "duvida filho escola professora suporte problema entrar aplicativo",
    steps: [
      "Dúvida sobre seu filho ou sobre a escola: fale com a escola pelos \"Recados\" do portal.",
      "Problema para entrar ou usar o app: toque em \"Ajuda\" e em \"Falar com uma pessoa\". Quem responde é o suporte do Kuida.",
      "O suporte do Kuida não vê os dados do seu filho. Por isso, não escreva dados de crianças no chamado.",
    ],
  },
  {
    id: "como-foi-o-dia", group: "Família", title: "Como foi o dia", forWhom: "Família", roles: FAMILIA, paths: ["/familia"],
    keywords: "diario dia refeicao agua hoje lanche",
    steps: [
      "No portal, em \"Início\", o cartão \"Como foi o dia\" aparece perto do topo quando a escola liga o diário para a criança.",
      "O dia de hoje vem primeiro. Sem lançamento, aparece \"A escola ainda não registrou nada hoje.\" e os dias anteriores continuam ali.",
    ],
  },
  {
    id: "recado-do-dia", group: "Família", title: "Enviar um recado do dia", forWhom: "Família", roles: FAMILIA, paths: ["/familia"],
    keywords: "recado mensagem avisar professora remedio atraso",
    steps: [
      "No portal, toque em \"Recados\".",
      "Em \"Recado do dia\", escolha o motivo e, se quiser, conte mais.",
      "Toque em \"Enviar recado\". A professora recebe no início da aula.",
      "\"Recados enviados\" mostra o aviso de quando a escola viu. Para urgências, ligue para a escola.",
    ],
  },
  {
    id: "portfolio-da-familia", group: "Família", title: "Portfólio e parecer", forWhom: "Família", roles: FAMILIA, paths: ["/familia"],
    keywords: "portfolio parecer mini-historia producao imprimir pdf",
    steps: [
      "No portal, toque em \"Portfólio\".",
      "A linha do tempo reúne as novidades, mini-histórias, pareceres e produções que a escola liberou.",
      "O parecer abre em uma página pronta para imprimir ou salvar em PDF.",
    ],
  },
];
