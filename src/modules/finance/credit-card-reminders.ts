import type { AccountRow } from "@/modules/finance/accounts-types";

export type CreditCardPaymentStatus = "paid" | "min_covered" | "unpaid";

export interface CreditCardReminderInfo {
  accountId: string;
  accountName: string;
  statementDay: number;
  dueDay: number;
  nextStatementIso: string;
  nextDueIso: string;
  daysUntilStatement: number;
  daysUntilDue: number;
  remainingDebt: number;
  creditLimit: number;
  cyclePaidAmount: number;
  minRatePct: 20 | 40;
  minimumPaymentAmount: number;
  fullPaymentAmount: number;
  paymentStatus: CreditCardPaymentStatus;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getNextOccurrenceIso(dayOfMonth: number, todayIso: string): string {
  const today = parseIsoDate(todayIso);
  const year = today.getFullYear();
  const month = today.getMonth();
  const todayDay = today.getDate();

  const safeDay = Math.min(Math.max(Math.round(dayOfMonth || 15), 1), 31);
  const maxThisMonth = new Date(year, month + 1, 0).getDate();
  const targetThisMonth = Math.min(safeDay, maxThisMonth);

  if (todayDay <= targetThisMonth) {
    return toIsoDate(new Date(year, month, targetThisMonth));
  }

  const maxNextMonth = new Date(year, month + 2, 0).getDate();
  const targetNextMonth = Math.min(safeDay, maxNextMonth);
  return toIsoDate(new Date(year, month + 1, targetNextMonth));
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function getCreditCardReminderInfo(
  account: Pick<
    AccountRow,
    | "id"
    | "name"
    | "account_type"
    | "balance"
    | "credit_limit"
    | "statement_day"
    | "due_day"
    | "cycle_paid_amount"
  >,
  todayIso: string
): CreditCardReminderInfo | null {
  if (account.account_type !== "credit_card") return null;

  const statementDay = Math.min(Math.max(account.statement_day || 15, 1), 28);
  const dueDay = Math.min(Math.max(account.due_day || 24, 1), 28);

  const nextStatementIso = getNextOccurrenceIso(statementDay, todayIso);
  const nextDueIso = getNextOccurrenceIso(dueDay, todayIso);

  const daysUntilStatement = Math.max(0, diffDaysIso(todayIso, nextStatementIso));
  const daysUntilDue = Math.max(0, diffDaysIso(todayIso, nextDueIso));

  const remainingDebt = Math.max(Number(account.balance) || 0, 0);
  const creditLimit = Math.max(Number(account.credit_limit) || 0, 0);
  const cyclePaidAmount = Math.max(Number(account.cycle_paid_amount) || 0, 0);

  // BDDK standardına göre 50.000 TL üstü limitlerde asgari ödeme %40, aksi halde %20
  const minRatePct: 20 | 40 = creditLimit > 50000 ? 40 : 20;
  const minimumPaymentAmount =
    remainingDebt > 0
      ? Math.min(
          remainingDebt,
          Math.round(remainingDebt * (minRatePct / 100) * 100) / 100
        )
      : 0;
  const fullPaymentAmount = remainingDebt;

  let paymentStatus: CreditCardPaymentStatus = "unpaid";
  if (remainingDebt <= 0) {
    paymentStatus = "paid";
  } else if (cyclePaidAmount >= minimumPaymentAmount && cyclePaidAmount > 0) {
    paymentStatus = "min_covered";
  }

  return {
    accountId: account.id,
    accountName: account.name,
    statementDay,
    dueDay,
    nextStatementIso,
    nextDueIso,
    daysUntilStatement,
    daysUntilDue,
    remainingDebt,
    creditLimit,
    cyclePaidAmount,
    minRatePct,
    minimumPaymentAmount,
    fullPaymentAmount,
    paymentStatus,
  };
}

export function formatCountdownLabel(days: number): string {
  if (days <= 0) return "Bugün";
  if (days === 1) return "Yarın";
  return `${days} gün`;
}
