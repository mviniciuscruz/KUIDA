// Assinatura digital da ata — só o contrato. NADA aqui chama a plataforma de assinatura.
//
// A chamada real acontece no n8n, fora do site, porque a chave da plataforma de assinatura
// não pode ficar no site (tudo o que está no site chega ao navegador de quem abre a página).
// O fluxo no n8n tem três passos, cada um num arquivo:
//
//   assinatura-1-montar-pedido.js   lê a ata aprovada e os participantes no banco e monta
//                                   o `PedidoAssinatura` abaixo.
//   assinatura-2-ler-resposta.js    lê a `RespostaAssinatura` da plataforma e grava o doc_id e
//                                   o link de cada participante (`reuniao_envios`).
//   assinatura-3-receber-aviso.js   recebe cada `EventoAssinatura` (aviso da plataforma) e chama
//                                   a função do banco que aplica as regras de assinatura.
//
// Na demonstração, "Enviar para assinatura" só muda a situação e gera links fictícios
// (sendForSignature e recordSignEvent em src/data/meetings.ts).

/** Quem assina: os responsáveis e quem conduziu a reunião. */
export interface SignatarioAssinatura {
  participante_id: string;
  nome: string;
  email?: string;
  whatsapp?: string;
}

/** O que o Kuida manda para a plataforma de assinatura. */
export interface PedidoAssinatura {
  ata_id: string;
  titulo: string;
  /** PDF da ata aprovada, em base64 */
  pdf_base64: string;
  signatarios: SignatarioAssinatura[];
}

/** O que o Kuida espera de volta logo depois do envio. */
export interface RespostaAssinatura {
  doc_id: string;
  links: { participante_id: string; link: string }[];
}

export type TipoEventoAssinatura = "visualizou" | "assinou" | "recusou" | "expirou" | "concluido";

/** Aviso que a plataforma manda a cada mudança. */
export interface EventoAssinatura {
  doc_id: string;
  tipo: TipoEventoAssinatura;
  /** ausente em "concluido" e "expirou", que valem para o documento inteiro */
  participante_id?: string;
  /** data e hora do evento, ISO */
  em: string;
}
