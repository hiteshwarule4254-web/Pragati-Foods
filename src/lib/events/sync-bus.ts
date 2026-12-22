import { EventEmitter } from "node:events";

export type SyncTopic =
  | "orders"
  | "payments"
  | "deliveries"
  | "products"
  | "settings"
  | "inventory"
  | "complaints"
  | "notifications";

export interface SyncEventPayload {
  topic: SyncTopic;
  id?: string;
  at: string;
}

const globalBus = globalThis as unknown as {
  __viratSyncBus?: EventEmitter;
};

export function getSyncBus(): EventEmitter {
  if (!globalBus.__viratSyncBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalBus.__viratSyncBus = emitter;
  }
  return globalBus.__viratSyncBus;
}

export function emitSyncEvent(topic: SyncTopic, id?: string): void {
  const payload: SyncEventPayload = {
    topic,
    id,
    at: new Date().toISOString(),
  };
  getSyncBus().emit("sync", payload);
}
