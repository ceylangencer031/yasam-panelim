"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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
  Layers,
  Wallet,
  Calendar,
  X,
  Loader2,
  Camera,
  Coins,
  Pencil,
  FileSpreadsheet,
  CreditCard,
  Repeat,
  TrendingUp,
  ArrowDownRight,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  ACCOUNT_COLORS,
  getBillingCycleRange,
  type AccountIconKey,
  type AccountType,
} from "@/modules/finance/accounts-types";
import {
  CATEGORY_COLOR_PRESETS,
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";
import { exportFinanceWorkbook } from "@/modules/finance/export-excel";
import {
  formatCountdownLabel,
  getCreditCardReminderInfo,
} from "@/modules/finance/credit-card-reminders";
import { MarketsStrip } from "@/modules/markets/components/markets-strip";
import { AccountIconBadge } from "./account-icon";
import { FastInstallmentsTab } from "./fast-installments-tab";
import { FinanceScreenshotModal } from "./finance-screenshot-modal";
import { RecurringTemplatesPanel } from "./recurring-templates-panel";
import {
  computeHoldingValueTry,
  PortfolioAssetsTab,
  useLiveMarketUnitPrices,
} from "./portfolio-assets-tab";

export type FastFinanceTab =
  | "overview"
  | "assets"
  | "transactions"
  | "installments"
  | "budgets"
  | "reports";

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

export function FastFinanceHub({
  initialTab = "overview",
}: {
  initialTab?: FastFinanceTab;
}) {
  const {
    accounts,
    transactions,
    categories,
    budgets,
    installmentPlans,
    holdings,
    recurringTemplates,
    accountsSchemaReady,
    loading,
    currency,
    cycleStartDay,
    privacyMode: hideBalances,
    togglePrivacyMode,
    updateCycleStartDay,
    createAccount,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    upsertBudget,
    deleteBudget,
    createCategory,
    deleteCategory,
  } = useAppData();

  const { prices: liveMarketPrices } = useLiveMarketUnitPrices();

  const [activeTab, setActiveTab] = useState<FastFinanceTab>(initialTab);
  const [cycleOffset, setCycleOffset] = useState(0);
  const [cyclePickerOpen, setCyclePickerOpen] = useState(false);

  // Modallar
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [screenshotOpen, setScreenshotOpen] = useState(false);

  // İşlem (isim/fiyat/tarih/not) düzenleme durumu
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editTxTitle, setEditTxTitle] = useState("");
  const [editTxAmount, setEditTxAmount] = useState("");
  const [editTxDate, setEditTxDate] = useState("");
  const [editTxNote, setEditTxNote] = useState("");
  const [editTxCategoryId, setEditTxCategoryId] = useState("");
  const [editTxSaving, setEditTxSaving] = useState(false);

  // İşlem arama ve filtreler
  const [searchQuery, setSearchQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Yeni Hesap form durumu
  const [accType, setAccType] = useState<AccountType>("bank");
  const [accName, setAccName] = useState("");
  const [accBalance, setAccBalance] = useState("0");
  const [accLimit, setAccLimit] = useState("");
  const [accStmtTotal, setAccStmtTotal] = useState("");
  const [accStmtDay, setAccStmtDay] = useState("15");
  const [accDueDay, setAccDueDay] = useState("24");
  const [accColor, setAccColor] = useState<string>(ACCOUNT_COLORS[0]);
  const [accIcon, setAccIcon] = useState<AccountIconKey>("landmark");
  const [accFav, setAccFav] = useState(false);
  const [accSaving, setAccSaving] = useState(false);
  const [accErr, setAccErr] = useState("");

  // Yeni İşlem form durumu
  const [txType, setTxType] = useState<"expense" | "income" | "transfer">(
    "expense"
  );
  const [txAmount, setTxAmount] = useState("");
  const [txAccountId, setTxAccountId] = useState("");
  const [txToAccountId, setTxToAccountId] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txTitle, setTxTitle] = useState("");
  const [txNote, setTxNote] = useState("");
  const [txDate, setTxDate] = useState(getTodayIsoDate);
  const [txSaving, setTxSaving] = useState(false);
  const [txErr, setTxErr] = useState("");

  // Bütçe ve Kategori form durumları
  const [budgetCatId, setBudgetCatId] = useState("");
  const [budgetLimitStr, setBudgetLimitStr] = useState("");
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState<string>(
    CATEGORY_COLOR_PRESETS[0]
  );

  const cycle = useMemo(
    () => getBillingCycleRange(cycleStartDay, cycleOffset),
    [cycleStartDay, cycleOffset]
  );

  const holdingsTotalTry = useMemo(
    () =>
      Math.round(
        holdings.reduce(
          (sum, h) =>
            sum + computeHoldingValueTry(h, liveMarketPrices).totalValueTry,
          0
        ) * 100
      ) / 100,
    [holdings, liveMarketPrices]
  );

  const computed = useMemo(() => {
    const accMap = new Map(accounts.map((a) => [a.id, a]));
    const catMap = new Map(categories.map((c) => [c.id, c]));

    const enriched = transactions.map((t) => {
      const acc = accMap.get(t.account_id);
      const toAcc = t.to_account_id ? accMap.get(t.to_account_id) : null;
      const cat = t.category_id ? catMap.get(t.category_id) : null;
      return {
        ...t,
        accountName: acc?.name ?? "Hesap",
        accountIcon: (acc?.icon ?? "wallet") as AccountIconKey,
        toAccountName: toAcc?.name ?? null,
        categoryName: cat?.name ?? null,
        categoryColor: cat?.color ?? null,
      };
    });

    let totalAssets = holdingsTotalTry;
    let liquidCashAssets = 0;
    let totalDebts = 0;
    let creditCardDebtTotal = 0;
    let creditCardMinTotal = 0;
    const todayIsoForCards = getTodayIsoDate();
    for (const acc of accounts) {
      if (acc.account_type === "credit_card") {
        const cardDebt = Math.max(acc.balance, 0);
        totalDebts += cardDebt;
        creditCardDebtTotal += cardDebt;
        const info = getCreditCardReminderInfo(acc, todayIsoForCards);
        if (info) {
          creditCardMinTotal += info.minimumPaymentAmount;
        }
      } else if (acc.balance >= 0) {
        totalAssets += acc.balance;
        liquidCashAssets += acc.balance;
      } else {
        totalDebts += Math.abs(acc.balance);
      }
    }

    const cycleTx = enriched.filter(
      (t) =>
        t.transaction_date >= cycle.startDate &&
        t.transaction_date <= cycle.endDate
    );
    const cycleIncome = cycleTx
      .filter((t) => t.type === "income")
      .reduce((s, t) => s + t.amount, 0);
    const cycleExpense = cycleTx
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);

    const spentMap = new Map<
      string,
      { name: string; color: string; total: number; count: number }
    >();
    for (const t of cycleTx) {
      if (t.type !== "expense") continue;
      const hasCategory = Boolean(t.category_id && t.categoryName);
      const key = hasCategory ? (t.category_id as string) : "__uncategorized__";
      const prev = spentMap.get(key);
      if (prev) {
        prev.total += t.amount;
        prev.count += 1;
      } else {
        spentMap.set(key, {
          name: hasCategory ? (t.categoryName as string) : "Kategorisiz / Genel",
          color: t.categoryColor ?? "#64748b",
          total: t.amount,
          count: 1,
        });
      }
    }

    const categoryBreakdown = Array.from(spentMap.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({
        ...item,
        pct: cycleExpense > 0 ? (item.total / cycleExpense) * 100 : 0,
      }));

    const budgetProgress = budgets
      .map((b) => {
        const cat = catMap.get(b.category_id);
        const spent = spentMap.get(b.category_id)?.total ?? 0;
        const limit = b.monthly_limit;
        return {
          ...b,
          categoryName: cat?.name ?? "Kategori",
          categoryColor: cat?.color ?? "#2563eb",
          spent,
          remaining: limit - spent,
          pct: limit > 0 ? Math.min((spent / limit) * 100, 100) : 0,
        };
      })
      .sort((a, b) => b.pct - a.pct);

    const q = searchQuery.trim().toLowerCase();
    const filtered = enriched.filter((t) => {
      if (accountFilter !== "all" && t.account_id !== accountFilter) return false;
      if (typeFilter !== "all" && t.type !== typeFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q) ||
        t.accountName.toLowerCase().includes(q) ||
        (t.categoryName?.toLowerCase().includes(q) ?? false)
      );
    });

    const dateGroupsMap = new Map<string, typeof filtered>();
    for (const t of filtered) {
      const list = dateGroupsMap.get(t.transaction_date) ?? [];
      list.push(t);
      dateGroupsMap.set(t.transaction_date, list);
    }

    const dateGroups = Array.from(dateGroupsMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, items]) => ({
        date,
        dateLabel: formatDateTr(date),
        dailyNet: items.reduce((s, t) => {
          if (t.type === "income") return s + t.amount;
          if (t.type === "expense") return s - t.amount;
          return s;
        }, 0),
        items,
      }));

    const totalInstallmentsRemaining = installmentPlans.reduce(
      (s, p) => s + p.remainingDebt,
      0
    );

    const todayIso = getTodayIsoDate();
    const [ty, tm] = todayIso.split("-").map(Number);
    const currentMonthDate = new Date(ty, tm - 1, 1);
    const currentMonthPrefix = `${currentMonthDate.getFullYear()}-${String(
      currentMonthDate.getMonth() + 1
    ).padStart(2, "0")}`;
    const currentMonthLabel = new Intl.DateTimeFormat("tr-TR", {
      month: "long",
    }).format(currentMonthDate);

    const nextMonthDate = new Date(ty, tm, 1);
    const nextMonthPrefix = `${nextMonthDate.getFullYear()}-${String(
      nextMonthDate.getMonth() + 1
    ).padStart(2, "0")}`;
    const nextMonthLabel = new Intl.DateTimeFormat("tr-TR", {
      month: "long",
    }).format(nextMonthDate);

    let currentMonthTotal = 0;
    let currentMonthCount = 0;
    let nextMonthTotal = 0;
    let nextMonthCount = 0;
    for (const plan of installmentPlans) {
      for (const pay of plan.payments) {
        if (pay.is_paid) continue;
        if (pay.due_date.startsWith(currentMonthPrefix)) {
          currentMonthTotal += pay.amount;
          currentMonthCount += 1;
        } else if (pay.due_date.startsWith(nextMonthPrefix)) {
          nextMonthTotal += pay.amount;
          nextMonthCount += 1;
        }
      }
    }

    const showingCurrentMonth = currentMonthCount > 0;
    const upcomingInstallmentsTotal =
      Math.round(
        (showingCurrentMonth ? currentMonthTotal : nextMonthTotal) * 100
      ) / 100;
    const upcomingInstallmentsCount = showingCurrentMonth
      ? currentMonthCount
      : nextMonthCount;
    const upcomingInstallmentsLabel = showingCurrentMonth
      ? `Bu Ay Taksit (${currentMonthLabel})`
      : `Gelecek Ay Taksit (${nextMonthLabel})`;

    let recurringExpenseTotal = 0;
    let recurringIncomeTotal = 0;
    for (const tpl of recurringTemplates) {
      if (tpl.type === "income") {
        recurringIncomeTotal += tpl.amount;
      } else {
        recurringExpenseTotal += tpl.amount;
      }
    }
    recurringExpenseTotal = Math.round(recurringExpenseTotal * 100) / 100;
    recurringIncomeTotal = Math.round(recurringIncomeTotal * 100) / 100;

    const otherDebtsTotal =
      Math.round((totalDebts - creditCardDebtTotal) * 100) / 100;
    const grandTotalDebts =
      Math.round((totalDebts + totalInstallmentsRemaining) * 100) / 100;
    const remainingInstallmentsCount = installmentPlans.reduce(
      (sum, p) => sum + p.remainingCount,
      0
    );
    const netAfterFullObligations =
      Math.round((liquidCashAssets - totalDebts) * 100) / 100;
    const netAfterMinObligations =
      Math.round(
        (liquidCashAssets - creditCardMinTotal - otherDebtsTotal) * 100
      ) / 100;

    return {
      totalAssets,
      liquidCashAssets,
      totalDebts,
      grandTotalDebts,
      remainingInstallmentsCount,
      creditCardDebtTotal,
      otherDebtsTotal,
      creditCardMinTotal: Math.round(creditCardMinTotal * 100) / 100,
      netAfterFullObligations,
      netAfterMinObligations,
      cycleIncome,
      cycleExpense,
      categoryBreakdown,
      budgetProgress,
      dateGroups,
      totalInstallmentsRemaining,
      upcomingInstallmentsTotal,
      upcomingInstallmentsCount,
      upcomingInstallmentsLabel,
      recurringExpenseTotal,
      recurringIncomeTotal,
      recurringCount: recurringTemplates.length,
    };
  }, [
    accounts,
    transactions,
    categories,
    budgets,
    installmentPlans,
    recurringTemplates,
    cycle,
    searchQuery,
    accountFilter,
    typeFilter,
    holdingsTotalTry,
  ]);

  const mask = (n: number) =>
    hideBalances ? "••••••" : formatCurrency(n, currency);

  async function handleAccountSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAccErr("");
    const bal = accBalance.trim() === "" ? 0 : parseTurkishNumber(accBalance);
    if (!Number.isFinite(bal)) {
      setAccErr("Geçerli bir bakiye girin.");
      return;
    }
    const lim = accLimit.trim() === "" ? 0 : parseTurkishNumber(accLimit);
    const stmtTot =
      accStmtTotal.trim() === "" ? 0 : parseTurkishNumber(accStmtTotal);

    setAccSaving(true);
    const res = await createAccount({
      name: accName,
      accountType: accType,
      icon: accIcon,
      color: accColor,
      balance: bal,
      creditLimit: Number.isFinite(lim) ? Math.max(lim, 0) : 0,
      statementDay: Number(accStmtDay) || 15,
      dueDay: Number(accDueDay) || 24,
      cycleStatementTotal: Number.isFinite(stmtTot) ? Math.max(stmtTot, 0) : 0,
      isFavorite: accFav,
    });
    setAccSaving(false);

    if (!res.ok) {
      setAccErr(res.message);
      return;
    }

    setAccName("");
    setAccBalance("0");
    setAccLimit("");
    setAccStmtTotal("");
    setAddAccountOpen(false);
  }

  async function handleTxSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTxErr("");
    const amount = parseTurkishNumber(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setTxErr("Geçerli bir tutar girin.");
      return;
    }
    const chosenAcc = txAccountId || accounts[0]?.id;
    if (!chosenAcc) {
      setTxErr("Önce bir hesap oluşturun.");
      return;
    }
    const chosenTo =
      txType === "transfer"
        ? txToAccountId || accounts.find((a) => a.id !== chosenAcc)?.id || null
        : null;

    setTxSaving(true);
    const res = await createTransaction({
      type: txType,
      accountId: chosenAcc,
      toAccountId: chosenTo,
      categoryId: txType === "expense" ? txCategoryId || null : null,
      title: txType === "income" ? txTitle || "Genel Gelir" : undefined,
      note: txNote,
      amount,
      transactionDate: txDate,
    });
    setTxSaving(false);

    if (!res.ok) {
      setTxErr(res.message);
      return;
    }

    setTxAmount("");
    setTxNote("");
    setTxTitle("");
    setAddTxOpen(false);
  }

  if (loading && accounts.length === 0) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
        <div className="h-56 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
      </div>
    );
  }

  if (!accountsSchemaReady) {
    return (
      <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-2">
        <h1 className="text-base font-semibold text-[var(--text-primary)]">
          Yeni Hesap Tabloları Henüz Kurulmadı
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Supabase SQL Editor&apos;de <code>0002_accounts_and_transactions.sql</code>{" "}
          sorgusunu çalıştırıp sayfayı yenileyin.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-4 pb-20">
      {/* Üst Dönem Çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent)]">
          <span>
            Hesaplar: {accounts.length}/{accounts.length}
          </span>
          <button
            type="button"
            onClick={() => setAddAccountOpen(true)}
            className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            + Hesap Ekle
          </button>
          <button
            type="button"
            onClick={() => setScreenshotOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-white shadow-sm hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Ekran Görüntüsü Oku
          </button>
        </div>

        <div className="flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
          <button
            type="button"
            onClick={() => setCycleOffset((o) => o - 1)}
            aria-label="Önceki dönem"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCyclePickerOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>{cycle.label}</span>
          </button>
          <button
            type="button"
            onClick={() => setCycleOffset((o) => o + 1)}
            aria-label="Sonraki dönem"
            className="rounded-lg p-1.5 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {cyclePickerOpen && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <span className="text-[var(--text-secondary)]">
            Döngü başlangıç günü:
          </span>
          <div className="flex gap-1.5">
            {[1, 5, 10, 15, 20, 25].map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => {
                  void updateCycleStartDay(day);
                  setCyclePickerOpen(false);
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                  cycleStartDay === day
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

      {/* Canlı Piyasalar (Yalnızca Finans Bölümünde) */}
      <MarketsStrip />

      {/* 6 Temiz Anlık Sekme */}
      <nav
        aria-label="Finans Sekmeleri"
        className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 sm:grid-cols-6"
      >
        {(
          [
            { id: "overview", label: "Genel", icon: BookOpen },
            { id: "assets", label: "Döviz & Fon", icon: Coins },
            { id: "transactions", label: "İşlemler", icon: ListOrdered },
            { id: "installments", label: "Taksitler", icon: Layers },
            { id: "budgets", label: "Bütçeler", icon: PiggyBank },
            { id: "reports", label: "Raporlar", icon: PieChart },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium transition-colors sm:flex-row sm:gap-1.5 sm:text-xs cursor-pointer ${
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

      {/* SEKME 2: DÖVİZ, ALTIN, KRİPTO VE YATIRIM FONLARI */}
      {activeTab === "assets" && (
        <PortfolioAssetsTab hideBalances={hideBalances} />
      )}

      {/* SEKME 1: GENEL BAKIŞ (HESAPLAR) */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          {/* Bu Ay Borçlar Sonrası Kalan (Öne Çıkan Özet Kartı) */}
          <section className="relative overflow-hidden rounded-2xl border border-[var(--accent)]/25 bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-[var(--accent-soft)]/50 p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Bu Ay Borçlar Ödenince Kalan
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl ${
                    computed.netAfterFullObligations >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {mask(computed.netAfterFullObligations)}
                </p>
                {computed.creditCardDebtTotal > 0 && (
                  <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
                    Yalnızca kart asgarisi ({mask(computed.creditCardMinTotal)})
                    ödenirse kalan:{" "}
                    <strong className="font-semibold text-[var(--text-primary)]">
                      {mask(computed.netAfterMinObligations)}
                    </strong>
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                <span className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300">
                  Nakit &amp; Banka: {mask(computed.liquidCashAssets)}
                </span>
                <span className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 font-medium text-rose-700 dark:text-rose-300">
                  Kart Borcu: -{mask(computed.creditCardDebtTotal)}
                </span>
                {computed.otherDebtsTotal > 0 && (
                  <span className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 font-medium text-rose-700 dark:text-rose-300">
                    Diğer Borç: -{mask(computed.otherDebtsTotal)}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Temalı Özet Kartları (Genel Üst Bölümü) */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[var(--bg-surface)] to-emerald-500/5 p-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Toplam Varlık
                </p>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <TrendingUp className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {mask(computed.totalAssets)}
              </p>
            </div>

            <div className="rounded-2xl border border-rose-500/20 bg-gradient-to-br from-[var(--bg-surface)] to-rose-500/5 p-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Toplam Borç
                </p>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  <CreditCard className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {mask(computed.grandTotalDebts)}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)] tabular-nums">
                Banka/Kart: {mask(computed.totalDebts)}
                {computed.totalInstallmentsRemaining > 0
                  ? ` · Taksit: ${mask(computed.totalInstallmentsRemaining)}`
                  : ""}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("installments")}
              className="rounded-2xl border border-sky-500/20 bg-gradient-to-br from-[var(--bg-surface)] to-sky-500/5 p-3.5 text-left shadow-xs transition-colors hover:border-sky-500/40 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Kalan Taksitler
                </p>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                  <Layers className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-[var(--text-primary)] tabular-nums">
                {mask(computed.totalInstallmentsRemaining)}
              </p>
              {computed.remainingInstallmentsCount > 0 && (
                <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                  {computed.remainingInstallmentsCount} kalan taksit
                </p>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("installments")}
              className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-[var(--bg-surface)] to-amber-500/5 p-3.5 text-left shadow-xs transition-colors hover:border-amber-500/40 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <p className="truncate text-[11px] font-medium text-[var(--text-muted)]">
                  {computed.upcomingInstallmentsLabel}
                </p>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Calendar className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {mask(computed.upcomingInstallmentsTotal)}
              </p>
              {computed.upcomingInstallmentsCount > 0 && (
                <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                  {computed.upcomingInstallmentsCount} taksit ödemesi
                </p>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("transactions")}
              className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-[var(--bg-surface)] to-purple-500/5 p-3.5 text-left shadow-xs transition-colors hover:border-purple-500/40 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Tekrarlayan Gider
                </p>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-500/15 text-purple-600 dark:text-purple-400">
                  <Repeat className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-rose-500 tabular-nums">
                {mask(computed.recurringExpenseTotal)}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                {computed.recurringCount} şablon
                {computed.recurringIncomeTotal > 0
                  ? ` · +${mask(computed.recurringIncomeTotal)} gelir`
                  : ""}
              </p>
            </button>

            <div className="rounded-2xl border border-[var(--border-default)] bg-gradient-to-br from-[var(--bg-surface)] to-[var(--bg-subtle)]/40 p-3.5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  Dönem Gider
                </p>
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-base font-bold text-[var(--text-primary)] tabular-nums">
                {mask(computed.cycleExpense)}
              </p>
            </div>
          </section>

          {/* Döviz, Altın & Fon Hızlı Özet Kartı */}
          <button
            type="button"
            onClick={() => setActiveTab("assets")}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4 text-left transition-colors hover:border-[var(--accent)] cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Coins className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Döviz, Gram Altın &amp; Fon Portföyü
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {holdings.length > 0
                    ? `${holdings.length} kayıtlı varlık · Canlı kurdan otomatik hesaplanır`
                    : "Dolar, Gram Altın, Euro, BTC ve TEFAS fonlarınızı ekleyin"}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-base font-bold text-[var(--success)] tabular-nums">
                {mask(holdingsTotalTry)}
              </p>
              <p className="text-[11px] font-semibold text-[var(--accent)]">
                Yönet →
              </p>
            </div>
          </button>

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between pb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Hesaplar
                </h2>
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-label="Bakiyeleri gizle"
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
                type="button"
                onClick={() => setAddAccountOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Hesap Ekle
              </button>
            </div>

            {accounts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center space-y-2">
                <Wallet className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Henüz hesap eklemediniz
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Banka hesaplarınızı (Enpara, İş Bankası), kredi kartlarınızı
                  (Ziraat Kredi) veya kişisel borç/alacak hesaplarınızı ekleyin.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {accounts.map((acc) => {
                  const isCard = acc.account_type === "credit_card";
                  const cardReminder = isCard
                    ? getCreditCardReminderInfo(acc, getTodayIsoDate())
                    : null;
                  return (
                    <Link
                      key={acc.id}
                      href={`/finans/hesap/${acc.id}`}
                      prefetch
                      className="flex items-center justify-between gap-3 py-3.5 hover:opacity-85"
                    >
                      <div className="flex items-center gap-3 min-w-0">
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
                                    currency
                                  )}
                            </p>
                          )}
                          {cardReminder && (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-medium ${
                                  cardReminder.daysUntilStatement <= 3
                                    ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                                }`}
                              >
                                Kesim:{" "}
                                {formatCountdownLabel(
                                  cardReminder.daysUntilStatement
                                )}
                              </span>
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-medium ${
                                  cardReminder.remainingDebt > 0 &&
                                  cardReminder.daysUntilDue <= 2
                                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold"
                                    : cardReminder.remainingDebt > 0 &&
                                        cardReminder.daysUntilDue <= 7
                                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold"
                                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                                }`}
                              >
                                Son Ödeme:{" "}
                                {formatCountdownLabel(
                                  cardReminder.daysUntilDue
                                )}
                              </span>
                              {cardReminder.remainingDebt > 0 && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 font-medium tabular-nums ${
                                    cardReminder.paymentStatus === "min_covered"
                                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                      : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                                  }`}
                                >
                                  {cardReminder.paymentStatus === "min_covered"
                                    ? "✓ Asgari ödendi"
                                    : `Asgari (%${cardReminder.minRatePct}): ${mask(
                                        cardReminder.minimumPaymentAmount
                                      )}`}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-base font-semibold tabular-nums ${
                          isCard || acc.balance < 0
                            ? "text-[var(--danger)]"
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
        </div>
      )}

      {/* SEKME 2: İŞLEMLER */}
      {activeTab === "transactions" && (
        <div className="space-y-4">
          <RecurringTemplatesPanel />

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-44">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Arayın..."
                className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium"
            >
              <option value="all">Tüm Hesaplar</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-medium"
            >
              <option value="all">Tümü</option>
              <option value="expense">Gider</option>
              <option value="income">Gelir</option>
              <option value="payment">Ödeme</option>
              <option value="transfer">Transfer</option>
              <option value="reconciliation">Mutabakat</option>
            </select>
            <button
              type="button"
              onClick={() =>
                exportFinanceWorkbook({
                  cycleLabel: cycle.label,
                  transactions: computed.dateGroups.flatMap((g) => g.items),
                  accounts,
                  categories,
                  installmentPlans,
                })
              }
              title="Dönem işlemlerini Excel (.xlsx) olarak indir"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              Excel
            </button>
          </div>

          {computed.dateGroups.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              İşlem bulunamadı. Sağ alttaki <strong>+</strong> butonundan ekleyin.
            </p>
          ) : (
            <div className="space-y-4">
              {computed.dateGroups.map((group) => (
                <section key={group.date} className="space-y-1.5">
                  <div className="flex items-center justify-between px-1 text-xs font-medium">
                    <span className="text-[var(--text-muted)]">
                      {group.dateLabel}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {group.dailyNet > 0 ? "+" : ""}
                      {mask(group.dailyNet)}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--border-default)] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
                    {group.items.map((tx) => {
                      const isPositive =
                        tx.type === "income" || tx.type === "payment";
                      const color = isPositive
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
                              color={color}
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
                          <div className="flex shrink-0 items-center gap-2">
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
                              aria-label="İşlemi düzenle"
                              onClick={() => {
                                setEditingTxId(tx.id);
                                setEditTxTitle(tx.title);
                                setEditTxAmount(String(tx.amount));
                                setEditTxDate(tx.transaction_date);
                                setEditTxNote(tx.note ?? "");
                                setEditTxCategoryId(tx.category_id ?? "");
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
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SEKME 3: GELECEK AYLARDA ÖDENECEK TAKSİTLER */}
      {activeTab === "installments" && <FastInstallmentsTab />}

      {/* SEKME 4: BÜTÇELER */}
      {activeTab === "budgets" && (
        <div className="grid gap-5 lg:grid-cols-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const lim = parseTurkishNumber(budgetLimitStr);
              const cat = budgetCatId || categories[0]?.id;
              if (!cat || !Number.isFinite(lim) || lim <= 0) return;
              await upsertBudget(cat, lim);
              setBudgetLimitStr("");
            }}
            className="space-y-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-2 h-fit"
          >
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Kategori Bütçesi Belirle
            </h2>
            <select
              value={budgetCatId || categories[0]?.id || ""}
              onChange={(e) => setBudgetCatId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              inputMode="decimal"
              value={budgetLimitStr}
              onChange={(e) => setBudgetLimitStr(e.target.value)}
              placeholder={`Dönem limiti (${currency})`}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm tabular-nums"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              Kaydet
            </button>
          </form>

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-3 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Dönem Bütçeleri ({cycle.label})
            </h2>
            {computed.budgetProgress.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                Henüz bütçe eklemediniz.
              </p>
            ) : (
              <div className="space-y-4">
                {computed.budgetProgress.map((b) => (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--text-primary)]">
                        {b.categoryName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs tabular-nums">
                          {formatCurrency(b.spent, currency)} /{" "}
                          {formatCurrency(b.monthly_limit, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void deleteBudget(b.id)}
                          className="p-1 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${b.pct}%`,
                          backgroundColor:
                            b.remaining < 0 ? "#ef4444" : b.categoryColor,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SEKME 5: RAPORLAR & KATEGORİLER */}
      {activeTab === "reports" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Kategori Dağılımı ({cycle.label})
                </h2>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  Toplam harcama: {mask(computed.cycleExpense)}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportFinanceWorkbook({
                    cycleLabel: cycle.label,
                    transactions: transactions.filter(
                      (t) =>
                        t.transaction_date >= cycle.startDate &&
                        t.transaction_date <= cycle.endDate
                    ),
                    accounts,
                    categories,
                    installmentPlans,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                Excel İndir
              </button>
            </div>
            {computed.categoryBreakdown.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">
                Bu dönemde harcama kaydı yok.
              </p>
            ) : (
              <div className="space-y-3">
                {computed.categoryBreakdown.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          ({item.count} işlem)
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {mask(item.total)} (%{item.pct.toFixed(0)})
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

          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Gider Kategorileri ({categories.length})
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newCatName.trim().length < 2) return;
                await createCategory(newCatName, newCatColor);
                setNewCatName("");
              }}
              className="flex gap-2"
            >
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Yeni kategori adı"
                className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
              <button
                type="submit"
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
                  onClick={() => setNewCatColor(c)}
                  className={`h-5 w-5 rounded-full cursor-pointer ${
                    newCatColor === c ? "ring-2 ring-[var(--text-primary)]" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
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
                    onClick={() => void deleteCategory(cat.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Sağ Alt Yüzen Mavi + Butonu */}
      <button
        type="button"
        onClick={() =>
          accounts.length === 0 ? setAddAccountOpen(true) : setAddTxOpen(true)
        }
        aria-label="Yeni işlem ekle"
        className="fixed bottom-20 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg transition-transform hover:scale-105 md:bottom-8 md:right-8 cursor-pointer"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* YENİ İŞLEM MODALI */}
      {addTxOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">Yeni İşlem</h3>
              <button
                type="button"
                onClick={() => setAddTxOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              {(
                [
                  { id: "expense", label: "Gider" },
                  { id: "income", label: "Gelir" },
                  { id: "transfer", label: "Transfer / Ödeme" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTxType(t.id)}
                  className={`rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                    txType === t.id
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <form onSubmit={handleTxSubmit} className="mt-4 space-y-3">
              {txErr && <p className="text-xs text-[var(--danger)]">{txErr}</p>}
              <input
                required
                autoFocus
                inputMode="decimal"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder={`Tutar (${currency})`}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-3 text-xl font-semibold tabular-nums"
              />
              <select
                value={txAccountId || accounts[0]?.id || ""}
                onChange={(e) => setTxAccountId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              {txType === "transfer" ? (
                <select
                  value={
                    txToAccountId ||
                    accounts.find((a) => a.id !== (txAccountId || accounts[0]?.id))
                      ?.id ||
                    ""
                  }
                  onChange={(e) => setTxToAccountId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      Hedef: {a.name}
                    </option>
                  ))}
                </select>
              ) : txType === "expense" ? (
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
              ) : (
                <input
                  value={txTitle}
                  onChange={(e) => setTxTitle(e.target.value)}
                  placeholder="Başlık (ör. Maaş, Ek Gelir)"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
                />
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
                disabled={txSaving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {txSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* YENİ HESAP MODALI */}
      {addAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold">Yeni Hesap Ekle</h3>
              <button
                type="button"
                onClick={() => setAddAccountOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAccountSubmit} className="mt-4 space-y-3">
              {accErr && <p className="text-xs text-[var(--danger)]">{accErr}</p>}
              <select
                value={accType}
                onChange={(e) => {
                  const next = e.target.value as AccountType;
                  setAccType(next);
                  if (next === "credit_card") {
                    setAccIcon("credit-card");
                    setAccColor("#06b6d4");
                  } else if (next === "bank") {
                    setAccIcon("landmark");
                    setAccColor("#10b981");
                  } else if (next === "personal") {
                    setAccIcon("user");
                    setAccColor("#f59e0b");
                  } else {
                    setAccIcon("wallet");
                    setAccColor("#2563eb");
                  }
                }}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2.5 text-sm"
              >
                <option value="bank">Banka Hesabı (Enpara, İş Bankası)</option>
                <option value="credit_card">Kredi Kartı (Ziraat Kredi)</option>
                <option value="cash">Nakit / Cüzdan</option>
                <option value="personal">Kişisel Borç / Alacak (Abim)</option>
              </select>
              <input
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Hesap adı"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
              />
              <input
                inputMode="decimal"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                placeholder={
                  accType === "credit_card"
                    ? "Mevcut kart borcu"
                    : "Bakiye (eksi olabilir: -30000)"
                }
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm font-semibold tabular-nums"
              />
              {accType === "credit_card" && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    inputMode="decimal"
                    value={accLimit}
                    onChange={(e) => setAccLimit(e.target.value)}
                    placeholder="Kart limiti (90000)"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <input
                    inputMode="decimal"
                    value={accStmtTotal}
                    onChange={(e) => setAccStmtTotal(e.target.value)}
                    placeholder="Son ekstre tutarı"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={accStmtDay}
                    onChange={(e) => setAccStmtDay(e.target.value)}
                    placeholder="Kesim günü (15)"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={accDueDay}
                    onChange={(e) => setAccDueDay(e.target.value)}
                    placeholder="Son ödeme (24)"
                    className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {ACCOUNT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAccColor(c)}
                    className={`h-6 w-6 rounded-full cursor-pointer ${
                      accColor === c ? "ring-2 ring-[var(--text-primary)]" : ""
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={accFav}
                  onChange={(e) => setAccFav(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Favori hesap (yıldızlı)
              </label>
              <button
                type="submit"
                disabled={accSaving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {accSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Hesabı Oluştur
              </button>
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
                setEditTxSaving(true);
                await updateTransaction(editingTxId, {
                  title: editTxTitle,
                  amount: amt,
                  transactionDate: editTxDate,
                  note: editTxNote,
                  categoryId: editTxCategoryId || null,
                });
                setEditTxSaving(false);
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
              {categories.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">
                    Kategori
                  </label>
                  <select
                    value={editTxCategoryId}
                    onChange={(e) => setEditTxCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  >
                    <option value="">Kategorisiz / Genel</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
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
                disabled={editTxSaving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                {editTxSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Değişiklikleri Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Banka / Kredi Kartı Ekran Görüntüsü Otomatik Okuma Modalı */}
      <FinanceScreenshotModal
        open={screenshotOpen}
        onClose={() => setScreenshotOpen(false)}
      />
    </div>
  );
}
