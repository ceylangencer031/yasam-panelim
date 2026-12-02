import type { TodoListType } from "@/modules/todos/types";

export type OfflineTodoInput = {
  listType: TodoListType;
  title: string;
  dueDate?: string | null;
  dueTime?: string | null;
};

export type OfflineTransactionInput = {
  type: "income" | "expense" | "transfer";
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  title: string;
  note?: string;
  amount: number;
  transactionDate: string;
};

export type OfflineQueueItem =
  | {
      id: string;
      kind: "todo";
      createdAt: string;
      payload: OfflineTodoInput;
    }
  | {
      id: string;
      kind: "transaction";
      createdAt: string;
      payload: OfflineTransactionInput;
    };

const OFFLINE_QUEUE_KEY = "yonetim_offline_queue_v1";
const OFFLINE_QUEUE_EVENT = "yonetim-offline-queue-change";

function emitQueueChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
  }
}

export function getOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineQueueItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
    emitQueueChange();
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineTodo(payload: OfflineTodoInput): OfflineQueueItem {
  const item: OfflineQueueItem = {
    id: `oq_todo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: "todo",
    createdAt: new Date().toISOString(),
    payload,
  };
  saveOfflineQueue([...getOfflineQueue(), item]);
  return item;
}

export function enqueueOfflineTransaction(
  payload: OfflineTransactionInput
): OfflineQueueItem {
  const item: OfflineQueueItem = {
    id: `oq_tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind: "transaction",
    createdAt: new Date().toISOString(),
    payload,
  };
  saveOfflineQueue([...getOfflineQueue(), item]);
  return item;
}

export function removeOfflineQueueItem(id: string) {
  const next = getOfflineQueue().filter((item) => item.id !== id);
  saveOfflineQueue(next);
}

export function subscribeOfflineQueue(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener(OFFLINE_QUEUE_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(OFFLINE_QUEUE_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
