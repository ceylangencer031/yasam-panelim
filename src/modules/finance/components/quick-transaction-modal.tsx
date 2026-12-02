"use client";

import { useActionState, useState } from "react";
import { X, Loader2, AlertCircle } from "lucide-react";
import type { CurrencyCode, ExpenseCategoryRow } from "@/core/types/database";
import type { ActionState } from "@/modules/auth/actions";
import {
  ACCOUNT_COLORS,
  type AccountIconKey,
  type AccountRow,
  type AccountType,
} from "@/modules/finance/accounts-types";
import {
  createAccountAction,
  createTransactionAction,
} from "@/modules/finance/accounts-actions";
import { getTodayIsoDate } from "@/modules/finance/format";

const initialState: ActionState = { status: "idle", message: "" };

export function AddTransactionModal({
  open,
  onClose,
  accounts,
  categories,
  currency,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  accounts: AccountRow[];
  categories: ExpenseCategoryRow[];
  currency: CurrencyCode;
  defaultAccountId?: string;
}) {
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );

  const [state, action, isPending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const res = await createTransactionAction(prev, formData);
      if (res.status === "success") {
        onClose();
      }
      return res;
    },
    initialState
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Yeni İşlem Ekle
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 İşlem Tipi */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1">
          {(
            [
              { id: "expense", label: "Gider" },
              { id: "income", label: "Gelir" },
              { id: "transfer", label: "Transfer / Ödeme" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTxType(item.id)}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                txType === item.id
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                  : "text-[var(--text-muted)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {accounts.length === 0 ? (
          <p className="mt-5 text-center text-sm text-[var(--text-muted)]">
            İşlem ekleyebilmek için önce en az 1 hesap (ör. Enpara, Ziraat
            Kredi) oluşturun.
          </p>
        ) : (
          <form action={action} className="mt-4 space-y-3.5">
            <input type="hidden" name="type" value={txType} />

            {state.status === "error" && state.message && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{state.message}</span>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Tutar ({currency})
              </label>
              <input
                name="amount"
                type="text"
                inputMode="decimal"
                required
                autoFocus
                placeholder="0,00"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-xl font-semibold text-[var(--text-primary)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                {txType === "transfer" ? "Gönderen Hesap" : "Hesap"}
              </label>
              <select
                name="accountId"
                defaultValue={defaultAccountId ?? accounts[0]?.id}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            {txType === "transfer" ? (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Hedef Hesap / Ödenecek Kart
                </label>
                <select
                  name="toAccountId"
                  defaultValue={
                    accounts.find((a) => a.id !== (defaultAccountId ?? accounts[0]?.id))
                      ?.id ?? accounts[0]?.id
                  }
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : txType === "expense" ? (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Kategori
                </label>
                <select
                  name="categoryId"
                  defaultValue={categories[0]?.id ?? ""}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Genel</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Başlık
                </label>
                <input
                  name="title"
                  type="text"
                  defaultValue="Genel Gelir"
                  placeholder="Örn. Maaş, Ek Gelir"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Tarih
                </label>
                <input
                  name="transactionDate"
                  type="date"
                  required
                  defaultValue={getTodayIsoDate()}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Not
                </label>
                <input
                  name="note"
                  type="text"
                  placeholder="İsteğe bağlı"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Kaydet
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function AddAccountModal({
  open,
  onClose,
  currency,
}: {
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
}) {
  const [accountType, setAccountType] = useState<AccountType>("bank");
  const [icon, setIcon] = useState<AccountIconKey>("wallet");
  const [color, setColor] = useState<string>(ACCOUNT_COLORS[0]);

  const [state, action, isPending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const res = await createAccountAction(prev, formData);
      if (res.status === "success") {
        onClose();
      }
      return res;
    },
    initialState
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Yeni Hesap Ekle
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form action={action} className="mt-4 space-y-3.5">
          {state.status === "error" && state.message && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{state.message}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Hesap Türü
            </label>
            <select
              name="accountType"
              value={accountType}
              onChange={(e) => {
                const next = e.target.value as AccountType;
                setAccountType(next);
                if (next === "credit_card") {
                  setIcon("credit-card");
                  setColor("#06b6d4");
                } else if (next === "bank") {
                  setIcon("landmark");
                  setColor("#10b981");
                } else if (next === "personal") {
                  setIcon("user");
                  setColor("#f59e0b");
                } else {
                  setIcon("wallet");
                  setColor("#2563eb");
                }
              }}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            >
              <option value="bank">Banka Hesabı (ör. Enpara, İş Bankası)</option>
              <option value="credit_card">Kredi Kartı (ör. Ziraat Kredi)</option>
              <option value="cash">Nakit / Cüzdan</option>
              <option value="personal">Kişisel Borç / Alacak (ör. Abim)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Hesap Adı
            </label>
            <input
              name="name"
              required
              placeholder={
                accountType === "credit_card"
                  ? "Örn. Ziraat Kredi"
                  : accountType === "personal"
                    ? "Örn. Abim"
                    : "Örn. Enpara, İş Bankası"
              }
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              {accountType === "credit_card"
                ? `Mevcut Kart Borcu (${currency})`
                : `Mevcut Bakiye (${currency}) — borçsa eksi (-) yazabilirsiniz`}
            </label>
            <input
              name="balance"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              placeholder="Örn. 4975 veya -30000"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] tabular-nums"
            />
          </div>

          {accountType === "credit_card" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Kart Limiti ({currency})
                  </label>
                  <input
                    name="creditLimit"
                    type="text"
                    inputMode="decimal"
                    placeholder="Örn. 90000"
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Son Ekstre Tutarı
                  </label>
                  <input
                    name="cycleStatementTotal"
                    type="text"
                    inputMode="decimal"
                    placeholder="Boşsa borç alınır"
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Hesap Kesim Günü
                  </label>
                  <input
                    name="statementDay"
                    type="number"
                    min={1}
                    max={31}
                    defaultValue={15}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Son Ödeme Günü
                  </label>
                  <input
                    name="dueDay"
                    type="number"
                    min={1}
                    max={31}
                    defaultValue={24}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </>
          )}

          {/* İkon & Renk */}
          <input type="hidden" name="icon" value={icon} />
          <input type="hidden" name="color" value={color} />
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Renk
            </span>
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full cursor-pointer ${
                    color === c
                      ? "ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                      : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              name="isFavorite"
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Favori hesap olarak üstte yıldızla göster
          </label>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Hesabı Oluştur
          </button>
        </form>
      </div>
    </div>
  );
}
