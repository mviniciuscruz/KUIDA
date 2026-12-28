// "Simular sem internet" (demonstração): o envio fica guardado e sai quando a conexão volta, sem duplicar.
// Banco real: não existe tabela; no aplicativo, a fila mora no aparelho e cada item leva um id
// único (idempotência) que o servidor recusa se chegar de novo.
import type { DB, OfflineItem, OfflineState } from "./types";

export const OFFLINE_NOTE = "No aplicativo real, o que ficar guardado no aparelho será protegido e apagado após o envio.";
export const OFFLINE_WAITING = "Aguardando conexão";

export const emptyOffline = (): OfflineState => ({ on: false, queue: [], sentIds: [] });

type OffDb = Pick<DB, "offline">;

/** Guarda o envio para depois. O mesmo id nunca entra duas vezes, nem volta depois de enviado. */
export function queueOffline(db: OffDb, item: OfflineItem): boolean {
  if (db.offline.sentIds.includes(item.id) || db.offline.queue.some((q) => q.id === item.id)) return false;
  db.offline.queue.push(item);
  return true;
}

/**
 * A conexão voltou: envia cada item guardado uma vez só e apaga o que saiu.
 * Um item cujo envio falha continua guardado. Devolve quantos foram enviados.
 */
export function flushOffline(db: OffDb, send: (item: OfflineItem) => void): number {
  let sent = 0;
  const kept: OfflineItem[] = [];
  db.offline.queue.forEach((item) => {
    if (db.offline.sentIds.includes(item.id)) return;
    try {
      send(item);
      db.offline.sentIds.push(item.id);
      sent++;
    } catch {
      kept.push(item);
    }
  });
  db.offline.queue = kept;
  return sent;
}

export function withOfflineDefaults(db: DB): DB {
  db.offline = db.offline ?? emptyOffline();
  return db;
}
