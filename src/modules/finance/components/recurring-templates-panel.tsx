"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  Undo2,
  Zap,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { getBillingCycleRange } from "@/modules/finance/accounts-types";
import {
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";
import type { RecurringTemplate } from "@/modules/finance/recurring-types";

export type { RecurringTemplate };

export function RecurringTemplatesPanel() {
  const {
    accounts,
    categories,
    transactions,
    currency,
    cycleStartDay,
    createTransaction,
    deleteTransaction,
    recurringTemplates: templates,
    saveRecurringTemplates,
  } = useAppData();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [amountStr, setAmountStr] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [dayOfMonth, setDayOfMonth] = useState("1");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const defaultAccountId = accountId || accounts[0]?.id || "";
  const currentCycle = useMemo(
    () => getBillingCycleRange(cycleStartDay, 0),
    [cycleStartDay]
  );

  // Bu dönem (cycle) içinde işlenmiş olan şablonların gerçek işlem kayıtlarını bul
  const appliedTxByTemplateId = useMemo(() => {
    const map = new Map<string, (typeof transactions)[number]>();
    for (const tpl of templates) {
      const normalizedTitle = tpl.title.trim().toLowerCase();
      const match = transactions.find(
        (t) =>
          t.type === tpl.type &&
          t.transaction_date >= currentCycle.startDate &&
          t.transaction_date <= currentCycle.endDate &&
          t.title.trim().toLowerCase() === normalizedTitle &&
          (Math.abs(t.amount - tpl.amount) < 0.01 ||
            (t.note ?? "").includes("Sabit şablondan"))
      );
      if (match) {
        map.set(tpl.id, match);
      }
    }
    return map;
  }, [templates, transactions, currentCycle]);

  const appliedCount = appliedTxByTemplateId.size;
  const pendingTemplates = templates.filter(
    (t) => !appliedTxByTemplateId.has(t.id)
  );

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setType("expense");
    setAmountStr("");
    setAccountId("");
    setCategoryId("");
    setDayOfMonth("1");
    setFormOpen(false);
  }

  function startEdit(tpl: RecurringTemplate) {
    setEditingId(tpl.id);
    setTitle(tpl.title);
    setType(tpl.type);
    setAmountStr(String(tpl.amount));
    setAccountId(tpl.accountId);
    setCategoryId(tpl.categoryId);
    setDayOfMonth(String(tpl.dayOfMonth));
    setFormOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = Number(
      amountStr.trim().replace(/\./g, "").replace(",", ".")
    );
    if (!title.trim() || !Number.isFinite(cleaned) || cleaned <= 0) return;
    if (!defaultAccountId) return;

    const safeDay = Math.min(28, Math.max(1, Number(dayOfMonth) || 1));

    if (editingId) {
      const next = templates.map((t) =>
        t.id === editingId
          ? {
              ...t,
              title: title.trim(),
              type,
              amount: cleaned,
              accountId: defaultAccountId,
              categoryId: type === "expense" ? categoryId : "",
              dayOfMonth: safeDay,
            }
          : t
      );
      void saveRecurringTemplates(next);
      setStatusMsg(`"${title.trim()}" şablonu güncellendi.`);
      resetForm();
      return;
    }

    const nextItem: RecurringTemplate = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title.trim(),
      type,
      amount: cleaned,
      accountId: defaultAccountId,
      categoryId: type === "expense" ? categoryId : "",
      dayOfMonth: safeDay,
    };
    const next = [nextItem, ...templates];
    void saveRecurringTemplates(next);
    resetForm();
  }

  function handleDelete(id: string) {
    const next = templates.filter((t) => t.id !== id);
    void saveRecurringTemplates(next);
    if (editingId === id) {
      resetForm();
    }
  }

  async function applyTemplate(tpl: RecurringTemplate) {
    setBusyId(tpl.id);
    setStatusMsg(null);
    const accExists = accounts.some((a) => a.id === tpl.accountId);
    const targetAccount = accExists ? tpl.accountId : accounts[0]?.id;
    if (!targetAccount) {
      setBusyId(null);
      setStatusMsg("Önce bir hesap oluşturun.");
      return;
    }

    const res = await createTransaction({
      type: tpl.type,
      accountId: targetAccount,
      categoryId: tpl.type === "expense" ? tpl.categoryId || null : null,
      title: tpl.title,
      note: "Sabit şablondan eklendi",
      amount: tpl.amount,
      transactionDate: getTodayIsoDate(),
    });
    setBusyId(null);
    if (res.ok) {
      setStatusMsg(`"${tpl.title}" bugüne işlendi.`);
    } else {
      setStatusMsg(res.message);
    }
  }

  async function unapplyTemplate(tpl: RecurringTemplate, txId: string) {
    setBusyId(tpl.id);
    setStatusMsg(null);
    const res = await deleteTransaction(txId);
    setBusyId(null);
    if (res.ok) {
      setStatusMsg(`"${tpl.title}" işlemden kaldırıldı ve bakiye geri alındı.`);
    } else {
      setStatusMsg(res.message);
    }
  }

  async function applyAll() {
    if (pendingTemplates.length === 0) return;
    setBusyId("__all__");
    setStatusMsg(null);
    let okCount = 0;
    for (const tpl of pendingTemplates) {
      const accExists = accounts.some((a) => a.id === tpl.accountId);
      const targetAccount = accExists ? tpl.accountId : accounts[0]?.id;
      if (!targetAccount) continue;
      const res = await createTransaction({
        type: tpl.type,
        accountId: targetAccount,
        categoryId: tpl.type === "expense" ? tpl.categoryId || null : null,
        title: tpl.title,
        note: "Sabit şablondan toplu eklendi",
        amount: tpl.amount,
        transactionDate: getTodayIsoDate(),
      });
      if (res.ok) okCount++;
    }
    setBusyId(null);
    setStatusMsg(`${okCount} bekleyen sabit şablon işlendi.`);
  }

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Repeat className="h-4 w-4 text-[var(--accent)]" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Tekrarlayan Sabit Şablonlar
              </h3>
              {templates.length > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    appliedCount === templates.length
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {appliedCount}/{templates.length} bu dönem işlendi
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Dönem ({currentCycle.label}) · Kira, fatura, abonelik veya maaşı
              tek tıkla işleyin ya da geri alın
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pendingTemplates.length > 0 && (
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void applyAll()}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {busyId === "__all__" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
              Bekleyenleri İşle ({pendingTemplates.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (formOpen && editingId) {
                resetForm();
              } else {
                setEditingId(null);
                setFormOpen((v) => !v);
              }
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Şablon
          </button>
        </div>
      </div>

      {statusMsg && (
        <p className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          {statusMsg}
        </p>
      )}

      {formOpen && (
        <form
          onSubmit={handleSave}
          className="mt-3 grid gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 p-3 sm:grid-cols-6"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: Ev Kirası, İnternet"
            required
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] sm:col-span-2"
          />
          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value === "income" ? "income" : "expense")
            }
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="expense">Gider</option>
            <option value="income">Gelir</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            placeholder="Tutar (₺)"
            required
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          />
          <select
            value={defaultAccountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            {type === "expense" && categories.length > 0 && (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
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
              type="number"
              min={1}
              max={28}
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(e.target.value)}
              title="Ayın günü"
              className="w-12 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {editingId ? "Kaydet" : "Ekle"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                İptal
              </button>
            )}
          </div>
        </form>
      )}

      {templates.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => {
            const acc = accounts.find((a) => a.id === tpl.accountId);
            const appliedTx = appliedTxByTemplateId.get(tpl.id) ?? null;
            return (
              <div
                key={tpl.id}
                className={`flex flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  appliedTx
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-[var(--border-default)] bg-[var(--bg-page)]/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                      {tpl.title}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      <span
                        className={
                          tpl.type === "income"
                            ? "font-semibold text-emerald-500"
                            : "font-semibold text-rose-500"
                        }
                      >
                        {tpl.type === "income" ? "+" : "-"}
                        {formatCurrency(tpl.amount, currency)}
                      </span>{" "}
                      · {acc?.name || "Hesap"} · Ayın {tpl.dayOfMonth}.
                    </p>
                  </div>
                  {appliedTx ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" />
                      İşlendi ({formatDateTr(appliedTx.transaction_date)})
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      <Clock className="h-3 w-3" />
                      İşlenmedi
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1 border-t border-[var(--border-default)]/60 pt-2">
                  {appliedTx ? (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void unapplyTemplate(tpl, appliedTx.id)}
                      title="Bu şablonun eklediği işlemi sil ve bakiyeyi geri al"
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === tpl.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Undo2 className="h-3 w-3" />
                      )}
                      İşlemden Kaldır
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void applyTemplate(tpl)}
                      title="Bu işlemi bugüne ekle"
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {busyId === tpl.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Plus className="h-3 w-3" />
                      )}
                      İşle
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEdit(tpl)}
                    aria-label="Şablonu düzenle"
                    title="Şablonu düzenle"
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl.id)}
                    aria-label="Şablonu sil"
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
