"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Gamepad2,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import type { AppModuleId } from "@/core/config/modules";
import { useAppData } from "@/core/store/app-data-provider";
import { getBillingCycleRange } from "@/modules/finance/accounts-types";
import {
  formatCurrency,
  formatDateTr,
  getCurrentYearMonth,
  shiftYearMonth,
} from "@/modules/finance/format";
import { DashboardWeatherStrip } from "@/modules/weather/components/dashboard-weather-strip";
import { AccountIconBadge } from "@/modules/finance/components/account-icon";
import { DashboardMatchesCard } from "@/modules/sports/components/dashboard-matches-card";
import { PcUpdatesAlertCard } from "@/modules/pc/components/pc-updates-alert-card";
import { DashboardShiftCard } from "@/modules/shifts/components/dashboard-shift-card";
import { DashboardTodosCard } from "@/modules/todos/components/dashboard-todos-card";
import { CustomizePanelModal } from "@/components/customize-panel-modal";

export default function DashboardHomePage() {
  const {
    user,
    profile,
    locations,
    accounts,
    transactions,
    installmentPlans,
    accountsSchemaReady,
    visibleModules,
    moduleOrder,
    loading,
    currency,
    cycleStartDay,
  } = useAppData();

  const [customizeOpen, setCustomizeOpen] = useState(false);

  const defaultLocation =
    locations.find((loc) => loc.is_default) ?? locations[0] ?? null;

  const summary = useMemo(() => {
    const cycle = getBillingCycleRange(cycleStartDay, 0);
    let totalAssets = 0;
    let totalDebts = 0;
    for (const acc of accounts) {
      if (acc.account_type === "credit_card") {
        totalDebts += Math.max(acc.balance, 0);
      } else if (acc.balance >= 0) {
        totalAssets += acc.balance;
      } else {
        totalDebts += Math.abs(acc.balance);
      }
    }

    const cycleTx = transactions.filter(
      (t) =>
        t.transaction_date >= cycle.startDate &&
        t.transaction_date <= cycle.endDate
    );
    const cycleExpense = cycleTx
      .filter((t) => t.type === "expense")
      .reduce((s, t) => s + t.amount, 0);

    const nextYM = shiftYearMonth(getCurrentYearMonth(), 1);
    const nextMonthInstallments = installmentPlans
      .flatMap((p) =>
        p.payments
          .filter((pay) => !pay.is_paid && pay.due_date.startsWith(nextYM))
          .map((pay) => ({
            ...pay,
            planTitle: p.description,
            totalCount: p.installment_count,
          }))
      )
      .sort((a, b) => a.due_date.localeCompare(b.due_date));

    const nextMonthInstallmentTotal = nextMonthInstallments.reduce(
      (s, i) => s + i.amount,
      0
    );

    return {
      cycle,
      totalAssets,
      totalDebts,
      cycleExpense,
      nextMonthInstallments,
      nextMonthInstallmentTotal,
    };
  }, [accounts, transactions, installmentPlans, cycleStartDay]);

  const displayName =
    profile?.full_name?.trim() || user?.email?.split("@")[0] || "";

  const activeOrderedModules = useMemo(
    () => moduleOrder.filter((id) => visibleModules[id]),
    [moduleOrder, visibleModules]
  );

  function renderModule(id: AppModuleId) {
    switch (id) {
      case "shifts":
        return <DashboardShiftCard key="shifts" />;
      case "todos":
        return <DashboardTodosCard key="todos" />;
      case "weather":
        return (
          <DashboardWeatherStrip key="weather" location={defaultLocation} />
        );
      case "pc":
        return <PcUpdatesAlertCard key="pc" />;
      case "sports":
        return <DashboardMatchesCard key="sports" />;
      case "discover":
        return (
          <Link
            key="discover"
            href="/kesfet"
            prefetch
            className="block rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Gamepad2 className="h-4 w-4 text-[var(--accent)]" />
                Oyun Fırsatları, Film &amp; Dizi
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                Keşfet <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              Epic Games haftalık ücretsiz oyunları, Steam &amp; Epic indirimleri
              ve dijitale yeni düşen filmler / diziler.
            </p>
          </Link>
        );
      case "finance":
        return (
          <div key="finance" className="space-y-4">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Link
                href="/finans"
                prefetch
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <p className="text-xs text-[var(--text-muted)]">Toplam Varlık</p>
                <p className="mt-1.5 text-lg font-semibold text-[var(--success)] tabular-nums">
                  {formatCurrency(summary.totalAssets, currency)}
                </p>
              </Link>
              <Link
                href="/finans"
                prefetch
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <p className="text-xs text-[var(--text-muted)]">Toplam Borç</p>
                <p className="mt-1.5 text-lg font-semibold text-[var(--danger)] tabular-nums">
                  {formatCurrency(summary.totalDebts, currency)}
                </p>
              </Link>
              <Link
                href="/finans?sekme=installments"
                prefetch
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <p className="text-xs text-[var(--text-muted)]">
                  Gelecek Ay Taksitleri
                </p>
                <p className="mt-1.5 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(summary.nextMonthInstallmentTotal, currency)}
                </p>
              </Link>
              <Link
                href="/finans?sekme=transactions"
                prefetch
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
              >
                <p className="text-xs text-[var(--text-muted)]">Dönem Gider</p>
                <p className="mt-1.5 text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                  {formatCurrency(summary.cycleExpense, currency)}
                </p>
              </Link>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Hesaplar
                  </h2>
                  <Link
                    href="/finans"
                    prefetch
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Tümü <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {!accountsSchemaReady ? (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    Hesap tabloları hazır değil.
                  </p>
                ) : accounts.length === 0 ? (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <p className="text-sm text-[var(--text-muted)]">
                      Henüz hesap eklemediniz.
                    </p>
                    <Link
                      href="/finans"
                      className="text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Hesap Ekle →
                    </Link>
                  </div>
                ) : (
                  <div className="mt-2 divide-y divide-[var(--border-default)]">
                    {accounts.slice(0, 6).map((acc) => {
                      const isCard = acc.account_type === "credit_card";
                      return (
                        <Link
                          key={acc.id}
                          href={`/finans/hesap/${acc.id}`}
                          prefetch
                          className="flex items-center justify-between gap-3 py-3 hover:opacity-85"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <AccountIconBadge
                              icon={acc.icon}
                              color={acc.color}
                              isFavorite={acc.is_favorite}
                              size="sm"
                            />
                            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {acc.name}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 text-sm font-semibold tabular-nums ${
                              isCard
                                ? "text-[var(--danger)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {formatCurrency(acc.balance, currency)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Layers className="h-4 w-4 text-[var(--accent)]" />
                    Gelecek Ay Ödenecek Taksitler
                  </span>
                  <Link
                    href="/finans?sekme=installments"
                    prefetch
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Taksitler <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {summary.nextMonthInstallments.length === 0 ? (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <p className="text-sm text-[var(--text-muted)]">
                      Gelecek ay için kayıtlı taksit yok.
                    </p>
                    <Link
                      href="/finans?sekme=installments"
                      className="text-xs font-semibold text-[var(--accent)] hover:underline"
                    >
                      Taksit Ekle →
                    </Link>
                  </div>
                ) : (
                  <div className="mt-2 divide-y divide-[var(--border-default)]">
                    {summary.nextMonthInstallments.slice(0, 6).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--text-primary)]">
                            {item.planTitle}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {item.installment_number}/{item.totalCount}. taksit
                            · {formatDateTr(item.due_date)}
                          </p>
                        </div>
                        <span className="shrink-0 font-semibold text-[var(--text-primary)] tabular-nums">
                          {formatCurrency(item.amount, currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        );
    }
  }

  if (loading && !profile) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-7 w-44 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="h-24 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
          <div className="h-24 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
          <div className="h-24 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
          <div className="h-24 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            Merhaba, {displayName}
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Bölümleri istediğiniz sıraya çekebilir veya gizleyebilirsiniz
          </p>
        </div>

        <button
          id="btn-open-customize"
          type="button"
          onClick={() => setCustomizeOpen(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
          Düzenle &amp; Sırala
        </button>
      </section>

      {activeOrderedModules.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Tüm bölümler gizlendi
          </p>
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Bölümleri Aç
          </button>
        </section>
      ) : (
        <div className="w-full min-w-0 space-y-4 sm:space-y-5">
          {activeOrderedModules.map((id) => renderModule(id))}
        </div>
      )}

      <CustomizePanelModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}
