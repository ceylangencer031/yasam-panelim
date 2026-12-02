import type { CurrencyCode } from "@/core/types/database";

export type AccountType = "credit_card" | "bank" | "cash" | "personal";
export type AccountIconKey =
  | "wallet"
  | "landmark"
  | "credit-card"
  | "piggy-bank"
  | "user";
export type TransactionType =
  | "expense"
  | "income"
  | "payment"
  | "transfer"
  | "reconciliation";

export interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  account_type: AccountType;
  icon: AccountIconKey;
  color: string;
  balance: number;
  credit_limit: number;
  statement_day: number;
  due_day: number;
  cycle_statement_total: number;
  cycle_paid_amount: number;
  currency: CurrencyCode;
  is_favorite: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TransactionRow {
  id: string;
  user_id: string;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  type: TransactionType;
  title: string;
  note: string;
  amount: number;
  signed_delta: number;
  transaction_date: string;
  currency: CurrencyCode;
  created_at: string;
}

export interface EnrichedTransaction extends TransactionRow {
  accountName: string;
  accountType: AccountType;
  accountIcon: AccountIconKey;
  accountColor: string;
  toAccountName: string | null;
  categoryName: string | null;
  categoryColor: string | null;
}

export interface CategoryBudgetRow {
  id: string;
  user_id: string;
  category_id: string;
  monthly_limit: number;
  created_at: string;
  updated_at: string;
}

export interface BillingCycleRange {
  startDate: string;
  endDate: string;
  label: string;
  fullLabel: string;
  offset: number;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  credit_card: "Kredi Kartı",
  bank: "Banka Hesabı",
  cash: "Nakit / Cüzdan",
  personal: "Kişisel Hesap / Borç-Alacak",
};

export const ACCOUNT_COLORS = [
  "#06b6d4",
  "#10b981",
  "#ef4444",
  "#2563eb",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#64748b",
] as const;

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatShortDayMonth(d: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
  }).format(d);
}

/**
 * Kullanıcının seçtiği döngü gününe göre (ör. her ayın 15'i) "15 Kas – 14 Ara" aralığını hesaplar.
 */
export function getBillingCycleRange(
  startDay: number,
  offsetMonths = 0,
  referenceDate = new Date()
): BillingCycleRange {
  const safeDay = Math.min(Math.max(Math.round(startDay || 1), 1), 28);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const cycleStartYear = today.getFullYear();
  let cycleStartMonth = today.getMonth();
  if (today.getDate() < safeDay) {
    cycleStartMonth -= 1;
  }
  cycleStartMonth += offsetMonths;

  const startObj = new Date(cycleStartYear, cycleStartMonth, safeDay);
  const nextStartObj = new Date(cycleStartYear, cycleStartMonth + 1, safeDay);
  const endObj = new Date(
    nextStartObj.getFullYear(),
    nextStartObj.getMonth(),
    nextStartObj.getDate() - 1
  );

  const label = `${formatShortDayMonth(startObj)} – ${formatShortDayMonth(endObj)}`;
  const fullLabel = `${label} ${endObj.getFullYear()}`;

  return {
    startDate: toIsoDate(startObj),
    endDate: toIsoDate(endObj),
    label,
    fullLabel,
    offset: offsetMonths,
  };
}

export function getCreditCardCycles(statementDay: number, dueDay: number) {
  const safeStmt = Math.min(Math.max(statementDay || 15, 1), 28);
  const currentCycle = getBillingCycleRange(safeStmt, 0);
  const previousCycle = getBillingCycleRange(safeStmt, -1);

  // Son ödeme tarihi: önceki döngünün bitiş tarihinden sonra gelen ilk dueDay
  const [ey, em, ed] = previousCycle.endDate.split("-").map(Number);
  const prevEnd = new Date(ey, em - 1, ed);
  const dueYear = prevEnd.getFullYear();
  let dueMonth = prevEnd.getMonth();
  if (dueDay <= prevEnd.getDate()) {
    dueMonth += 1;
  }
  const maxDay = new Date(dueYear, dueMonth + 1, 0).getDate();
  const dueDateObj = new Date(dueYear, dueMonth, Math.min(dueDay, maxDay));

  return {
    currentCycle,
    previousCycle,
    dueDateIso: toIsoDate(dueDateObj),
    dueDateLabel: new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(dueDateObj),
  };
}
