export type TodoListType = "shopping" | "todo" | "reminder";

export interface TodoItem {
  id: string;
  listType: TodoListType;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  isDone: boolean;
  createdAt: string;
  doneAt: string | null;
}

export const TODO_LIST_LABELS: Record<
  TodoListType,
  { label: string; doneVerb: string; placeholder: string }
> = {
  shopping: {
    label: "Market / Alışveriş",
    doneVerb: "Alındı",
    placeholder: "Örn. Yumurta, süt, ekmek al...",
  },
  todo: {
    label: "Yapılacaklar",
    doneVerb: "Yapıldı",
    placeholder: "Örn. Fatura öde, kargo gönder...",
  },
  reminder: {
    label: "Hatırlatıcılar",
    doneVerb: "Tamamlandı",
    placeholder: "Örn. Saat 18:00 randevu, ilaç al...",
  },
};
