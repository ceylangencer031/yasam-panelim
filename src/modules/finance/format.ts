import type {
  CurrencyCode,
  DebtType,
  IncomeSourceType,
} from "@/core/types/database";

export const INCOME_SOURCE_LABELS: Record<IncomeSourceType, string> = {
  salary: "Maaş",
  extra: "Ek Gelir",
  other: "Diğer Gelirler",
};

export const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  bank_loan: "Banka Kredisi",
  personal: "Kişisel Borç",
  other: "Diğer Borç",
};

export const CATEGORY_COLOR_PRESETS = [
  "#10b981",
  "#0d9488",
  "#3b82f6",
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#ec4899",
  "#06b6d4",
  "#6366f1",
  "#64748b",
] as const;

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "TRY"
): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatDateTr(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const date = new Date(
    Number(parts[0]),
    Number(parts[1]) - 1,
    Number(parts[2])
  );
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMonthsIsoDate(baseIsoDate: string, monthsToAdd: number): string {
  const [yStr, mStr, dStr] = baseIsoDate.split("-");
  const baseYear = Number(yStr);
  const baseMonthIndex = Number(mStr) - 1;
  const baseDay = Number(dStr);

  const targetMonthTotal = baseYear * 12 + baseMonthIndex + monthsToAdd;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonthIndex = targetMonthTotal % 12;
  const maxDayInMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(baseDay, maxDayInMonth);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function getNextOccurrenceOfDay(dayOfMonth: number): {
  isoDate: string;
  daysUntil: number;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const maxThisMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();
  const candidateThisMonth = new Date(
    today.getFullYear(),
    today.getMonth(),
    Math.min(dayOfMonth, maxThisMonth)
  );

  let target = candidateThisMonth;
  if (candidateThisMonth < today) {
    const nextMonthYear =
      today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();
    const nextMonthIdx = (today.getMonth() + 1) % 12;
    const maxNextMonth = new Date(nextMonthYear, nextMonthIdx + 1, 0).getDate();
    target = new Date(
      nextMonthYear,
      nextMonthIdx,
      Math.min(dayOfMonth, maxNextMonth)
    );
  }

  const diffMs = target.getTime() - today.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const isoDate = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}`;

  return { isoDate, daysUntil };
}

export function parseYearMonth(input?: string): {
  yearMonth: string;
  year: number;
  month: number;
  monthStart: string;
  monthEnd: string;
  yearStart: string;
  yearEnd: string;
  label: string;
  shortLabel: string;
} {
  const fallback = getCurrentYearMonth();
  const valid = input && /^\d{4}-(0[1-9]|1[0-2])$/.test(input) ? input : fallback;
  const [yearStr, monthStr] = valid.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const monthStart = `${year}-${monthStr}-01`;
  const monthEnd = `${year}-${monthStr}-${String(lastDayOfMonth).padStart(2, "0")}`;
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;

  const dateObj = new Date(year, month - 1, 1);
  const label = new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(dateObj);

  const shortLabel = new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    year: "2-digit",
  }).format(dateObj);

  return {
    yearMonth: valid,
    year,
    month,
    monthStart,
    monthEnd,
    yearStart,
    yearEnd,
    label: label.charAt(0).toUpperCase() + label.slice(1),
    shortLabel: shortLabel.charAt(0).toUpperCase() + shortLabel.slice(1),
  };
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const { year, month } = parseYearMonth(yearMonth);
  const target = new Date(year, month - 1 + deltaMonths, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}
