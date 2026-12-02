"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  Pencil,
  MinusSquare,
  PlusSquare,
  Equal,
  Scale,
  Trash2,
  Plus,
  X,
  Loader2,
  Camera,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { getCreditCardCycles } from "@/modules/finance/accounts-types";
import {
  formatCountdownLabel,
  getCreditCardReminderInfo,
} from "@/modules/finance/credit-card-reminders";
import {
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";
import { AccountIconBadge } from "@/modules/finance/components/account-icon";
import { FinanceScreenshotModal } from "@/modules/finance/components/finance-screenshot-modal";

function parseTurkishNumber(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return NaN;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  if (cleaned.includes(",")) {
    return Number(cleaned.replace(",", "."));
  }
  return Number(cleaned);
}

export default function AccountDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    accounts,
    transactions,
    installmentPlans,
    categories,
    loading,
    currency,
    recordCardPayment,
    reconcileAccount,
    updateAccount,
    deleteAccount,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  } = useAppData();

  const account = accounts.find((a) => a.id === params.id) ?? null;
  const otherAccounts = accounts.filter((a) => a.id !== params.id);
  const isCard = account?.account_type === "credit_card";
  const linkedInstallments = useMemo(() => {
    if (!account) return [];
    return installmentPlans.filter((p) =>
      p.description.endsWith(` · ${account.name}`)
    );
  }, [account, installmentPlans]);

  const [filterMode, setFilterMode] = useState<
    "purchases" | "payments" | "all"
  >("all");
  const [payOpen, setPayOpen] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [screenshotOpen, setScreenshotOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // İşlem (isim/fiyat/tarih/not) düzenleme durumu
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editTxTitle, setEditTxTitle] = useState("");
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxNote, setEditTxNote] = useState("");

  // Ödeme / mutabakat / düzenleme inputları
  const [payAmount, setPayAmount] = useState("");
  const [payFromId, setPayFromId] = useState("");
  const [payDate, setPayDate] = useState(getTodayIsoDate);
  const [recTarget, setRecTarget] = useState("");

  const [editName, setEditName] = useState("");
  const [editLimit, setEditLimit] = useState("");
  const [editStmtTot, setEditStmtTot] = useState("");
  const [editPaid, setEditPaid] = useState("");
  const [editStmtDay, setEditStmtDay] = useState("15");
  const [editDueDay, setEditDueDay] = useState("24");
  const [editFav, setEditFav] = useState(false);

  // Hızlı işlem
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [txAmount, setTxAmount] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txNote, setTxNote] = useState("");
  const [txDate, setTxDate] = useState(getTodayIsoDate);

  const accountTx = useMemo(() => {
    if (!account) return [];
    return transactions.filter(
      (t) => t.account_id === account.id || t.to_account_id === account.id
    );
  }, [transactions, account]);

  const filteredTx = useMemo(() => {
    return accountTx.filter((t) => {
      if (filterMode === "purchases") return t.type === "expense";
      if (filterMode === "payments")
        return t.type === "payment" || t.type === "income";
      return true;
    });
  }, [accountTx, filterMode]);

  const cycles = useMemo(() => {
    if (!account || !isCard) return null;
    return getCreditCardCycles(account.statement_day, account.due_day);
  }, [account, isCard]);

  if (loading && !account) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 rounded-xl bg-[var(--bg-surface)]" />
        <div className="h-36 rounded-2xl bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!account) {
    return (
      <div className="space-y-4">
        <Link
          href="/finans"
          className="inline-flex items-center gap-1 text-sm text-[var(--accent)]"
        >
          <ChevronLeft className="h-4 w-4" /> Finansa Dön
        </Link>
        <p className="text-sm text-[var(--text-muted)]">Hesap bulunamadı.</p>
      </div>
    );
  }

  const usedPct =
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

  const currentCycleSpent = cycles
    ? accountTx
        .filter(
          (t) =>
            t.type === "expense" &&
            t.account_id === account.id &&
            t.transaction_date >= cycles.currentCycle.startDate &&
            t.transaction_date <= cycles.currentCycle.endDate
        )
        .reduce((s, t) => s + t.amount, 0)
    : 0;

  return (
    <div className="space-y-5 pb-20">
      <div className="flex items-center justify-between">
        <Link
          href="/finans"
          prefetch
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-medium"
        >
          <ChevronLeft className="h-4 w-4" />
          Geri
        </Link>

        <h1 className="text-base font-semibold">Detaylar</h1>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScreenshotOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Ekran Görüntüsü</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRecTarget(String(account.balance));
              setRecOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mutabakat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditName(account.name);
              setEditLimit(String(account.credit_limit));
              setEditStmtTot(String(account.cycle_statement_total));
              setEditPaid(String(account.cycle_paid_amount));
              setEditStmtDay(String(account.statement_day));
              setEditDueDay(String(account.due_day));
              setEditFav(account.is_favorite);
              setEditOpen(true);
            }}
            aria-label="Düzenle"
            className="rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 cursor-pointer"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </div>

      {cycles && (
        <p className="text-xs font-medium text-[var(--text-muted)]">
          Mevcut: {cycles.currentCycle.fullLabel}
        </p>
      )}

      {/* Üst Hesap Kartı */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AccountIconBadge
              icon={account.icon}
              color={account.color}
              isFavorite={account.is_favorite}
              size="lg"
            />
            <h2 className="text-lg font-semibold">{account.name}</h2>
          </div>
          <span
            className={`text-xl font-bold tabular-nums ${
              isCard || account.balance < 0
                ? "text-[var(--danger)]"
                : "text-[var(--text-primary)]"
            }`}
          >
            {formatCurrency(account.balance, currency)}
          </span>
        </div>

        {isCard && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>
                Limit:{" "}
                <strong className="text-[var(--text-secondary)] tabular-nums">
                  {formatCurrency(account.credit_limit, currency)}
                </strong>
              </span>
              <span>
                Mevcut:{" "}
                <strong className="text-[var(--text-secondary)] tabular-nums">
                  {formatCurrency(availableLimit, currency)}
                </strong>
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--text-primary)]"
                style={{ width: `${usedPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Son Faturalandırma Döngüsü (Kredi Kartı) */}
      {isCard && cycles && (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-[var(--text-secondary)]">
            Son Faturalandırma Döngüsü
          </h3>
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">
                  {cycles.previousCycle.fullLabel}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(statementTotal, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-muted)]">Kalan borç</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(account.balance, currency)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="relative h-7 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--success)]"
                  style={{
                    width: `${Math.max(paidPct, account.cycle_paid_amount > 0 ? 6 : 0)}%`,
                  }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">
                  {formatCurrency(account.cycle_paid_amount, currency)} /{" "}
                  {formatCurrency(statementTotal, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <span>Ödenen</span>
                <span>Toplam</span>
              </div>
            </div>

            {(() => {
              const cardReminder = getCreditCardReminderInfo(
                account,
                getTodayIsoDate()
              );
              if (!cardReminder) return null;
              return (
                <div className="space-y-3 border-t border-[var(--border-default)] pt-4">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/60 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Hesap Kesimine Kalan
                      </p>
                      <p
                        className={`mt-0.5 text-sm font-bold ${
                          cardReminder.daysUntilStatement <= 3
                            ? "text-sky-600 dark:text-sky-400"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {formatCountdownLabel(cardReminder.daysUntilStatement)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatDateTr(cardReminder.nextStatementIso)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/60 p-3">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Son Ödemeye Kalan
                      </p>
                      <p
                        className={`mt-0.5 text-sm font-bold ${
                          cardReminder.remainingDebt > 0 &&
                          cardReminder.daysUntilDue <= 2
                            ? "text-rose-600 dark:text-rose-400"
                            : cardReminder.remainingDebt > 0 &&
                                cardReminder.daysUntilDue <= 7
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-[var(--text-primary)]"
                        }`}
                      >
                        {formatCountdownLabel(cardReminder.daysUntilDue)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {formatDateTr(cardReminder.nextDueIso)}
                      </p>
                    </div>
                  </div>

                  {cardReminder.remainingDebt > 0 && (
                    <div
                      className={`rounded-xl border p-3 text-xs ${
                        cardReminder.paymentStatus === "min_covered"
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : cardReminder.daysUntilDue <= 2
                            ? "border-rose-500/30 bg-rose-500/5"
                            : "border-amber-500/30 bg-amber-500/5"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {cardReminder.paymentStatus === "min_covered"
                            ? "Asgari Ödeme Karşılandı"
                            : "Otomatik Ödeme Uyarısı"}
                        </span>
                        <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          Asgari Oran: %{cardReminder.minRatePct}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2 tabular-nums">
                        <div>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Asgari Tutar
                          </span>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {formatCurrency(
                              cardReminder.minimumPaymentAmount,
                              currency
                            )}
                          </p>
                        </div>
                        <div>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Tam Ödeme
                          </span>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {formatCurrency(
                              cardReminder.fullPaymentAmount,
                              currency
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {cardReminder.remainingDebt > 0 &&
                      cardReminder.paymentStatus !== "min_covered" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayAmount(
                              String(cardReminder.minimumPaymentAmount)
                            );
                            setPayOpen(true);
                          }}
                          className="inline-flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-page)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          Asgari Öde
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => {
                        setPayAmount(String(account.balance));
                        setPayOpen(true);
                      }}
                      className="inline-flex items-center justify-center rounded-full bg-[var(--accent)] px-7 py-2.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      Tamamını Öde
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* Bağlı Taksit Planları */}
      {linkedInstallments.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[var(--text-secondary)]">
              Bağlı Taksit Planları ({linkedInstallments.length})
            </h3>
            <Link
              href="/finans?sekme=installments"
              className="text-xs font-semibold text-[var(--accent)] hover:underline"
            >
              Taksitlere Git →
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {linkedInstallments.map((plan) => {
              const baseTitle = plan.description.replace(
                ` · ${account.name}`,
                ""
              );
              const nextPay = plan.payments.find((p) => !p.is_paid);
              const monthlyAmount = nextPay?.amount ?? plan.monthly_amount;
              const linkedCardTx = accountTx.find(
                (t) =>
                  t.type === "expense" &&
                  t.title.startsWith(baseTitle) &&
                  (t.note.startsWith("Aylık taksit") ||
                    t.note.startsWith("Taksitli alışveriş"))
              );
              return (
                <div
                  key={plan.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {baseTitle}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {plan.paidCount}/{plan.installment_count} ödendi
                      {plan.nextUnpaidDate
                        ? ` · Sonraki: ${formatDateTr(plan.nextUnpaidDate)}`
                        : " · Tamamlandı"}
                      {" · "}Kalan:{" "}
                      {formatCurrency(plan.remainingDebt, currency)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="text-right tabular-nums">
                      <p className="text-sm font-semibold text-[var(--danger)]">
                        {formatCurrency(monthlyAmount, currency)}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        aylık
                      </p>
                    </div>
                    {linkedCardTx ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          await deleteTransaction(linkedCardTx.id);
                          setSaving(false);
                        }}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        Borcu Kaldır
                      </button>
                    ) : (
                      nextPay && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            await createTransaction({
                              type: "expense",
                              accountId: account.id,
                              title: `${baseTitle} (${nextPay.installment_number}/${plan.installment_count} Taksit)`,
                              note: `Aylık taksit · Toplam ${plan.installment_count} ay`,
                              amount: nextPay.amount,
                              transactionDate: getTodayIsoDate(),
                            });
                            setSaving(false);
                          }}
                          className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          + Borca Ekle
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3 Hızlı Filtre Satırı */}
      <section className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
        <button
          type="button"
          onClick={() => setFilterMode("purchases")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium cursor-pointer ${
            filterMode === "purchases" ? "bg-[var(--bg-subtle)]" : ""
          }`}
        >
          <MinusSquare className="h-4 w-4 text-[var(--danger)]" />
          <span className="text-[var(--danger)]">
            Satın Alınanları Görüntüle
          </span>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("payments")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium cursor-pointer ${
            filterMode === "payments" ? "bg-[var(--bg-subtle)]" : ""
          }`}
        >
          <PlusSquare className="h-4 w-4 text-[var(--success)]" />
          <span className="text-[var(--success)]">Ödemeleri Görüntüle</span>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode("all")}
          className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium cursor-pointer ${
            filterMode === "all" ? "bg-[var(--bg-subtle)]" : ""
          }`}
        >
          <Equal className="h-4 w-4 text-[var(--accent)]" />
          <span className="text-[var(--accent)]">Tüm İşlemleri Görüntüle</span>
        </button>
      </section>

      {isCard && cycles && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-sm">
          <span className="text-[var(--text-secondary)]">
            {cycles.currentCycle.fullLabel}
          </span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(currentCycleSpent, currency)}
          </span>
        </div>
      )}

      {/* İşlemler */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          İşlemler ({filteredTx.length})
        </h3>
        {filteredTx.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
            İşlem bulunmuyor.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            {filteredTx.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{tx.title}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {formatDateTr(tx.transaction_date)}
                    {tx.note ? ` · ${tx.note}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      tx.type === "payment" || tx.type === "income"
                        ? "text-[var(--success)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {formatCurrency(tx.amount, currency)}
                  </span>
                  <button
                    type="button"
                    aria-label="İşlemi düzenle"
                    onClick={() => {
                      setEditingTxId(tx.id);
                      setEditTxTitle(tx.title);
                      setEditTxAmount(String(tx.amount));
                      setEditTxDate(tx.transaction_date);
                      setEditTxNote(tx.note ?? "");
                    }}
                    className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="İşlemi sil"
                    onClick={() => void deleteTransaction(tx.id)}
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

      {/* Yüzen + Butonu */}
      <button
        type="button"
        onClick={() => setAddTxOpen(true)}
        aria-label="İşlem ekle"
        className="fixed bottom-20 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg md:bottom-8 md:right-8 cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Hızlı İşlem Modalı */}
      {addTxOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">{account.name} — Yeni İşlem</h3>
              <button
                type="button"
                onClick={() => setAddTxOpen(false)}
                className="p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => setTxType("expense")}
                className={`rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  txType === "expense" ? "bg-[var(--bg-surface)]" : "text-[var(--text-muted)]"
                }`}
              >
                Harcama / Gider
              </button>
              <button
                type="button"
                onClick={() => setTxType("income")}
                className={`rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  txType === "income" ? "bg-[var(--bg-surface)]" : "text-[var(--text-muted)]"
                }`}
              >
                Gelir / Ödeme
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = parseTurkishNumber(txAmount);
                if (!Number.isFinite(amt) || amt <= 0) return;
                setSaving(true);
                await createTransaction({
                  type: txType,
                  accountId: account.id,
                  categoryId: txType === "expense" ? txCategoryId || null : null,
                  note: txNote,
                  amount: amt,
                  transactionDate: txDate,
                });
                setSaving(false);
                setTxAmount("");
                setTxNote("");
                setAddTxOpen(false);
              }}
              className="mt-4 space-y-3"
            >
              <input
                required
                autoFocus
                inputMode="decimal"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder={`Tutar (${currency})`}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-xl font-semibold tabular-nums"
              />
              {txType === "expense" && (
                <select
                  value={txCategoryId}
                  onChange={(e) => setTxCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
                >
                  <option value="">Genel</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <input
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Not"
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Ödeme Modalı */}
      {payOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">{account.name} — Ödeme</h3>
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = parseTurkishNumber(payAmount);
                if (!Number.isFinite(amt) || amt <= 0) return;
                setSaving(true);
                await recordCardPayment({
                  cardId: account.id,
                  fromAccountId: payFromId || null,
                  amount: amt,
                  paymentDate: payDate,
                });
                setSaving(false);
                setPayOpen(false);
              }}
              className="mt-4 space-y-3"
            >
              <input
                required
                inputMode="decimal"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-lg font-semibold tabular-nums"
              />
              <select
                value={payFromId}
                onChange={(e) => setPayFromId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                <option value="">Sadece kart borcundan düş</option>
                {otherAccounts
                  .filter((a) => a.account_type !== "credit_card")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatCurrency(a.balance, currency)})
                    </option>
                  ))}
              </select>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                Ödemeyi Onayla
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mutabakat Modalı */}
      {recOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">Hesap Mutabakatı</h3>
              <button
                type="button"
                onClick={() => setRecOpen(false)}
                className="p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const val = parseTurkishNumber(recTarget);
                if (!Number.isFinite(val)) return;
                setSaving(true);
                await reconcileAccount(account.id, val);
                setSaving(false);
                setRecOpen(false);
              }}
              className="mt-4 space-y-3"
            >
              <p className="text-xs text-[var(--text-muted)]">
                Ekran görüntüsünden veya işlemlerden gelen net tutar:{" "}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(
                    accountTx
                      .filter((t) => t.type === "expense")
                      .reduce((s, t) => s + t.amount, 0),
                    currency
                  )}
                </strong>
              </p>
              <input
                required
                inputMode="decimal"
                value={recTarget}
                onChange={(e) => setRecTarget(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-lg font-semibold tabular-nums"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    const txSum =
                      Math.round(
                        accountTx
                          .filter((t) => t.type === "expense")
                          .reduce((s, t) => s + t.amount, 0) * 100
                      ) / 100;
                    setSaving(true);
                    await reconcileAccount(account.id, txSum);
                    setSaving(false);
                    setRecOpen(false);
                  }}
                  className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-3 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
                >
                  İşlem Toplamına Eşitle
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-[var(--accent)] py-3 text-xs font-semibold text-white cursor-pointer"
                >
                  Bakiyeyi Eşitle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Düzenleme Modalı */}
      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">Hesabı Düzenle</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                await updateAccount(account.id, {
                  name: editName.trim() || account.name,
                  credit_limit: Math.max(parseTurkishNumber(editLimit) || 0, 0),
                  cycle_statement_total: Math.max(
                    parseTurkishNumber(editStmtTot) || 0,
                    0
                  ),
                  cycle_paid_amount: Math.max(
                    parseTurkishNumber(editPaid) || 0,
                    0
                  ),
                  statement_day: Number(editStmtDay) || 15,
                  due_day: Number(editDueDay) || 24,
                  is_favorite: editFav,
                });
                setSaving(false);
                setEditOpen(false);
              }}
              className="mt-4 space-y-3"
            >
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
              />
              {isCard && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    inputMode="decimal"
                    value={editLimit}
                    onChange={(e) => setEditLimit(e.target.value)}
                    placeholder="Limit"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <input
                    inputMode="decimal"
                    value={editStmtTot}
                    onChange={(e) => setEditStmtTot(e.target.value)}
                    placeholder="Son Ekstre"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <input
                    inputMode="decimal"
                    value={editPaid}
                    onChange={(e) => setEditPaid(e.target.value)}
                    placeholder="Ödenen"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={editStmtDay}
                      onChange={(e) => setEditStmtDay(e.target.value)}
                      className="w-1/2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={editDueDay}
                      onChange={(e) => setEditDueDay(e.target.value)}
                      className="w-1/2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-2 text-sm"
                    />
                  </div>
                </div>
              )}
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={editFav}
                  onChange={(e) => setEditFav(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Favori hesap (yıldızlı)
              </label>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await deleteAccount(account.id);
                    router.push("/finans");
                  }}
                  className="text-xs font-medium text-[var(--danger)] cursor-pointer"
                >
                  Hesabı Sil
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* İşlem (İsim / Fiyat / Tarih / Not) Düzenleme Modalı */}
      {editingTxId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">İşlemi Düzenle</h3>
              <button
                type="button"
                onClick={() => setEditingTxId(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = parseTurkishNumber(editTxAmount);
                if (!Number.isFinite(amt) || amt <= 0) return;
                setSaving(true);
                await updateTransaction(editingTxId, {
                  title: editTxTitle,
                  amount: amt,
                  transactionDate: editTxDate,
                  note: editTxNote,
                });
                setSaving(false);
                setEditingTxId(null);
              }}
              className="space-y-3"
            >
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">
                  Harcama / İşlem Adı
                </label>
                <input
                  type="text"
                  required
                  value={editTxTitle}
                  onChange={(e) => setEditTxTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">
                    Tutar (₺)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={editTxAmount}
                    onChange={(e) => setEditTxAmount(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">
                    Tarih
                  </label>
                  <input
                    type="date"
                    value={editTxDate}
                    onChange={(e) => setEditTxDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-muted)]">Not</label>
                <input
                  type="text"
                  value={editTxNote}
                  onChange={(e) => setEditTxNote(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Değişiklikleri Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Bu Hesaba Otomatik Ekleyen Ekran Görüntüsü Okuma Modalı */}
      <FinanceScreenshotModal
        open={screenshotOpen}
        onClose={() => setScreenshotOpen(false)}
        defaultAccountId={account.id}
      />
    </div>
  );
}
