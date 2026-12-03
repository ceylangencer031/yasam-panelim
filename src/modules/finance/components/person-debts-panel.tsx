"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";
import type {
  PersonDebtDirection,
  PersonDebtItem,
} from "@/modules/finance/person-debts-types";

export function PersonDebtsPanel({ hideBalances }: { hideBalances: boolean }) {
  const { personDebts, savePersonDebts, currency } = useAppData();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [personName, setPersonName] = useState("");
  const [direction, setDirection] = useState<PersonDebtDirection>("receivable");
  const [amountStr, setAmountStr] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<
    "open" | "receivable" | "payable" | "settled"
  >("open");

  const [partialId, setPartialId] = useState<string | null>(null);
  const [partialStr, setPartialStr] = useState("");

  const mask = (n: number) =>
    hideBalances ? "••••••" : formatCurrency(n, currency);
  const todayIso = getTodayIsoDate();

  const summary = useMemo(() => {
    let receivableRemaining = 0;
    let payableRemaining = 0;
    for (const item of personDebts) {
      if (item.settledAt) continue;
      const rem = Math.max(
        Math.round((item.totalAmount - item.paidAmount) * 100) / 100,
        0
      );
      if (item.direction === "receivable") receivableRemaining += rem;
      else payableRemaining += rem;
    }
    receivableRemaining = Math.round(receivableRemaining * 100) / 100;
    payableRemaining = Math.round(payableRemaining * 100) / 100;
    return {
      receivableRemaining,
      payableRemaining,
      net: Math.round((receivableRemaining - payableRemaining) * 100) / 100,
    };
  }, [personDebts]);

  const filteredItems = useMemo(() => {
    return personDebts.filter((item) => {
      if (filter === "settled") return Boolean(item.settledAt);
      if (item.settledAt) return false;
      if (filter === "receivable") return item.direction === "receivable";
      if (filter === "payable") return item.direction === "payable";
      return true;
    });
  }, [personDebts, filter]);

  function resetForm() {
    setEditingId(null);
    setPersonName("");
    setDirection("receivable");
    setAmountStr("");
    setDueDate("");
    setNote("");
    setFormOpen(false);
  }

  function startEdit(item: PersonDebtItem) {
    setEditingId(item.id);
    setPersonName(item.personName);
    setDirection(item.direction);
    setAmountStr(String(item.totalAmount));
    setDueDate(item.dueDate ?? "");
    setNote(item.note ?? "");
    setFormOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = Number(
      amountStr.trim().replace(/\./g, "").replace(",", ".")
    );
    if (!personName.trim() || !Number.isFinite(cleaned) || cleaned <= 0) return;

    const roundedAmount = Math.round(cleaned * 100) / 100;

    if (editingId) {
      const next = personDebts.map((x) => {
        if (x.id !== editingId) return x;
        const clampedPaid = Math.min(x.paidAmount, roundedAmount);
        return {
          ...x,
          personName: personName.trim(),
          direction,
          totalAmount: roundedAmount,
          paidAmount: clampedPaid,
          dueDate: dueDate || null,
          note: note.trim(),
          settledAt:
            clampedPaid >= roundedAmount
              ? x.settledAt ?? new Date().toISOString()
              : null,
        };
      });
      void savePersonDebts(next);
      resetForm();
      return;
    }

    const nextItem: PersonDebtItem = {
      id: `pd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      personName: personName.trim(),
      direction,
      totalAmount: roundedAmount,
      paidAmount: 0,
      dueDate: dueDate || null,
      note: note.trim(),
      createdAt: new Date().toISOString(),
      settledAt: null,
    };
    void savePersonDebts([nextItem, ...personDebts]);
    resetForm();
  }

  function handleRecordPartial(item: PersonDebtItem) {
    const val = Number(partialStr.trim().replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(val) || val <= 0) return;
    const nextPaid = Math.min(
      item.totalAmount,
      Math.round((item.paidAmount + val) * 100) / 100
    );
    const isNowSettled = nextPaid >= item.totalAmount;
    const next = personDebts.map((x) =>
      x.id === item.id
        ? {
            ...x,
            paidAmount: nextPaid,
            settledAt: isNowSettled ? new Date().toISOString() : null,
          }
        : x
    );
    void savePersonDebts(next);
    setPartialId(null);
    setPartialStr("");
  }

  function handleSettle(item: PersonDebtItem) {
    const next = personDebts.map((x) =>
      x.id === item.id
        ? {
            ...x,
            paidAmount: x.totalAmount,
            settledAt: new Date().toISOString(),
          }
        : x
    );
    void savePersonDebts(next);
  }

  function handleReopen(item: PersonDebtItem) {
    const next = personDebts.map((x) =>
      x.id === item.id ? { ...x, paidAmount: 0, settledAt: null } : x
    );
    void savePersonDebts(next);
  }

  function handleDelete(id: string) {
    void savePersonDebts(personDebts.filter((x) => x.id !== id));
    if (editingId === id) {
      resetForm();
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Borç / Alacak Defteri (Kişiler)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Arkadaş veya aileyle olan borç/alacak, kısmi ödeme ve vade takibi
            </p>
          </div>
        </div>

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
          className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Kişi Ekle
        </button>
      </div>

      {/* Özet Şeridi */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Alacağım</p>
          <p className="mt-1 text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums sm:text-base">
            {mask(summary.receivableRemaining)}
          </p>
        </div>
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Borcum</p>
          <p className="mt-1 text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums sm:text-base">
            {mask(summary.payableRemaining)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/60 p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Net Durum</p>
          <p
            className={`mt-1 text-sm font-bold tabular-nums sm:text-base ${
              summary.net >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {summary.net > 0 ? "+" : ""}
            {mask(summary.net)}
          </p>
        </div>
      </div>

      {/* Yeni Kişi / Düzenleme Formu */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="grid gap-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 p-3.5 sm:grid-cols-6"
        >
          <input
            type="text"
            required
            placeholder="Kişi adı (ör. Ahmet, Erdem Abi)"
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:col-span-2"
          />
          <select
            value={direction}
            onChange={(e) =>
              setDirection(
                e.target.value === "payable" ? "payable" : "receivable"
              )
            }
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
          >
            <option value="receivable">Alacağım var</option>
            <option value="payable">Borcum var</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            required
            placeholder={`Tutar (${currency})`}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs tabular-nums"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            title="Vade tarihi (opsiyonel)"
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
          />
          <div className="flex gap-1.5">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {editingId ? "Güncelle" : "Kaydet"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-muted)] cursor-pointer"
              >
                İptal
              </button>
            )}
          </div>
          <input
            type="text"
            placeholder="Not (opsiyonel — ör. Elden verildi)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs sm:col-span-6"
          />
        </form>
      )}

      {/* Filtre Çipleri */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {(
          [
            ["open", "Açık Kayıtlar"],
            ["receivable", "Alacağım"],
            ["payable", "Borcum"],
            ["settled", "Kapananlar"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer ${
              filter === key
                ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Liste */}
      {filteredItems.length === 0 ? (
        <p className="rounded-xl bg-[var(--bg-page)]/60 py-6 text-center text-xs text-[var(--text-muted)]">
          Bu görünümde kayıt bulunmuyor.
        </p>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const remaining = Math.max(
              Math.round((item.totalAmount - item.paidAmount) * 100) / 100,
              0
            );
            const pct =
              item.totalAmount > 0
                ? Math.min(100, Math.round((item.paidAmount / item.totalAmount) * 100))
                : 0;
            const isOverdue =
              !item.settledAt && Boolean(item.dueDate && item.dueDate < todayIso);
            const isDueToday =
              !item.settledAt && Boolean(item.dueDate && item.dueDate === todayIso);

            return (
              <div
                key={item.id}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/60 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.personName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          item.direction === "receivable"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {item.direction === "receivable"
                          ? "Alacağım"
                          : "Borcum"}
                      </span>
                      {item.dueDate && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isOverdue
                              ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                              : isDueToday
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                          }`}
                        >
                          {isOverdue
                            ? `Gecikti (${formatDateTr(item.dueDate)})`
                            : isDueToday
                              ? "Vade Bugün"
                              : `Vade: ${formatDateTr(item.dueDate)}`}
                        </span>
                      )}
                    </div>
                    {item.note && (
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {item.note}
                      </p>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
                    <p
                      className={`text-sm font-bold ${
                        item.settledAt
                          ? "text-[var(--text-muted)] line-through"
                          : item.direction === "receivable"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {mask(item.settledAt ? item.totalAmount : remaining)}
                    </p>
                    {item.paidAmount > 0 && !item.settledAt && (
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Ödenen: {mask(item.paidAmount)} / {mask(item.totalAmount)}
                      </p>
                    )}
                  </div>
                </div>

                {item.paidAmount > 0 && !item.settledAt && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}

                {partialId === item.id && !item.settledAt && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ödenen tutar"
                      value={partialStr}
                      onChange={(e) => setPartialStr(e.target.value)}
                      className="w-36 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleRecordPartial(item)}
                      className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Ekle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPartialId(null);
                        setPartialStr("");
                      }}
                      className="rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer"
                    >
                      İptal
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[var(--border-default)]/60 pt-2">
                  {!item.settledAt ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setPartialId(item.id);
                          setPartialStr("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        <Coins className="h-3 w-3 text-amber-500" />
                        Kısmi Ödeme
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSettle(item)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Kapat
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleReopen(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Tekrar Aç
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    aria-label="Kaydı düzenle"
                    title="Düzenle"
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Kaydı sil"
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
    </section>
  );
}
