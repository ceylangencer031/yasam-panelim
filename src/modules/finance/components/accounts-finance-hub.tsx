"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import {
  Eye,
  EyeOff,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Trash2,
  BookOpen,
  PiggyBank,
  ListOrdered,
  PieChart,
  Wallet,
  Calendar,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type { ActionState } from "@/modules/auth/actions";
import type { UnifiedFinanceData } from "@/modules/finance/accounts-queries";
import type { AdvancedFinanceData } from "@/modules/finance/advanced-queries";
import {
  deleteCategoryBudgetAction,
  deleteTransactionAction,
  updateBillingCycleDayAction,
  upsertCategoryBudgetAction,
} from "@/modules/finance/accounts-actions";
import {
  createCategoryAction,
  deleteCategoryAction,
} from "@/modules/finance/actions";
import {
  CATEGORY_COLOR_PRESETS,
  formatCurrency,
} from "@/modules/finance/format";
import { AccountIconBadge } from "./account-icon";
import {
  AddAccountModal,
  AddTransactionModal,
} from "./quick-transaction-modal";
import { InstallmentsSection } from "./installments-section";
import { FinancialCalendarSection } from "./financial-calendar-section";

export type RedesignedFinanceTab =
  | "overview"
  | "budgets"
  | "transactions"
  | "reports";

const initialState: ActionState = { status: "idle", message: "" };

export function AccountsFinanceHub({
  data,
  advanced,
  initialTab = "overview",
}: {
  data: UnifiedFinanceData;
  advanced: AdvancedFinanceData;
  initialTab?: RedesignedFinanceTab;
}) {
  const [activeTab, setActiveTab] = useState<RedesignedFinanceTab>(initialTab);
  const [hideBalances, setHideBalances] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [cyclePickerOpen, setCyclePickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLOR_PRESETS[0]);
  const [feedback, setFeedback] = useState<ActionState>(initialState);
  const [isPending, startTransition] = useTransition();

  const [budgetState, budgetAction, isSavingBudget] = useActionState(
    upsertCategoryBudgetAction,
    initialState
  );
  const [catState, catAction, isSavingCat] = useActionState(
    createCategoryAction,
    initialState
  );

  const mask = (amount: number) =>
    hideBalances ? "••••••" : formatCurrency(amount, data.currency);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.groupedTransactions
      .map((group) => {
        const items = group.items.filter((tx) => {
          if (accountFilter !== "all" && tx.account_id !== accountFilter) {
            return false;
          }
          if (typeFilter !== "all" && tx.type !== typeFilter) {
            return false;
          }
          if (!q) return true;
          return (
            tx.title.toLowerCase().includes(q) ||
            tx.note.toLowerCase().includes(q) ||
            tx.accountName.toLowerCase().includes(q) ||
            (tx.categoryName?.toLowerCase().includes(q) ?? false)
          );
        });

        const dailyNet = items.reduce((sum, tx) => {
          if (tx.type === "income") return sum + tx.amount;
          if (tx.type === "expense") return sum - tx.amount;
          return sum;
        }, 0);

        return {
          ...group,
          items,
          dailyNet: Math.round(dailyNet * 100) / 100,
        };
      })
      .filter((g) => g.items.length > 0);
  }, [data.groupedTransactions, searchQuery, accountFilter, typeFilter]);

  if (!data.schemaReady) {
    return (
      <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-2">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">
          Yeni Finans Tabloları Kurulumu Bekleniyor
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Hesaplar, birleşik işlemler ve bütçeler tablolarını aktif etmek için{" "}
          <code>0002_accounts_and_transactions.sql</code> sorgusunu Supabase SQL
          Editor&apos;de bir kez çalıştırıp sayfayı yenileyin.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5 pb-20">
      {/* Üst Başlık ve Döngü Seçici (IMG_0488 üst şeridi) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
          <span>
            Hesaplar: {data.accounts.length}/{data.accounts.length}
          </span>
          <button
            type="button"
            onClick={() => setAddAccountOpen(true)}
            className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
          >
            + Hesap Ekle
          </button>
        </div>

        <div className="flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
          <Link
            href={`/finans?donem=${data.cycle.offset - 1}&sekme=${activeTab}`}
            aria-label="Önceki dönem"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setCyclePickerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>{data.cycle.label}</span>
          </button>
          <Link
            href={`/finans?donem=${data.cycle.offset + 1}&sekme=${activeTab}`}
            aria-label="Sonraki dönem"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)]"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Döngü Başlangıç Günü Seçici */}
      {cyclePickerOpen && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <span className="text-[var(--text-secondary)]">
            Aylık hesap döngünüz ayın kaçında başlasın? (ör. maaş/ekstre günü:
            15)
          </span>
          <div className="flex items-center gap-2">
            {[1, 5, 10, 15, 20, 25].map((day) => (
              <button
                key={day}
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await updateBillingCycleDayAction(day);
                    setFeedback(res);
                    setCyclePickerOpen(false);
                  })
                }
                className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                  data.cycleStartDay === day
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 Temiz Alt Sekme (IMG_0489 / IMG_0490 alt hap menüsü) */}
      <nav
        aria-label="Finans Sekmeleri"
        className="grid grid-cols-4 gap-1 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5"
      >
        {(
          [
            { id: "overview", label: "Genel Bakış", icon: BookOpen },
            { id: "budgets", label: "Bütçeler", icon: PiggyBank },
            { id: "transactions", label: "İşlemler", icon: ListOrdered },
            { id: "reports", label: "Raporlar", icon: PieChart },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-v2-${tab.id}`}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback(initialState);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors sm:flex-row sm:gap-2 sm:text-xs cursor-pointer ${
                active
                  ? "bg-[var(--bg-subtle)] text-[var(--accent)] font-semibold"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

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

      {/* ================================================================= */}
      {/* SEKME 1: GENEL BAKIŞ (IMG_0488.jpeg HESAPLAR KARTI)               */}
      {/* ================================================================= */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Hesaplar Kartı */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between pb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
                  Hesaplar
                </h2>
                <button
                  type="button"
                  onClick={() => setHideBalances((v) => !v)}
                  aria-label="Bakiyeleri gizle veya göster"
                  className="rounded-full p-1.5 text-[var(--accent)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  {hideBalances ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <button
                id="btn-open-add-account"
                type="button"
                onClick={() => setAddAccountOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Hesap Ekle
              </button>
            </div>

            {data.accounts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center space-y-3">
                <Wallet className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Henüz hesap eklemediniz
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Banka hesaplarınızı (ör. Enpara, İş Bankası), kredi
                  kartlarınızı (ör. Ziraat Kredi) veya kişisel borç/alacak
                  hesaplarınızı (ör. Abim) ekleyerek başlayın.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {data.accounts.map((acc) => {
                  const isCard = acc.account_type === "credit_card";
                  const isNegative = !isCard && acc.balance < 0;
                  return (
                    <Link
                      key={acc.id}
                      href={`/finans/hesap/${acc.id}`}
                      prefetch
                      className="flex items-center justify-between gap-3 py-3.5 transition-colors hover:opacity-85"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <AccountIconBadge
                          icon={acc.icon}
                          color={acc.color}
                          isFavorite={acc.is_favorite}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                            {acc.name}
                          </p>
                          {isCard && acc.credit_limit > 0 && (
                            <p className="text-xs text-[var(--text-muted)] tabular-nums">
                              Mevcut:{" "}
                              {hideBalances
                                ? "••••"
                                : formatCurrency(
                                    Math.max(acc.credit_limit - acc.balance, 0),
                                    data.currency
                                  )}
                            </p>
                          )}
                        </div>
                      </div>

                      <span
                        className={`shrink-0 text-base font-semibold tabular-nums ${
                          isCard
                            ? "text-[var(--danger)]"
                            : isNegative
                              ? "text-[var(--text-primary)]"
                              : "text-[var(--text-primary)]"
                        }`}
                      >
                        {mask(acc.balance)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Sade Dönem Özeti */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Toplam Varlık</p>
              <p className="mt-1.5 text-base font-semibold text-[var(--success)] tabular-nums">
                {mask(data.totalAssets)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Toplam Borç</p>
              <p className="mt-1.5 text-base font-semibold text-[var(--danger)] tabular-nums">
                {mask(data.totalDebts)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Dönem Gelir</p>
              <p className="mt-1.5 text-base font-semibold text-[var(--text-primary)] tabular-nums">
                {mask(data.cycleIncome)}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
              <p className="text-xs text-[var(--text-muted)]">Dönem Gider</p>
              <p className="mt-1.5 text-base font-semibold text-[var(--text-primary)] tabular-nums">
                {mask(data.cycleExpense)}
              </p>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* SEKME 2: BÜTÇELER & TAKSİT PLANLARI                               */}
      {/* ================================================================= */}
      {activeTab === "budgets" && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-5">
            <form
              action={budgetAction}
              className="space-y-3.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-2 h-fit"
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Kategori Bütçesi Belirle
              </h2>
              {budgetState.status !== "idle" && budgetState.message && (
                <p
                  className={`text-xs font-medium ${
                    budgetState.status === "error"
                      ? "text-[var(--danger)]"
                      : "text-[var(--success)]"
                  }`}
                >
                  {budgetState.message}
                </p>
              )}
              <select
                name="categoryId"
                required
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                {data.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                name="monthlyLimit"
                type="text"
                inputMode="decimal"
                required
                placeholder={`Dönemlik limit (${data.currency})`}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm tabular-nums"
              />
              <button
                type="submit"
                disabled={isSavingBudget}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                {isSavingBudget && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Bütçeyi Kaydet
              </button>
            </form>

            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-3 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Dönem Bütçeleri ({data.cycle.label})
                </h2>
              </div>

              {data.budgets.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                  Henüz kategori bütçesi eklemediniz. Soldan Market, Akaryakıt
                  veya Faturalar için dönem limiti tanımlayabilirsiniz.
                </p>
              ) : (
                <div className="space-y-4">
                  {data.budgets.map((b) => {
                    const over = b.remaining < 0;
                    return (
                      <div key={b.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: b.categoryColor }}
                            />
                            {b.categoryName}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                              {formatCurrency(b.spent, data.currency)} /{" "}
                              {formatCurrency(b.monthlyLimit, data.currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                startTransition(async () => {
                                  await deleteCategoryBudgetAction(b.id);
                                })
                              }
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${b.pct}%`,
                              backgroundColor: over
                                ? "#ef4444"
                                : b.categoryColor,
                            }}
                          />
                        </div>
                        <p
                          className={`text-[11px] tabular-nums ${
                            over
                              ? "text-[var(--danger)] font-medium"
                              : "text-[var(--text-muted)]"
                          }`}
                        >
                          {over
                            ? `${formatCurrency(Math.abs(b.remaining), data.currency)} bütçe aşıldı`
                            : `Kalan: ${formatCurrency(b.remaining, data.currency)}`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Taksit Takip Sistemi (Mevcut otomatik 12 taksit modülü korunur) */}
          <InstallmentsSection
            plans={advanced.installmentPlans}
            cards={advanced.creditCards}
            currency={data.currency}
            totalInstallmentRemaining={advanced.totalInstallmentRemaining}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* SEKME 3: İŞLEMLER (IMG_0489.png TARİH GRUPLU LİSTE + ARAMA)       */}
      {/* ================================================================= */}
      {activeTab === "transactions" && (
        <div className="space-y-4">
          {/* Arama Çubuğu ve Hızlı Filtreler */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-48">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Arayın (hesap, kategori, not)..."
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <select
              aria-label="Hesaba göre filtrele"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="all">Tüm Hesaplar</option>
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Türe göre filtrele"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]"
            >
              <option value="all">Tümü</option>
              <option value="expense">Gider</option>
              <option value="income">Gelir</option>
              <option value="payment">Ödeme</option>
              <option value="transfer">Transfer</option>
              <option value="reconciliation">Mutabakat</option>
            </select>
          </div>

          {filteredGroups.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              Henüz işlem kaydı yok. Sağ alttaki <strong>+</strong> butonundan
              hızlıca gelir, gider veya ödeme ekleyebilirsiniz.
            </p>
          ) : (
            <div className="space-y-5">
              {filteredGroups.map((group) => (
                <section key={group.date} className="space-y-2">
                  {/* Tarih Başlığı + Günlük Net (IMG_0489.png) */}
                  <div className="flex items-center justify-between px-1 text-xs font-medium">
                    <span className="text-[var(--text-muted)]">
                      {group.dateLabel}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {group.dailyNet > 0 ? "+" : ""}
                      {mask(group.dailyNet)}
                    </span>
                  </div>

                  {/* Gruplanmış Yuvarlak İşlem Kartı */}
                  <div className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
                    {group.items.map((tx) => {
                      const isPositive =
                        tx.type === "income" || tx.type === "payment";
                      const iconColor =
                        tx.type === "income" || tx.type === "payment"
                          ? "#10b981"
                          : tx.type === "reconciliation"
                            ? "#06b6d4"
                            : "#71717a";

                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <AccountIconBadge
                              icon={tx.accountIcon}
                              color={iconColor}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {tx.title}
                              </p>
                              <p className="truncate text-xs text-[var(--text-muted)]">
                                {tx.accountName}
                                {tx.toAccountName
                                  ? ` → ${tx.toAccountName}`
                                  : ""}
                                {tx.note ? ` · ${tx.note}` : ""}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2.5">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                isPositive
                                  ? "text-[var(--success)]"
                                  : "text-[var(--text-primary)]"
                              }`}
                            >
                              {mask(tx.amount)}
                            </span>
                            <button
                              type="button"
                              disabled={isPending}
                              aria-label="İşlemi sil"
                              onClick={() =>
                                startTransition(async () => {
                                  const res = await deleteTransactionAction(
                                    tx.id
                                  );
                                  setFeedback(res);
                                })
                              }
                              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SEKME 4: RAPORLAR & ÖZEL KATEGORİLER                              */}
      {/* ================================================================= */}
      {activeTab === "reports" && (
        <div className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Kategori Harcama Dağılımı */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Kategori Dağılımı ({data.cycle.label})
              </h2>

              {data.categoryBreakdown.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  Bu dönemde harcama kaydı yok.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.categoryBreakdown.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatCurrency(item.total, data.currency)} (%
                          {item.pct.toFixed(0)})
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(item.pct, 3)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Özel Kategori Ekle / Yönet */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Gider Kategorileri ({data.categories.length})
              </h2>

              <form action={catAction} className="flex flex-wrap gap-2">
                <input type="hidden" name="color" value={catColor} />
                <input
                  name="name"
                  required
                  placeholder="Yeni kategori (ör. Sağlık, Abonelik)"
                  className="flex-1 min-w-40 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={isSavingCat}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Ekle
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatColor(c)}
                    className={`h-5 w-5 rounded-full cursor-pointer ${
                      catColor === c
                        ? "ring-2 ring-[var(--text-primary)] ring-offset-1"
                        : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              {catState.status !== "idle" && catState.message && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {catState.message}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {data.categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1 text-xs"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.name}
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          await deleteCategoryAction(cat.id);
                        })
                      }
                      className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </section>
          </div>

          <FinancialCalendarSection
            months={advanced.futureCalendar12Months}
            milestones={advanced.payoffMilestones}
            currency={data.currency}
            nextMonthTotalDue={advanced.nextMonthTotalDue}
          />
        </div>
      )}

      {/* Sağ Alt Yüzen Mavi + Butonu (IMG_0489 / IMG_0490) */}
      <button
        id="btn-floating-add-tx"
        type="button"
        onClick={() =>
          data.accounts.length === 0
            ? setAddAccountOpen(true)
            : setAddTxOpen(true)
        }
        aria-label="Yeni işlem ekle"
        className="fixed bottom-20 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg transition-transform hover:scale-105 md:bottom-8 md:right-8 cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Modallar */}
      <AddTransactionModal
        open={addTxOpen}
        onClose={() => setAddTxOpen(false)}
        accounts={data.accounts}
        categories={data.categories}
        currency={data.currency}
      />

      <AddAccountModal
        open={addAccountOpen}
        onClose={() => setAddAccountOpen(false)}
        currency={data.currency}
      />
    </div>
  );
}
