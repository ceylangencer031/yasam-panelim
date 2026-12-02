"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Filter,
} from "lucide-react";
import type { ActionState } from "@/modules/auth/actions";
import type { FinanceOverviewData } from "@/modules/finance/queries";
import type { AdvancedFinanceData } from "@/modules/finance/advanced-queries";
import {
  CATEGORY_COLOR_PRESETS,
  INCOME_SOURCE_LABELS,
  formatCurrency,
  formatDateTr,
  getCurrentYearMonth,
  getTodayIsoDate,
  shiftYearMonth,
} from "@/modules/finance/format";
import {
  createCategoryAction,
  createExpenseAction,
  createIncomeAction,
  deleteCategoryAction,
  deleteExpenseAction,
  deleteIncomeAction,
} from "@/modules/finance/actions";
import { IncomeExpenseChart } from "./finance-charts";
import { CreditCardsSection } from "./credit-cards-section";
import { InstallmentsSection } from "./installments-section";
import { DebtsSection } from "./debts-section";
import { FinancialCalendarSection } from "./financial-calendar-section";

export type FinanceTab =
  | "overview"
  | "incomes"
  | "expenses"
  | "cards"
  | "installments"
  | "debts"
  | "calendar"
  | "categories";

const initialState: ActionState = { status: "idle", message: "" };

function FeedbackBanner({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
        isError
          ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}

export function FinanceHub({
  data,
  advanced,
  initialTab = "overview",
}: {
  data: FinanceOverviewData;
  advanced: AdvancedFinanceData;
  initialTab?: FinanceTab;
}) {
  const [activeTab, setActiveTab] = useState<FinanceTab>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedColor, setSelectedColor] = useState<string>(
    CATEGORY_COLOR_PRESETS[0]
  );
  const [deleteFeedback, setDeleteFeedback] = useState<ActionState>(initialState);
  const [isDeleting, startDeleteTransition] = useTransition();

  const [incomeState, incomeAction, isSavingIncome] = useActionState(
    createIncomeAction,
    initialState
  );
  const [expenseState, expenseAction, isSavingExpense] = useActionState(
    createExpenseAction,
    initialState
  );
  const [categoryState, categoryAction, isSavingCategory] = useActionState(
    createCategoryAction,
    initialState
  );

  const incomeFormRef = useRef<HTMLFormElement>(null);
  const expenseFormRef = useRef<HTMLFormElement>(null);
  const categoryFormRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (incomeState.status === "success") {
      incomeFormRef.current?.reset();
    }
  }, [incomeState]);

  useEffect(() => {
    if (expenseState.status === "success") {
      expenseFormRef.current?.reset();
    }
  }, [expenseState]);

  useEffect(() => {
    if (categoryState.status === "success") {
      categoryFormRef.current?.reset();
    }
  }, [categoryState]);

  const currentYearMonth = getCurrentYearMonth();
  const prevMonth = shiftYearMonth(data.period.yearMonth, -1);
  const nextMonth = shiftYearMonth(data.period.yearMonth, 1);
  const defaultDateInput =
    data.period.yearMonth === currentYearMonth
      ? getTodayIsoDate()
      : data.period.monthStart;

  const savingsRate =
    data.monthlyIncomeTotal > 0
      ? Math.round((data.monthlySavings / data.monthlyIncomeTotal) * 100)
      : null;

  const filteredExpenses =
    categoryFilter === "all"
      ? data.expenses
      : categoryFilter === "uncategorized"
        ? data.expenses.filter((e) => !e.category_id)
        : data.expenses.filter((e) => e.category_id === categoryFilter);

  const tabs: { id: FinanceTab; label: string; badge?: number }[] = [
    { id: "overview", label: "Genel Bakış" },
    { id: "incomes", label: "Gelirler", badge: data.incomes.length },
    { id: "expenses", label: "Giderler", badge: data.expenses.length },
    { id: "cards", label: "Kredi Kartları", badge: advanced.creditCards.length },
    {
      id: "installments",
      label: "Taksitler",
      badge: advanced.installmentPlans.filter((p) => p.status === "active").length,
    },
    {
      id: "debts",
      label: "Borçlar",
      badge: advanced.debts.filter((d) => d.status === "active").length,
    },
    { id: "calendar", label: "Finansal Takvim" },
    { id: "categories", label: "Kategoriler", badge: data.categories.length },
  ];

  return (
    <div className="space-y-6">
      {/* Üst Başlık ve Ay Seçici */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Kişisel Finans
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Gelir, gider, kredi kartları, taksit planları, borçlar ve gelecek
            aylar ödeme takvimi.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-sm">
          <Link
            href={`/finans?ay=${prevMonth}&sekme=${activeTab}`}
            aria-label="Önceki ay"
            className="rounded-lg p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-36 text-center text-sm font-semibold text-[var(--text-primary)]">
            {data.period.label}
          </span>
          <Link
            href={`/finans?ay=${nextMonth}&sekme=${activeTab}`}
            aria-label="Sonraki ay"
            className="rounded-lg p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
          {data.period.yearMonth !== currentYearMonth && (
            <Link
              href={`/finans?sekme=${activeTab}`}
              className="ml-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-ink)]"
            >
              Bu Ay
            </Link>
          )}
        </div>
      </div>

      {/* 4 Temel Özet Kartı */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Aylık Gelir
            </span>
            <TrendingUp className="h-4 w-4 text-[var(--success)]" />
          </div>
          <p className="mt-3 font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(data.monthlyIncomeTotal, data.currency)}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {data.period.year} toplam:{" "}
            {formatCurrency(data.yearlyIncomeTotal, data.currency)}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Aylık Gider
            </span>
            <TrendingDown className="h-4 w-4 text-[var(--danger)]" />
          </div>
          <p className="mt-3 font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(data.monthlyExpenseTotal, data.currency)}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
            {data.period.year} toplam:{" "}
            {formatCurrency(data.yearlyExpenseTotal, data.currency)}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Aylık Net Tasarruf
            </span>
            <PiggyBank className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <p
            className={`mt-3 font-mono text-xl font-bold tabular-nums ${
              data.monthlySavings >= 0
                ? "text-[var(--success)]"
                : "text-[var(--danger)]"
            }`}
          >
            {formatCurrency(data.monthlySavings, data.currency)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {savingsRate !== null
              ? `Gelirin %${savingsRate} kadarı`
              : "Gelir eklendiğinde oran hesaplanır"}
          </p>
        </article>

        <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Toplam Borç
            </span>
            <Wallet className="h-4 w-4 text-[var(--danger)]" />
          </div>
          <p className="mt-3 font-mono text-xl font-bold text-[var(--danger)] tabular-nums">
            {formatCurrency(advanced.grandTotalDebt, data.currency)}
          </p>
          <p className="mt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
            Gelecek ay yükü:{" "}
            {formatCurrency(advanced.nextMonthTotalDue, data.currency)}
          </p>
        </article>
      </section>

      {/* Sekme Çubuğu */}
      <div
        role="tablist"
        aria-label="Finans Bölümleri"
        className="flex flex-wrap items-center gap-2 border-b border-[var(--border-default)] pb-3"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-finance-${tab.id}`}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setDeleteFeedback(initialState);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm cursor-pointer ${
                active
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-default)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <FeedbackBanner state={deleteFeedback} />

      {/* SEKME 1: GENEL BAKIŞ & FİNANSAL ANALİZ */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Borç Dağılımı Özeti */}
          <section className="grid gap-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab("cards")}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 text-left shadow-sm transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            >
              <p className="text-xs text-[var(--text-muted)]">
                Kredi Kartı Borçları ({advanced.creditCards.length} kart)
              </p>
              <p className="mt-2 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(advanced.totalCreditCardDebt, data.currency)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("installments")}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 text-left shadow-sm transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            >
              <p className="text-xs text-[var(--text-muted)]">
                Kalan Taksit Borçları (
                {advanced.installmentPlans.filter((p) => p.status === "active").length}{" "}
                plan)
              </p>
              <p className="mt-2 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(
                  advanced.totalInstallmentRemaining,
                  data.currency
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("debts")}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 text-left shadow-sm transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            >
              <p className="text-xs text-[var(--text-muted)]">
                Banka Kredisi & Kişisel Borçlar
              </p>
              <p className="mt-2 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(
                  advanced.totalLoansAndPersonalDebt,
                  data.currency
                )}
              </p>
            </button>
          </section>

          <div className="grid gap-6 lg:grid-cols-5">
            {/* Son 6 Ay Gelir-Gider Grafiği */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-3">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Son 6 Ay Gelir – Gider Karşılaştırması
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Aylık gelir ve harcamalarınızın görsel karşılaştırması
                </p>
              </div>
              <IncomeExpenseChart
                data={advanced.trend6Months}
                currency={data.currency}
              />
            </section>

            {/* Kategori Bazlı Harcama Dağılımı */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Kategori Dağılımı
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {data.period.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("expenses")}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ekle
                </button>
              </div>

              {data.categoryBreakdown.length === 0 ? (
                <p className="mt-6 rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                  {data.period.label} için henüz harcama kaydı yok.
                </p>
              ) : (
                <div className="mt-5 space-y-3.5">
                  {data.categoryBreakdown.map((item) => (
                    <div key={item.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.name}
                        </span>
                        <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatCurrency(item.total, data.currency)}{" "}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            (%{item.percentage.toFixed(0)})
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(item.percentage, 3)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SEKME 2: GELİRLER */}
      {activeTab === "incomes" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            ref={incomeFormRef}
            action={incomeAction}
            className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Yeni Gelir Ekle
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Maaş, ek gelir veya diğer gelirlerinizi kaydedin.
              </p>
            </div>

            <FeedbackBanner state={incomeState} />

            <div className="space-y-1.5">
              <label
                htmlFor="income-source"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Gelir Türü
              </label>
              <select
                id="income-source"
                name="sourceType"
                defaultValue="salary"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              >
                <option value="salary">Maaş</option>
                <option value="extra">Ek Gelir</option>
                <option value="other">Diğer Gelirler</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="income-amount"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Tutar ({data.currency})
              </label>
              <input
                id="income-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                required
                placeholder="Örn. 45000 veya 1250,50"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="income-date"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Gelir Tarihi
              </label>
              <input
                id="income-date"
                name="incomeDate"
                type="date"
                required
                defaultValue={defaultDateInput}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="income-description"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Açıklama
              </label>
              <input
                id="income-description"
                name="description"
                type="text"
                maxLength={200}
                placeholder="Örn. Aralık maaşı, proje ödemesi"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <button
              id="btn-add-income"
              type="submit"
              disabled={isSavingIncome}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {isSavingIncome ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Gelir Kaydet
                </>
              )}
            </button>
          </form>

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-3">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {data.period.label} Gelirleri
              </h2>
              <span className="font-mono text-sm font-semibold text-[var(--success)] tabular-nums">
                {formatCurrency(data.monthlyIncomeTotal, data.currency)}
              </span>
            </div>

            {data.incomes.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                Bu ay için henüz gelir kaydı eklenmemiş.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-default)]">
                {data.incomes.map((inc) => (
                  <div
                    key={inc.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs font-semibold text-[var(--success)]">
                          {INCOME_SOURCE_LABELS[inc.source_type]}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDateTr(inc.income_date)}
                        </span>
                      </div>
                      {inc.description && (
                        <p className="mt-1 truncate text-sm text-[var(--text-primary)]">
                          {inc.description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[var(--success)] tabular-nums">
                        +{formatCurrency(inc.amount, inc.currency)}
                      </span>
                      <button
                        type="button"
                        disabled={isDeleting}
                        aria-label="Gelir kaydını sil"
                        onClick={() =>
                          startDeleteTransition(async () => {
                            const res = await deleteIncomeAction(inc.id);
                            setDeleteFeedback(res);
                          })
                        }
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SEKME 3: GİDERLER */}
      {activeTab === "expenses" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            ref={expenseFormRef}
            action={expenseAction}
            className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Yeni Gider Ekle
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Harcamanızın kategorisini, tutarını, tarihini ve açıklamasını
                girin.
              </p>
            </div>

            <FeedbackBanner state={expenseState} />

            <div className="space-y-1.5">
              <label
                htmlFor="expense-category"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Kategori
              </label>
              <select
                id="expense-category"
                name="categoryId"
                defaultValue={data.categories[0]?.id ?? ""}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              >
                {data.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expense-amount"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Tutar ({data.currency})
              </label>
              <input
                id="expense-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                required
                placeholder="Örn. 645,50"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 font-mono text-sm text-[var(--text-primary)] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expense-date"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Harcama Tarihi
              </label>
              <input
                id="expense-date"
                name="expenseDate"
                type="date"
                required
                defaultValue={defaultDateInput}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expense-description"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Açıklama
              </label>
              <input
                id="expense-description"
                name="description"
                type="text"
                maxLength={200}
                placeholder="Örn. Haftalık market alışverişi"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <button
              id="btn-add-expense"
              type="submit"
              disabled={isSavingExpense}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {isSavingExpense ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Gider Kaydet
                </>
              )}
            </button>
          </form>

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {data.period.label} Giderleri
              </h2>

              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <select
                  aria-label="Kategoriye göre filtrele"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                >
                  <option value="all">Tüm Kategoriler</option>
                  {data.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                  <option value="uncategorized">Kategorisiz</option>
                </select>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                Seçili kritere uygun harcama kaydı bulunamadı.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-default)]">
                {filteredExpenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: exp.categoryColor }}
                          />
                          {exp.categoryName}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDateTr(exp.expense_date)}
                        </span>
                      </div>
                      {exp.description && (
                        <p className="mt-1 truncate text-sm text-[var(--text-primary)]">
                          {exp.description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[var(--danger)] tabular-nums">
                        −{formatCurrency(exp.amount, exp.currency)}
                      </span>
                      <button
                        type="button"
                        disabled={isDeleting}
                        aria-label="Harcama kaydını sil"
                        onClick={() =>
                          startDeleteTransition(async () => {
                            const res = await deleteExpenseAction(exp.id);
                            setDeleteFeedback(res);
                          })
                        }
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SEKME 4: KREDİ KARTLARI */}
      {activeTab === "cards" && (
        <CreditCardsSection
          cards={advanced.creditCards}
          currency={data.currency}
          totalCreditCardDebt={advanced.totalCreditCardDebt}
        />
      )}

      {/* SEKME 5: TAKSİT TAKİP SİSTEMİ */}
      {activeTab === "installments" && (
        <InstallmentsSection
          plans={advanced.installmentPlans}
          cards={advanced.creditCards}
          currency={data.currency}
          totalInstallmentRemaining={advanced.totalInstallmentRemaining}
        />
      )}

      {/* SEKME 6: BORÇ TAKİP SİSTEMİ */}
      {activeTab === "debts" && (
        <DebtsSection
          debts={advanced.debts}
          currency={data.currency}
          totalLoansAndPersonalDebt={advanced.totalLoansAndPersonalDebt}
        />
      )}

      {/* SEKME 7: FİNANSAL TAKVİM */}
      {activeTab === "calendar" && (
        <FinancialCalendarSection
          months={advanced.futureCalendar12Months}
          milestones={advanced.payoffMilestones}
          currency={data.currency}
          nextMonthTotalDue={advanced.nextMonthTotalDue}
        />
      )}

      {/* SEKME 8: ÖZEL GİDER KATEGORİLERİ */}
      {activeTab === "categories" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            ref={categoryFormRef}
            action={categoryAction}
            className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Yeni Gider Kategorisi Oluştur
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Kendi harcama alışkanlıklarınıza göre sınırsız özel kategori
                ekleyebilirsiniz.
              </p>
            </div>

            <FeedbackBanner state={categoryState} />

            <div className="space-y-1.5">
              <label
                htmlFor="category-name"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Kategori Adı
              </label>
              <input
                id="category-name"
                name="name"
                type="text"
                required
                minLength={2}
                maxLength={40}
                placeholder="Örn. Sağlık, Eğitim, Abonelikler"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[var(--text-primary)]">
                Kategori Rengi
              </span>
              <input type="hidden" name="color" value={selectedColor} />
              <div className="flex flex-wrap gap-2">
                {CATEGORY_COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSelectedColor(hex)}
                    aria-label={`Renk ${hex}`}
                    className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                      selectedColor === hex
                        ? "scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-surface)]"
                        : ""
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <button
              id="btn-add-category"
              type="submit"
              disabled={isSavingCategory}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
            >
              {isSavingCategory ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Ekleniyor...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Kategori Ekle
                </>
              )}
            </button>
          </form>

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-3">
            <div className="border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Gider Kategorileriniz ({data.categories.length})
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Bir kategoriyi sildiğinizde eski harcamalarınız silinmez, güvenle
                saklanır.
              </p>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {data.categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {cat.name}
                    </span>
                    {cat.is_default && (
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                        Hazır
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isDeleting}
                    aria-label={`${cat.name} kategorisini sil`}
                    onClick={() =>
                      startDeleteTransition(async () => {
                        const res = await deleteCategoryAction(cat.id);
                        setDeleteFeedback(res);
                      })
                    }
                    className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
