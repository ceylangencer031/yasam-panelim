"use client";

import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Circle,
  CreditCard,
  FileSpreadsheet,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { getCreditCardReminderInfo } from "@/modules/finance/credit-card-reminders";
import { exportFinanceWorkbook } from "@/modules/finance/export-excel";
import { formatCurrency, getTodayIsoDate } from "@/modules/finance/format";

const INCOME_STORAGE_KEY = "yonetim_monthly_income_sim_v1";

function formatYearMonthTr(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

function getMonthPrefixOffset(todayIso: string, offsetMonths: number): string {
  const [y, m] = todayIso.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + offsetMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function DebtReliefPlanner({
  cycle,
  hideBalances,
}: {
  cycle: { startDate: string; endDate: string; label: string };
  hideBalances: boolean;
}) {
  const {
    accounts,
    transactions,
    categories,
    installmentPlans,
    recurringTemplates,
    currency,
  } = useAppData();

  const recurringIncomeSum = useMemo(
    () =>
      recurringTemplates
        .filter((t) => t.type === "income")
        .reduce((s, t) => s + t.amount, 0),
    [recurringTemplates]
  );

  const recurringExpenseSum = useMemo(
    () =>
      recurringTemplates
        .filter((t) => t.type === "expense")
        .reduce((s, t) => s + t.amount, 0),
    [recurringTemplates]
  );

  const [incomeInput, setIncomeInput] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(INCOME_STORAGE_KEY) ?? "";
    } catch {
      return "";
    }
  });

  const [sortBy, setSortBy] = useState<"soonest" | "highest_relief">("soonest");
  const [simulatedIds, setSimulatedIds] = useState<string[]>([]);

  function handleIncomeChange(val: string) {
    setIncomeInput(val);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(INCOME_STORAGE_KEY, val);
      } catch {
        // ignore
      }
    }
  }

  function toggleSim(id: string) {
    setSimulatedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const mask = (n: number) =>
    hideBalances ? "••••••" : formatCurrency(n, currency);

  const todayIso = getTodayIsoDate();
  const parsedIncome = Number(
    incomeInput.trim().replace(/\./g, "").replace(",", ".")
  );
  const monthlyIncome =
    Number.isFinite(parsedIncome) && parsedIncome > 0
      ? parsedIncome
      : recurringIncomeSum;

  const analysis = useMemo(() => {
    const activePlans = installmentPlans
      .filter((p) => p.remainingCount > 0 && p.remainingDebt > 0)
      .map((plan) => {
        const unpaid = plan.payments.filter((x) => !x.is_paid);
        const nextPay = unpaid[0];
        const lastPay = unpaid[unpaid.length - 1];
        const monthlyAmount = nextPay?.amount ?? plan.monthly_amount;
        const endYm = lastPay?.due_date?.slice(0, 7) ?? "";
        return {
          id: `plan:${plan.id}`,
          rawId: plan.id,
          name: plan.description,
          remainingCount: plan.remainingCount,
          remainingDebt: plan.remainingDebt,
          monthlyAmount: Math.round(monthlyAmount * 100) / 100,
          endYm,
          endLabel: endYm ? formatYearMonthTr(endYm) : "—",
        };
      });

    const sortedPlans = [...activePlans].sort((a, b) => {
      if (sortBy === "highest_relief") {
        return b.monthlyAmount - a.monthlyAmount;
      }
      if (a.remainingCount !== b.remainingCount) {
        return a.remainingCount - b.remainingCount;
      }
      return b.monthlyAmount - a.monthlyAmount;
    });

    const activeCards = accounts
      .filter((a) => a.account_type === "credit_card" && a.balance > 0)
      .map((card) => {
        const info = getCreditCardReminderInfo(card, todayIso);
        return {
          id: `card:${card.id}`,
          rawId: card.id,
          name: card.name,
          balance: card.balance,
          minPayment: info?.minimumPaymentAmount ?? Math.round(card.balance * 0.2 * 100) / 100,
          minRatePct: info?.minRatePct ?? 20,
        };
      })
      .sort((a, b) => a.balance - b.balance);

    // Bu ayki (veya gelecek ayki) taksit yükü
    const curYm = getMonthPrefixOffset(todayIso, 0);
    const nextYm = getMonthPrefixOffset(todayIso, 1);
    let curMonthInst = 0;
    let nextMonthInst = 0;
    for (const plan of installmentPlans) {
      for (const pay of plan.payments) {
        if (pay.is_paid) continue;
        if (pay.due_date.startsWith(curYm)) curMonthInst += pay.amount;
        else if (pay.due_date.startsWith(nextYm)) nextMonthInst += pay.amount;
      }
    }
    const currentMonthlyInstallmentLoad =
      Math.round((curMonthInst > 0 ? curMonthInst : nextMonthInst) * 100) / 100;

    const totalMonthlyFixedLoad =
      Math.round((currentMonthlyInstallmentLoad + recurringExpenseSum) * 100) /
      100;
    const currentMonthlyFreeCash =
      Math.round((monthlyIncome - totalMonthlyFixedLoad) * 100) / 100;

    // Simülasyon hesabı
    let simMonthlyRelief = 0;
    let simPayoffCost = 0;
    for (const p of activePlans) {
      if (simulatedIds.includes(p.id)) {
        simMonthlyRelief += p.monthlyAmount;
        simPayoffCost += p.remainingDebt;
      }
    }
    for (const c of activeCards) {
      if (simulatedIds.includes(c.id)) {
        simMonthlyRelief += c.minPayment;
        simPayoffCost += c.balance;
      }
    }
    simMonthlyRelief = Math.round(simMonthlyRelief * 100) / 100;
    simPayoffCost = Math.round(simPayoffCost * 100) / 100;

    // Gelecek 6 aylık rahatlama takvimi
    const timeline = Array.from({ length: 6 }, (_, idx) => {
      const ym = getMonthPrefixOffset(todayIso, idx);
      let monthTotal = 0;
      const finishingHere: { name: string; monthly: number }[] = [];

      for (const plan of installmentPlans) {
        const unpaid = plan.payments.filter((x) => !x.is_paid);
        if (unpaid.length === 0) continue;
        for (const pay of unpaid) {
          if (pay.due_date.startsWith(ym)) {
            monthTotal += pay.amount;
          }
        }
        const lastUnpaid = unpaid[unpaid.length - 1];
        if (lastUnpaid && lastUnpaid.due_date.startsWith(ym)) {
          finishingHere.push({
            name: plan.description,
            monthly: lastUnpaid.amount,
          });
        }
      }

      monthTotal = Math.round(monthTotal * 100) / 100;
      const freeCash =
        monthlyIncome > 0
          ? Math.round((monthlyIncome - monthTotal - recurringExpenseSum) * 100) /
            100
          : null;

      return {
        ym,
        label: formatYearMonthTr(ym),
        monthTotal,
        finishingHere,
        freeCash,
      };
    });

    return {
      sortedPlans,
      activeCards,
      currentMonthlyInstallmentLoad,
      totalMonthlyFixedLoad,
      currentMonthlyFreeCash,
      simMonthlyRelief,
      simPayoffCost,
      timeline,
    };
  }, [
    accounts,
    installmentPlans,
    monthlyIncome,
    recurringExpenseSum,
    simulatedIds,
    sortBy,
    todayIso,
  ]);

  const topQuickWin = analysis.sortedPlans[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Üst Özet & Gelir Simülatörü */}
      <section className="rounded-2xl border border-[var(--accent)]/25 bg-gradient-to-br from-[var(--bg-surface)] via-[var(--bg-surface)] to-emerald-500/5 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Borç Bitirme &amp; Rahatlama Analizi
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Hangi borç veya taksit bittiğinde cebinde ne kadar para
                kalacağını gör.
              </p>
            </div>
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
            Excel İndir
          </button>
        </div>

        {/* Aylık Gelir Girişi + Özet Kartlar */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 p-3">
            <label className="text-[11px] font-medium text-[var(--text-muted)]">
              Aylık Gelir / Maaş ({currency})
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={incomeInput}
              onChange={(e) => handleIncomeChange(e.target.value)}
              placeholder={
                recurringIncomeSum > 0
                  ? `Oto: ${recurringIncomeSum}`
                  : "Örn. 65000"
              }
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm font-semibold tabular-nums"
            />
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 p-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              Aylık Sabit Yük (Taksit + Tekrarlayan)
            </p>
            <p className="mt-1.5 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {mask(analysis.totalMonthlyFixedLoad)}
            </p>
            <p className="text-[10px] text-[var(--text-muted)] tabular-nums">
              Taksit: {mask(analysis.currentMonthlyInstallmentLoad)} · Sabit:{" "}
              {mask(recurringExpenseSum)}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 p-3">
            <p className="text-[11px] font-medium text-[var(--text-muted)]">
              {monthlyIncome > 0
                ? "Şu An Aylık Kalan Rahat Para"
                : "En Hızlı Rahatlama Önerisi"}
            </p>
            {monthlyIncome > 0 ? (
              <>
                <p
                  className={`mt-1.5 text-lg font-bold tabular-nums ${
                    analysis.currentMonthlyFreeCash >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {mask(analysis.currentMonthlyFreeCash)}
                </p>
                {topQuickWin && (
                  <p className="text-[10px] text-[var(--text-muted)] truncate">
                    İlk biten: {topQuickWin.name} (+
                    {mask(topQuickWin.monthlyAmount)}/ay)
                  </p>
                )}
              </>
            ) : (
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Aylık gelirini yazarsan her borç bittiğinde cebinde kalacak net
                parayı otomatik hesaplarım.
              </p>
            )}
          </div>
        </div>

        {/* Simülasyon Çubuğu */}
        {simulatedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs">
            <div className="space-y-0.5 tabular-nums">
              <p className="font-bold text-emerald-700 dark:text-emerald-300">
                Seçili {simulatedIds.length} borç biterse aylık rahatlama: +
                {mask(analysis.simMonthlyRelief)} / ay
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Kapatma tutarı: {mask(analysis.simPayoffCost)}
                {monthlyIncome > 0 && (
                  <>
                    {" "}
                    · Yeni aylık kalacak paran:{" "}
                    <strong className="text-[var(--text-primary)]">
                      {mask(
                        analysis.currentMonthlyFreeCash +
                          analysis.simMonthlyRelief
                      )}
                    </strong>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSimulatedIds([])}
              className="rounded-lg border border-emerald-500/30 bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Sıfırla
            </button>
          </div>
        )}
      </section>

      {/* Hangi Taksit Biterse Ne Kadar Rahatlarsın? */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Hangi Taksit Biterse Ne Kadar Rahatlarsın?
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Satırlara tıklayarak &ldquo;bitmiş gibi&rdquo; simülasyon
              yapabilirsin.
            </p>
          </div>
          <div className="flex gap-1 rounded-xl bg-[var(--bg-page)] p-1 text-[11px]">
            <button
              type="button"
              onClick={() => setSortBy("soonest")}
              className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                sortBy === "soonest"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)]"
              }`}
            >
              En Yakın Bitiş
            </button>
            <button
              type="button"
              onClick={() => setSortBy("highest_relief")}
              className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                sortBy === "highest_relief"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)]"
              }`}
            >
              En Çok Rahatlatan
            </button>
          </div>
        </div>

        {analysis.sortedPlans.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            Aktif taksit planı bulunmuyor.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {analysis.sortedPlans.map((plan) => {
              const checked = simulatedIds.includes(plan.id);
              const afterFreeCash =
                monthlyIncome > 0
                  ? Math.round(
                      (analysis.currentMonthlyFreeCash + plan.monthlyAmount) *
                        100
                    ) / 100
                  : null;

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => toggleSim(plan.id)}
                  className={`flex w-full items-center justify-between gap-3 py-3 text-left transition-colors cursor-pointer ${
                    checked ? "bg-emerald-500/5 px-2 -mx-2 rounded-xl" : ""
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {checked ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {plan.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {plan.remainingCount} ay kaldı ({plan.endLabel} bitiş) ·
                        Kalan: {mask(plan.remainingDebt)}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      +{mask(plan.monthlyAmount)}/ay
                    </p>
                    {afterFreeCash !== null && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Kalacak: {mask(afterFreeCash)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Kredi Kartları — Kapatma Önceliği (Kartopu) */}
      {analysis.activeCards.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-rose-500" />
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Kredi Kartları — En Hızlı Kapatma Sırası
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                En küçük borçlu karttan başlayarak kapatırsan aylık asgari ödeme
                yükün hızla düşer.
              </p>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-default)]">
            {analysis.activeCards.map((card, idx) => {
              const checked = simulatedIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => toggleSim(card.id)}
                  className={`flex w-full items-center justify-between gap-3 py-3 text-left transition-colors cursor-pointer ${
                    checked ? "bg-emerald-500/5 px-2 -mx-2 rounded-xl" : ""
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {checked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--text-secondary)]">
                        {idx + 1}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {card.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        Güncel borç: {mask(card.balance)} · Asgari (%
                        {card.minRatePct})
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      +{mask(card.minPayment)}/ay
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      asgari yük azalır
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Ay Ay Rahatlama Takvimi (6 Ay) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="h-4 w-4 text-[var(--accent)]" />
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Ay Ay Rahatlama Takvimi (Gelecek 6 Ay)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Taksitler bittikçe aylık ödemenin nasıl düştüğünü ve ne zaman
              rahatlayacağını gör.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {analysis.timeline.map((m) => (
            <div
              key={m.ym}
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                m.finishingHere.length > 0
                  ? "border-emerald-500/35 bg-emerald-500/5"
                  : "border-[var(--border-default)] bg-[var(--bg-page)]/60"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {m.label}
                </span>
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  Taksit: {mask(m.monthTotal)}
                </span>
              </div>
              {m.freeCash !== null && (
                <p className="flex items-center gap-1 text-xs font-semibold tabular-nums">
                  <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
                  <span
                    className={
                      m.freeCash >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-500"
                    }
                  >
                    Kalacak: {mask(m.freeCash)}
                  </span>
                </p>
              )}
              {m.finishingHere.length > 0 ? (
                <div className="space-y-0.5 pt-1 border-t border-emerald-500/20">
                  {m.finishingHere.map((fin, i) => (
                    <p
                      key={`${fin.name}-${i}`}
                      className="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                    >
                      ✓ Bitiyor: {fin.name} (+{mask(fin.monthly)}/ay)
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Bu ay biten taksit yok
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
