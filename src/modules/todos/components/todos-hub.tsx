"use client";

import { useMemo, useState } from "react";
import {
  Bell,
  Check,
  CheckSquare,
  Plus,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  TODO_LIST_LABELS,
  type TodoListType,
} from "@/modules/todos/types";

export function TodosHub() {
  const { todos, addTodo, toggleTodo, deleteTodo, clearDoneTodos } =
    useAppData();

  const [activeList, setActiveList] = useState<TodoListType>("shopping");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");

  const listItems = useMemo(
    () => todos.filter((t) => t.listType === activeList),
    [todos, activeList]
  );
  const openItems = useMemo(
    () => listItems.filter((t) => !t.isDone),
    [listItems]
  );
  const doneItems = useMemo(
    () => listItems.filter((t) => t.isDone),
    [listItems]
  );

  const counts = useMemo(
    () => ({
      shopping: todos.filter((t) => t.listType === "shopping" && !t.isDone)
        .length,
      todo: todos.filter((t) => t.listType === "todo" && !t.isDone).length,
      reminder: todos.filter((t) => t.listType === "reminder" && !t.isDone)
        .length,
    }),
    [todos]
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    void addTodo({
      listType: activeList,
      title,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
    });
    setTitle("");
    setDueDate("");
    setDueTime("");
  }

  const meta = TODO_LIST_LABELS[activeList];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
          Yapılacaklar, Market &amp; Hatırlatıcı
        </h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Alınacakları, yapılacak işleri ve hatırlatıcılarınızı ekleyin; tek
          tıkla &quot;Alındı / Yapıldı&quot; işaretleyin
        </p>
      </div>

      {/* Liste Sekmeleri */}
      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
        <button
          type="button"
          onClick={() => setActiveList("shopping")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeList === "shopping"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          Market / Alışveriş ({counts.shopping})
        </button>
        <button
          type="button"
          onClick={() => setActiveList("todo")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeList === "todo"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <CheckSquare className="h-3.5 w-3.5" />
          Yapılacaklar ({counts.todo})
        </button>
        <button
          type="button"
          onClick={() => setActiveList("reminder")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeList === "reminder"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Hatırlatıcılar ({counts.reminder})
        </button>
      </div>

      {/* Hızlı Ekleme Formu */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={meta.placeholder}
            className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Ekle
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">
            Tarih / Saat (isteğe bağlı):
          </span>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs"
          />
          <input
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs"
          />
        </div>
      </form>

      {/* Aktif Öğeler */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Bekleyenler ({openItems.length})
          </h2>
        </div>

        {openItems.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--text-muted)]">
            Bu listede bekleyen madde yok. Yukarıdan hemen ekleyebilirsiniz!
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {openItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => void toggleTodo(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {item.title}
                    </p>
                    {(item.dueDate || item.dueTime) && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {item.dueDate ?? ""} {item.dueTime ?? ""}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleTodo(item.id)}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-emerald-500 hover:text-[var(--success)] cursor-pointer"
                  >
                    {meta.doneVerb}
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteTodo(item.id)}
                    aria-label="Sil"
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Tamamlananlar (Alındı / Yapıldı) */}
      {doneItems.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] opacity-85">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {meta.doneVerb} ({doneItems.length})
            </h2>
            <button
              type="button"
              onClick={() => void clearDoneTodos(activeList)}
              className="text-xs font-medium text-[var(--danger)] hover:underline cursor-pointer"
            >
              Tamamlananları Temizle
            </button>
          </div>
          <div className="divide-y divide-[var(--border-default)]">
            {doneItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => void toggleTodo(item.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/20 text-[var(--success)]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate text-sm text-[var(--text-muted)] line-through">
                    {item.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void deleteTodo(item.id)}
                  aria-label="Sil"
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
