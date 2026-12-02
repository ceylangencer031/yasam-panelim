"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  Loader2,
  Plus,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { getTodayIsoDate } from "@/modules/finance/format";
import type { TodoListType } from "@/modules/todos/types";

export function QuickActionFab() {
  const pathname = usePathname();
  const router = useRouter();
  const { accounts, categories, createTransaction, addTodo } = useAppData();

  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const menuOpen = menuOpenPath === pathname;
  const setMenuOpen = (val: boolean | ((prev: boolean) => boolean)) => {
    setMenuOpenPath((prev) => {
      const currentlyOpen = prev === pathname;
      const next = typeof val === "function" ? val(currentlyOpen) : val;
      return next ? pathname : null;
    });
  };
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [todoModalOpen, setTodoModalOpen] = useState(false);

  // Hızlı İşlem form state
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [txAccountId, setTxAccountId] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txTitle, setTxTitle] = useState("");
  const [txSaving, setTxSaving] = useState(false);
  const [txMsg, setTxMsg] = useState<string | null>(null);

  // Hızlı Görev form state
  const [todoTitle, setTodoTitle] = useState("");
  const [todoListType, setTodoListType] = useState<TodoListType>("todo");
  const [todoDueDate, setTodoDueDate] = useState("");
  const [todoSaving, setTodoSaving] = useState(false);

  const longPressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  function openQuickTx() {
    setMenuOpen(false);
    setTxMsg(null);
    if (!txAccountId && accounts.length > 0) {
      setTxAccountId(accounts[0].id);
    }
    setTxModalOpen(true);
  }

  function openQuickTodo() {
    setMenuOpen(false);
    setTodoModalOpen(true);
  }

  function handlePointerDown() {
    longPressedRef.current = false;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      openQuickTx();
    }, 480);
  }

  function clearLongPressTimer() {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function handleFabClick() {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    setMenuOpen((v) => !v);
  }

  async function handleTxSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = Number(txAmount.replace(",", "."));
    const accId = txAccountId || accounts[0]?.id;
    if (!accId || !Number.isFinite(cleaned) || cleaned <= 0) {
      setTxMsg("Geçerli hesap ve tutar girin.");
      return;
    }
    setTxSaving(true);
    setTxMsg(null);
    const res = await createTransaction({
      type: txType,
      accountId: accId,
      categoryId: txCategoryId || null,
      title: txTitle.trim() || undefined,
      amount: cleaned,
      transactionDate: getTodayIsoDate(),
    });
    setTxSaving(false);
    if (!res.ok) {
      setTxMsg(res.message);
      return;
    }
    setTxAmount("");
    setTxTitle("");
    setTxModalOpen(false);
  }

  async function handleTodoSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!todoTitle.trim()) return;
    setTodoSaving(true);
    await addTodo({
      listType: todoListType,
      title: todoTitle.trim(),
      dueDate: todoDueDate || null,
    });
    setTodoSaving(false);
    setTodoTitle("");
    setTodoDueDate("");
    setTodoModalOpen(false);
  }

  if (pathname === "/finans" || pathname.startsWith("/finans/")) {
    return null;
  }

  return (
    <>
      {menuOpen && (
        <div
          aria-hidden
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-20 bg-black/20 backdrop-blur-[1px]"
        />
      )}

      <div className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-end gap-2 md:bottom-6 md:right-6">
        {menuOpen && (
          <div className="flex flex-col items-end gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                router.push("/nobet");
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-sky-500" />
              Nöbet Ekle
            </button>
            <button
              type="button"
              onClick={openQuickTodo}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <CheckSquare className="h-4 w-4 text-emerald-500" />
              Görev Ekle
            </button>
            <button
              type="button"
              onClick={openQuickTx}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Wallet className="h-4 w-4 text-[var(--accent)]" />
              Gelir / Gider Ekle
            </button>
          </div>
        )}

        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={clearLongPressTimer}
          onPointerCancel={clearLongPressTimer}
          onPointerLeave={clearLongPressTimer}
          onClick={handleFabClick}
          aria-label="Hızlı Eylem Menüsü (Basılı tutarak hızlı işlem)"
          title="Hızlı Eylem (Basılı tut: Gelir/Gider Ekle)"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-xl transition-transform active:scale-95 hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          <Plus
            className={`h-5 w-5 transition-transform duration-200 ${
              menuOpen ? "rotate-45" : ""
            }`}
          />
        </button>
      </div>

      {/* Hızlı Gelir/Gider Modalı */}
      {txModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-semibold">Hızlı Gelir / Gider</h3>
              <button
                type="button"
                onClick={() => setTxModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleTxSubmit} className="mt-4 space-y-3">
              {txMsg && (
                <p className="text-xs text-[var(--danger)]">{txMsg}</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxType("expense")}
                  className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                    txType === "expense"
                      ? "bg-rose-500 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Gider
                </button>
                <button
                  type="button"
                  onClick={() => setTxType("income")}
                  className={`rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                    txType === "income"
                      ? "bg-emerald-600 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Gelir
                </button>
              </div>
              <select
                value={txAccountId || accounts[0]?.id || ""}
                onChange={(e) => setTxAccountId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                {accounts.length === 0 ? (
                  <option value="">Önce Finans sayfasından hesap ekleyin</option>
                ) : (
                  accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))
                )}
              </select>
              {txType === "expense" && categories.length > 0 && (
                <select
                  value={txCategoryId}
                  onChange={(e) => setTxCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
                >
                  <option value="">Kategori seç (opsiyonel)</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                inputMode="decimal"
                placeholder="Tutar (ör. 250)"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              />
              <input
                type="text"
                placeholder="Açıklama (ör. Market, Maaş)"
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={txSaving || accounts.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {txSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Hızlı Görev Modalı */}
      {todoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-semibold">Hızlı Görev Ekle</h3>
              <button
                type="button"
                onClick={() => setTodoModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleTodoSubmit} className="mt-4 space-y-3">
              <select
                value={todoListType}
                onChange={(e) =>
                  setTodoListType(e.target.value as TodoListType)
                }
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                <option value="todo">Genel Görev</option>
                <option value="shopping">Market Listesi</option>
                <option value="reminder">Hatırlatıcı</option>
              </select>
              <input
                type="text"
                placeholder="Görev başlığı..."
                value={todoTitle}
                onChange={(e) => setTodoTitle(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              />
              <input
                type="date"
                value={todoDueDate}
                onChange={(e) => setTodoDueDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={todoSaving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {todoSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Görev Ekle
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
