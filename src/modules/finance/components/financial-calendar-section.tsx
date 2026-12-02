"use client";

import { useState } from "react";
import { CalendarDays, Flag, Layers, Landmark } from "lucide-react";
import type { CurrencyCode } from "@/core/types/database";
import type {
  FutureCalendarMonth,
  PayoffMilestone,
} from "@/modules/finance/advanced-queries";
import { FutureLoadChart } from "@/modules/finance/components/finance-charts";
import { formatCurrency, formatDateTr } from "@/modules/finance/format";

export function FinancialCalendarSection({
  months,
  milestones,
  currency,
  nextMonthTotalDue,
}: {
  months: FutureCalendarMonth[];
  milestones: PayoffMilestone[];
  currency: CurrencyCode;
  nextMonthTotalDue: number;
}) {
  const [selectedYM, setSelectedYM] = useState<string>(
    months[0]?.yearMonth ?? ""
  );

  const selectedMonth =
    months.find((m) => m.yearMonth === selectedYM) ?? months[0] ?? null;
  const total12MonthLoad = months.reduce((s, m) => s + m.totalDue, 0);

  return (
    <div className="space-y-6">
      {/* 12 Aylık Ödeme Yükü Grafiği */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-default)] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Gelecek 12 Ay Ödeme Yükü (Finansal Takvim)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Önümüzdeki aylarda taksitler ve aktif borçlar için ödeyeceğiniz
              toplam tutarlar
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-right">
            <div className="rounded-xl bg-[var(--bg-page)] px-3.5 py-2">
              <p className="text-[11px] text-[var(--text-muted)]">
                Önümüzdeki Ay
              </p>
              <p className="font-mono text-sm font-bold text-[var(--accent)] tabular-nums">
                {formatCurrency(nextMonthTotalDue, currency)}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-page)] px-3.5 py-2">
              <p className="text-[11px] text-[var(--text-muted)]">
                12 Aylık Toplam Yük
              </p>
              <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(total12MonthLoad, currency)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <FutureLoadChart data={months} currency={currency} />
        </div>
      </section>

      {/* Ay Ay Tıklanabilir Takvim ve Detay Kalemler */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-3">
            <CalendarDays className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Aylık Ödeme Özeti
            </h3>
          </div>

          <div className="mt-3 space-y-1.5">
            {months.map((m) => {
              const active = m.yearMonth === selectedMonth?.yearMonth;
              return (
                <button
                  key={m.yearMonth}
                  type="button"
                  onClick={() => setSelectedYM(m.yearMonth)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold"
                      : "hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  <span>{m.label}</span>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {formatCurrency(m.totalDue, currency)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="space-y-6 lg:col-span-3">
          {/* Seçilen Ayın Ödeme Kalemleri */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  {selectedMonth?.label ?? ""} Ödeme Detayı
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Taksitler:{" "}
                  {formatCurrency(
                    selectedMonth?.installmentsTotal ?? 0,
                    currency
                  )}{" "}
                  · Borçlar:{" "}
                  {formatCurrency(selectedMonth?.debtsTotal ?? 0, currency)}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                {formatCurrency(selectedMonth?.totalDue ?? 0, currency)}
              </span>
            </div>

            {!selectedMonth || selectedMonth.items.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--text-muted)]">
                Bu ay için planlanmış taksit veya aylık borç ödemesi bulunmuyor.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-default)]">
                {selectedMonth.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.kind === "installment" ? (
                        <Layers className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      ) : (
                        <Landmark className="h-4 w-4 shrink-0 text-amber-500" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatDateTr(item.dueDate)} · {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatCurrency(item.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Borçların Tamamen Biteceği Tarihler */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
            <div className="flex items-center gap-2 border-b border-[var(--border-default)] pb-3">
              <Flag className="h-4 w-4 text-[var(--success)]" />
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Borçların Tamamen Biteceği Tarihler
              </h3>
            </div>

            {milestones.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-muted)]">
                Bitiş tarihi tanımlı aktif taksit veya borç bulunmuyor.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-default)]">
                {milestones.map((ms) => (
                  <div
                    key={`${ms.kind}-${ms.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[var(--text-primary)]">
                        {ms.name}
                      </p>
                      <p className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                        Kalan: {formatCurrency(ms.remainingDebt, currency)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-[var(--success)]">
                      {formatDateTr(ms.endDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
