"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import {
  ChevronLeft,
  Pencil,
  MinusSquare,
  PlusSquare,
  Equal,
  Scale,
  Trash2,
  Plus,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { ActionState } from "@/modules/auth/actions";
import type { AccountDetailData } from "@/modules/finance/accounts-queries";
import {
  deleteAccountAction,
  deleteTransactionAction,
  reconcileAccountAction,
  recordCardDirectPaymentAction,
  updateAccountAction,
} from "@/modules/finance/accounts-actions";
import { formatCurrency, formatDateTr, getTodayIsoDate } from "@/modules/finance/format";
import { AccountIconBadge } from "./account-icon";
import { AddTransactionModal } from "./quick-transaction-modal";

const initialState: ActionState = { status: "idle", message: "" };

export function AccountDetailView({ data }: { data: AccountDetailData }) {
  const router = useRouter();
  const account = data.account!;
  const isCard = account.account_type === "credit_card";

  const [filterMode, setFilterMode] = useState<
    "none" | "purchases" | "payments" | "all"
  >("all");
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [isDeleting, startDelete] = useTransition();
  const [feedback, setFeedback] = useState<ActionState>(initialState);

  const [payState, payAction, isPaying] = useActionState(
    async (prev: ActionState, fd: FormData) => {
      const res = await recordCardDirectPaymentAction(prev, fd);
      if (res.status === "success") {
        setPayModalOpen(false);
        setFeedback(res);
      }
      return res;
    },
    initialState
  );

  const [recState, recAction, isReconciling] = useActionState(
    async (prev: ActionState, fd: FormData) => {
      const res = await reconcileAccountAction(prev, fd);
      if (res.status === "success") {
        setReconcileOpen(false);
        setFeedback(res);
      }
      return res;
    },
    initialState
  );

  const [editState, editAction, isEditing] = useActionState(
    async (prev: ActionState, fd: FormData) => {
      const res = await updateAccountAction(prev, fd);
      if (res.status === "success") {
        setEditOpen(false);
        setFeedback(res);
      }
      return res;
    },
    initialState
  );

  // Kredi kartı hesaplamaları (IMG_0490.png düzeni)
  const usedLimitPct =
    isCard && account.credit_limit > 0
      ? Math.min((account.balance / account.credit_limit) * 100, 100)
      : 0;
  const availableLimit = isCard
    ? Math.max(account.credit_limit - account.balance, 0)
    : 0;

  const statementTotal =
    account.cycle_statement_total > 0
      ? account.cycle_statement_total
      : account.balance + account.cycle_paid_amount;
  const paidPct =
    statementTotal > 0
      ? Math.min((account.cycle_paid_amount / statementTotal) * 100, 100)
      : 0;

  const filteredTx = data.transactions.filter((tx) => {
    if (filterMode === "purchases") return tx.type === "expense";
    if (filterMode === "payments")
      return tx.type === "payment" || tx.type === "income";
    return true;
  });

  return (
    <div className="space-y-5 pb-16">
      {/* Üst Bar: Geri | Detaylar | Düzenle */}
      <div className="flex items-center justify-between">
        <Link
          href="/finans"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
        >
          <ChevronLeft className="h-4 w-4" />
          Geri
        </Link>

        <h1 className="text-base font-semibold text-[var(--text-primary)]">
          Detaylar
        </h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setReconcileOpen(true)}
            title="Hesap Mutabakatı"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5" />
            Mutabakat
          </button>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            aria-label="Hesabı Düzenle"
            className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </div>

      {feedback.status !== "idle" && feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
            feedback.status === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
          }`}
        >
          {feedback.status === "error" ? (
            <AlertCircle className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Mevcut Döngü Etiketi */}
      {data.cycles && (
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Mevcut: {data.cycles.currentCycle.fullLabel}
        </p>
      )}

      {/* Ana Hesap Kartı (IMG_0490 üst kartı) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AccountIconBadge
              icon={account.icon}
              color={account.color}
              isFavorite={account.is_favorite}
              size="lg"
            />
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              {account.name}
            </h2>
          </div>

          <span
            className={`text-xl font-bold tabular-nums ${
              isCard
                ? "text-[var(--danger)]"
                : account.balance < 0
                  ? "text-[var(--danger)]"
                  : "text-[var(--text-primary)]"
            }`}
          >
            {formatCurrency(account.balance, data.currency)}
          </span>
        </div>

        {isCard && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>
                Limit:{" "}
                <strong className="text-[var(--text-secondary)] tabular-nums">
                  {formatCurrency(account.credit_limit, data.currency)}
                </strong>
              </span>
              <span>
                Mevcut:{" "}
                <strong className="text-[var(--text-secondary)] tabular-nums">
                  {formatCurrency(availableLimit, data.currency)}
                </strong>
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--text-primary)] transition-all"
                style={{ width: `${usedLimitPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Son Faturalandırma Döngüsü (Kredi Kartları için — IMG_0490 orta kartı) */}
      {isCard && data.cycles && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-[var(--text-secondary)]">
            Son Faturalandırma Döngüsü
          </h3>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  {data.cycles.previousCycle.fullLabel}
                </span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(statementTotal, data.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Kalan borç</span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(account.balance, data.currency)}
                </span>
              </div>
            </div>

            {/* Ödenen / Toplam İlerleme Çubuğu */}
            <div className="space-y-1.5">
              <div className="relative h-7 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--success)] transition-all"
                  style={{ width: `${Math.max(paidPct, account.cycle_paid_amount > 0 ? 6 : 0)}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(account.cycle_paid_amount, data.currency)} /{" "}
                  {formatCurrency(statementTotal, data.currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <span>Ödenen</span>
                <span>Toplam</span>
              </div>
            </div>

            <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-3">
              <p className="text-xs text-[var(--text-muted)]">
                Son ödeme tarihi{" "}
                <strong className="text-[var(--text-primary)]">
                  {data.cycles.dueDateLabel}
                </strong>
              </p>

              <button
                id="btn-card-make-payment"
                type="button"
                onClick={() => setPayModalOpen(true)}
                className="inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-7 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Ödeme Yap
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3 Hızlı Filtre Satırı (IMG_0490 alt kartı) */}
      <section className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setFilterMode("purchases")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition-colors cursor-pointer ${
            filterMode === "purchases"
              ? "bg-[var(--bg-subtle)]"
              : "hover:bg-[var(--bg-page)]"
          }`}
        >
          <MinusSquare className="h-4 w-4 text-[var(--danger)]" />
          <span className="text-[var(--danger)]">
            Satın Alınanları / Harcamaları Görüntüle
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode("payments")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition-colors cursor-pointer ${
            filterMode === "payments"
              ? "bg-[var(--bg-subtle)]"
              : "hover:bg-[var(--bg-page)]"
          }`}
        >
          <PlusSquare className="h-4 w-4 text-[var(--success)]" />
          <span className="text-[var(--success)]">
            Ödemeleri / Gelirleri Görüntüle
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode("all")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition-colors cursor-pointer ${
            filterMode === "all"
              ? "bg-[var(--bg-subtle)]"
              : "hover:bg-[var(--bg-page)]"
          }`}
        >
          <Equal className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-[var(--accent)]">Tüm İşlemleri Görüntüle</span>
        </button>
      </section>

      {/* Mevcut Dönem Özeti */}
      {isCard && data.cycles && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-sm">
          <span className="text-[var(--text-secondary)]">
            {data.cycles.currentCycle.fullLabel}
          </span>
          <span className="font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(data.currentCycleSpent, data.currency)}
          </span>
        </div>
      )}

      {/* Hesaba Ait İşlem Listesi */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          İşlemler ({filteredTx.length})
        </h3>

        {filteredTx.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
            Bu filtrede işlem bulunmuyor.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {filteredTx.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                    {tx.title}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {formatDateTr(tx.transaction_date)}
                    {tx.note ? ` · ${tx.note}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      tx.type === "payment" || tx.type === "income"
                        ? "text-[var(--success)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {formatCurrency(tx.amount, data.currency)}
                  </span>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() =>
                      startDelete(async () => {
                        const res = await deleteTransactionAction(tx.id);
                        setFeedback(res);
                      })
                    }
                    className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sağ Alt Yüzen + Butonu */}
      <button
        type="button"
        onClick={() => setAddTxOpen(true)}
        aria-label="Bu hesaba işlem ekle"
        className="fixed bottom-20 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg transition-transform hover:scale-105 md:bottom-8 md:right-8 cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* İşlem Ekleme Modalı */}
      <AddTransactionModal
        open={addTxOpen}
        onClose={() => setAddTxOpen(false)}
        accounts={[account, ...data.otherAccounts]}
        categories={data.categories}
        currency={data.currency}
        defaultAccountId={account.id}
      />

      {/* Kart Ödeme Modalı */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {account.name} — Ödeme Yap
              </h3>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form action={payAction} className="mt-4 space-y-3.5">
              <input type="hidden" name="cardId" value={account.id} />
              {payState.status === "error" && (
                <p className="text-xs text-[var(--danger)]">{payState.message}</p>
              )}
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  Ödeme Tutarı ({data.currency})
                </label>
                <input
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  required
                  defaultValue={String(account.balance)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-lg font-semibold tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  Hangi Hesaptan Ödendi? (İsteğe bağlı)
                </label>
                <select
                  name="fromAccountId"
                  defaultValue=""
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                >
                  <option value="">Sadece kart borcundan düş</option>
                  {data.otherAccounts
                    .filter((a) => a.account_type !== "credit_card")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatCurrency(a.balance, data.currency)})
                      </option>
                    ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">Tarih</label>
                <input
                  name="paymentDate"
                  type="date"
                  defaultValue={getTodayIsoDate()}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={isPaying}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {isPaying && <Loader2 className="h-4 w-4 animate-spin" />}
                Ödemeyi Onayla
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Hesap Mutabakatı Modalı */}
      {reconcileOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Hesap Mutabakatı
              </h3>
              <button
                type="button"
                onClick={() => setReconcileOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Bankadaki güncel gerçek bakiyeyi/borcu girin; aradaki fark otomatik
              olarak &quot;Hesap mutabakatı&quot; kaydıyla eşitlenir.
            </p>
            <form action={recAction} className="mt-4 space-y-3.5">
              <input type="hidden" name="accountId" value={account.id} />
              {recState.status === "error" && (
                <p className="text-xs text-[var(--danger)]">{recState.message}</p>
              )}
              <input
                name="targetBalance"
                type="text"
                inputMode="decimal"
                required
                defaultValue={String(account.balance)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-lg font-semibold tabular-nums"
              />
              <button
                type="submit"
                disabled={isReconciling}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {isReconciling && <Loader2 className="h-4 w-4 animate-spin" />}
                Bakiyeyi Eşitle
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Hesap Düzenle & Sil Modalı */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Hesabı Düzenle
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form action={editAction} className="mt-4 space-y-3.5">
              <input type="hidden" name="accountId" value={account.id} />
              <input
                type="hidden"
                name="accountType"
                value={account.account_type}
              />
              <input type="hidden" name="icon" value={account.icon} />
              <input type="hidden" name="color" value={account.color} />
              <input type="hidden" name="balance" value={String(account.balance)} />

              {editState.status === "error" && (
                <p className="text-xs text-[var(--danger)]">{editState.message}</p>
              )}

              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  Hesap Adı
                </label>
                <input
                  name="name"
                  required
                  defaultValue={account.name}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
                />
              </div>

              {isCard && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-muted)]">
                      Limit
                    </label>
                    <input
                      name="creditLimit"
                      type="text"
                      inputMode="decimal"
                      defaultValue={String(account.credit_limit)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-muted)]">
                      Son Ekstre Toplamı
                    </label>
                    <input
                      name="cycleStatementTotal"
                      type="text"
                      inputMode="decimal"
                      defaultValue={String(account.cycle_statement_total)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-muted)]">
                      Ödenen Tutar
                    </label>
                    <input
                      name="cyclePaidAmount"
                      type="text"
                      inputMode="decimal"
                      defaultValue={String(account.cycle_paid_amount)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-muted)]">
                      Kesim / Son Ödeme Günü
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        name="statementDay"
                        type="number"
                        min={1}
                        max={31}
                        defaultValue={account.statement_day}
                        className="w-1/2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-2 text-sm"
                      />
                      <input
                        name="dueDay"
                        type="number"
                        min={1}
                        max={31}
                        defaultValue={account.due_day}
                        className="w-1/2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  name="isFavorite"
                  defaultChecked={account.is_favorite}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Favori hesap (yıldızlı)
              </label>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() =>
                    startDelete(async () => {
                      await deleteAccountAction(account.id);
                      router.push("/finans");
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--danger)] hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hesabı Sil
                </button>
                <button
                  type="submit"
                  disabled={isEditing}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  {isEditing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
