"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckSquare, Plus } from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { TODO_LIST_LABELS, type TodoListType } from "@/modules/todos/types";

export function DashboardTodosCard() {
  const { todos, addTodo, toggleTodo } = useAppData();
  const [text, setText] = useState("");
  const [listType, setListType] = useState<TodoListType>("shopping");

  const openItems = todos.filter((t) => !t.isDone).slice(0, 5);

  function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    void addTodo({ listType, title: text });
    setText("");
  }

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <CheckSquare className="h-4 w-4 text-[var(--accent)]" />
          Yapılacaklar &amp; Market ({todos.filter((t) => !t.isDone).length})
        </span>
        <Link
          href="/yapilacaklar"
          prefetch
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
        >
          Tümü <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <form onSubmit={handleQuickAdd} className="flex gap-2">
        <select
          value={listType}
          onChange={(e) => setListType(e.target.value as TodoListType)}
          aria-label="Liste türü"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-2 text-xs font-medium"
        >
          <option value="shopping">Market</option>
          <option value="todo">İş</option>
          <option value="reminder">Hatırlat</option>
        </select>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Örn. Yumurta al..."
          className="min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-xs text-[var(--text-primary)]"
        />
        <button
          type="submit"
          aria-label="Ekle"
          className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-3 py-2 text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      {openItems.length === 0 ? (
        <p className="py-2 text-xs text-[var(--text-muted)]">
          Bekleyen alışveriş veya görev yok. Yukarıdan hızlıca ekleyebilirsiniz.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border-default)]">
          {openItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 py-2 text-xs"
            >
              <span className="truncate font-medium text-[var(--text-primary)]">
                {item.title}
              </span>
              <button
                type="button"
                onClick={() => void toggleTodo(item.id)}
                className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-emerald-500 hover:text-[var(--success)] cursor-pointer"
              >
                {TODO_LIST_LABELS[item.listType].doneVerb}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
