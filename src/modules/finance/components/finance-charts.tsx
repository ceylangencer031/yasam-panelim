"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import type { CurrencyCode } from "@/core/types/database";
import type {
  FutureCalendarMonth,
  MonthlyTrendPoint,
} from "@/modules/finance/advanced-queries";
import { formatCurrency } from "@/modules/finance/format";

function compactAxisValue(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value / 1_000)}B`;
  }
  return String(value);
}

export function IncomeExpenseChart({
  data,
  currency,
}: {
  data: MonthlyTrendPoint[];
  currency: CurrencyCode;
}) {
  const hasAnyData = data.some((d) => d.income > 0 || d.expense > 0);

  if (!hasAnyData) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
        Son 6 ay için gelir veya gider kaydı girdiğinizde karşılaştırma grafiği
        otomatik oluşacaktır.
      </p>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border-default)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={compactAxisValue}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
            contentStyle={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              borderRadius: "12px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === "income" ? "Gelir" : "Gider",
            ]}
          />
          <Legend
            formatter={(val) => (val === "income" ? "Gelir" : "Gider")}
            wrapperStyle={{ fontSize: "12px" }}
          />
          <Bar
            dataKey="income"
            name="income"
            fill="#10b981"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="expense"
            name="expense"
            fill="#ef4444"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FutureLoadChart({
  data,
  currency,
}: {
  data: FutureCalendarMonth[];
  currency: CurrencyCode;
}) {
  const hasAnyLoad = data.some((m) => m.totalDue > 0);

  if (!hasAnyLoad) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
        Taksit veya aylık ödemeli borç eklediğinizde gelecek 12 ayın ödeme yükü
        grafiği burada otomatik olarak hesaplanacaktır.
      </p>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border-default)"
            vertical={false}
          />
          <XAxis
            dataKey="shortLabel"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={compactAxisValue}
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
            contentStyle={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-default)",
              borderRadius: "12px",
              fontSize: "12px",
              color: "var(--text-primary)",
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), currency),
              name === "installmentsTotal" ? "Taksitler" : "Kredi / Borçlar",
            ]}
          />
          <Legend
            formatter={(val) =>
              val === "installmentsTotal" ? "Taksitler" : "Kredi / Borçlar"
            }
            wrapperStyle={{ fontSize: "12px" }}
          />
          <Bar
            dataKey="installmentsTotal"
            stackId="load"
            fill="#0d9488"
            radius={[0, 0, 0, 0]}
            maxBarSize={30}
          />
          <Bar
            dataKey="debtsTotal"
            stackId="load"
            fill="#f59e0b"
            radius={[6, 6, 0, 0]}
            maxBarSize={30}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
