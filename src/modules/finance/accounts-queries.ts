import { createServerSupabaseClient } from "@/core/supabase/server";
import type { CurrencyCode, ExpenseCategoryRow } from "@/core/types/database";
import {
  getBillingCycleRange,
  getCreditCardCycles,
  type AccountRow,
  type BillingCycleRange,
  type CategoryBudgetRow,
  type EnrichedTransaction,
  type TransactionRow,
} from "./accounts-types";
import { formatDateTr } from "./format";

export interface DateGroupedTransactions {
  date: string;
  dateLabel: string;
  dailyNet: number;
  items: EnrichedTransaction[];
}

export interface BudgetProgressItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  monthlyLimit: number;
  spent: number;
  remaining: number;
  pct: number;
}

export interface UnifiedFinanceData {
  schemaReady: boolean;
  currency: CurrencyCode;
  cycleStartDay: number;
  cycle: BillingCycleRange;
  accounts: AccountRow[];
  categories: ExpenseCategoryRow[];
  transactions: EnrichedTransaction[];
  groupedTransactions: DateGroupedTransactions[];
  totalAssets: number;
  totalDebts: number;
  netWorth: number;
  cycleIncome: number;
  cycleExpense: number;
  budgets: BudgetProgressItem[];
  categoryBreakdown: {
    name: string;
    color: string;
    total: number;
    pct: number;
    count: number;
  }[];
}

export interface AccountDetailData {
  schemaReady: boolean;
  account: AccountRow | null;
  otherAccounts: AccountRow[];
  categories: ExpenseCategoryRow[];
  transactions: EnrichedTransaction[];
  groupedTransactions: DateGroupedTransactions[];
  cycles: ReturnType<typeof getCreditCardCycles> | null;
  currentCycleSpent: number;
  currency: CurrencyCode;
}

export interface DashboardAccountsSnapshot {
  schemaReady: boolean;
  accounts: AccountRow[];
  totalAssets: number;
  totalDebts: number;
  cycleIncome: number;
  cycleExpense: number;
  cycleLabel: string;
}

function isMissingTableError(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message?.includes("Could not find the table"))
  );
}

function normalizeAccount(row: AccountRow): AccountRow {
  return {
    ...row,
    balance: Number(row.balance),
    credit_limit: Number(row.credit_limit),
    cycle_statement_total: Number(row.cycle_statement_total),
    cycle_paid_amount: Number(row.cycle_paid_amount),
  };
}

export function groupTransactionsByDate(
  items: EnrichedTransaction[]
): DateGroupedTransactions[] {
  const map = new Map<string, EnrichedTransaction[]>();
  for (const item of items) {
    const arr = map.get(item.transaction_date) ?? [];
    arr.push(item);
    map.set(item.transaction_date, arr);
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => {
      const dailyNet = list.reduce((sum, tx) => {
        if (tx.type === "income") return sum + tx.amount;
        if (tx.type === "expense") return sum - tx.amount;
        return sum;
      }, 0);

      return {
        date,
        dateLabel: formatDateTr(date),
        dailyNet: Math.round(dailyNet * 100) / 100,
        items: list,
      };
    });
}

function enrichTransactions(
  rows: TransactionRow[],
  accounts: AccountRow[],
  categories: ExpenseCategoryRow[]
): EnrichedTransaction[] {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  return rows.map((row) => {
    const acc = accountMap.get(row.account_id);
    const toAcc = row.to_account_id ? accountMap.get(row.to_account_id) : null;
    const cat = row.category_id ? categoryMap.get(row.category_id) : null;

    return {
      ...row,
      amount: Number(row.amount),
      signed_delta: Number(row.signed_delta),
      accountName: acc?.name ?? "Hesap",
      accountType: acc?.account_type ?? "bank",
      accountIcon: acc?.icon ?? "wallet",
      accountColor: acc?.color ?? "#64748b",
      toAccountName: toAcc?.name ?? null,
      categoryName: cat?.name ?? null,
      categoryColor: cat?.color ?? null,
    };
  });
}

export async function getUnifiedFinanceData(
  userId: string,
  currency: CurrencyCode,
  cycleStartDay = 15,
  cycleOffset = 0
): Promise<UnifiedFinanceData> {
  const supabase = await createServerSupabaseClient();
  const cycle = getBillingCycleRange(cycleStartDay, cycleOffset);

  const [accountsRes, categoriesRes, txRes, budgetsRes] = await Promise.all([
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("is_favorite", { ascending: false })
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .returns<AccountRow[]>(),
    supabase
      .from("expense_categories")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("name", { ascending: true })
      .returns<ExpenseCategoryRow[]>(),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300)
      .returns<TransactionRow[]>(),
    supabase
      .from("category_budgets")
      .select("*")
      .eq("user_id", userId)
      .returns<CategoryBudgetRow[]>(),
  ]);

  if (
    isMissingTableError(accountsRes.error) ||
    isMissingTableError(txRes.error)
  ) {
    return {
      schemaReady: false,
      currency,
      cycleStartDay,
      cycle,
      accounts: [],
      categories: categoriesRes.data ?? [],
      transactions: [],
      groupedTransactions: [],
      totalAssets: 0,
      totalDebts: 0,
      netWorth: 0,
      cycleIncome: 0,
      cycleExpense: 0,
      budgets: [],
      categoryBreakdown: [],
    };
  }

  const accounts = (accountsRes.data ?? []).map(normalizeAccount);
  const categories = categoriesRes.data ?? [];
  const allTransactions = enrichTransactions(
    txRes.data ?? [],
    accounts,
    categories
  );

  // Seçili faturalandırma döngüsündeki işlemler
  const cycleTransactions = allTransactions.filter(
    (t) =>
      t.transaction_date >= cycle.startDate &&
      t.transaction_date <= cycle.endDate
  );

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

  const cycleIncome = cycleTransactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);

  const cycleExpense = cycleTransactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);

  // Kategori harcama dağılımı (dönem içi)
  const spentByCategory = new Map<
    string,
    { name: string; color: string; total: number; count: number }
  >();

  for (const tx of cycleTransactions) {
    if (tx.type !== "expense") continue;
    const key = tx.category_id ?? "__general__";
    const name = tx.categoryName ?? tx.title ?? "Genel";
    const color = tx.categoryColor ?? "#64748b";
    const prev = spentByCategory.get(key);
    if (prev) {
      prev.total += tx.amount;
      prev.count += 1;
    } else {
      spentByCategory.set(key, { name, color, total: tx.amount, count: 1 });
    }
  }

  const categoryBreakdown = Array.from(spentByCategory.values())
    .sort((a, b) => b.total - a.total)
    .map((item) => ({
      ...item,
      pct: cycleExpense > 0 ? (item.total / cycleExpense) * 100 : 0,
    }));

  // Bütçe ilerlemesi
  const categoryLookup = new Map(categories.map((c) => [c.id, c]));
  const budgets: BudgetProgressItem[] = (budgetsRes.data ?? [])
    .map((b) => {
      const cat = categoryLookup.get(b.category_id);
      const spent = spentByCategory.get(b.category_id)?.total ?? 0;
      const limit = Number(b.monthly_limit);
      return {
        id: b.id,
        categoryId: b.category_id,
        categoryName: cat?.name ?? "Kategori",
        categoryColor: cat?.color ?? "#2563eb",
        monthlyLimit: limit,
        spent: Math.round(spent * 100) / 100,
        remaining: Math.round((limit - spent) * 100) / 100,
        pct: limit > 0 ? Math.min((spent / limit) * 100, 100) : 0,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  return {
    schemaReady: true,
    currency,
    cycleStartDay,
    cycle,
    accounts,
    categories,
    transactions: allTransactions,
    groupedTransactions: groupTransactionsByDate(allTransactions),
    totalAssets: Math.round(totalAssets * 100) / 100,
    totalDebts: Math.round(totalDebts * 100) / 100,
    netWorth: Math.round((totalAssets - totalDebts) * 100) / 100,
    cycleIncome: Math.round(cycleIncome * 100) / 100,
    cycleExpense: Math.round(cycleExpense * 100) / 100,
    budgets,
    categoryBreakdown,
  };
}

export async function getAccountDetailData(
  userId: string,
  accountId: string,
  currency: CurrencyCode
): Promise<AccountDetailData> {
  const supabase = await createServerSupabaseClient();

  const [accountsRes, categoriesRes, txRes] = await Promise.all([
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("is_favorite", { ascending: false })
      .order("name", { ascending: true })
      .returns<AccountRow[]>(),
    supabase
      .from("expense_categories")
      .select("*")
      .eq("user_id", userId)
      .order("name", { ascending: true })
      .returns<ExpenseCategoryRow[]>(),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<TransactionRow[]>(),
  ]);

  if (isMissingTableError(accountsRes.error)) {
    return {
      schemaReady: false,
      account: null,
      otherAccounts: [],
      categories: [],
      transactions: [],
      groupedTransactions: [],
      cycles: null,
      currentCycleSpent: 0,
      currency,
    };
  }

  const allAccounts = (accountsRes.data ?? []).map(normalizeAccount);
  const account = allAccounts.find((a) => a.id === accountId) ?? null;
  const otherAccounts = allAccounts.filter((a) => a.id !== accountId);
  const categories = categoriesRes.data ?? [];

  if (!account) {
    return {
      schemaReady: true,
      account: null,
      otherAccounts,
      categories,
      transactions: [],
      groupedTransactions: [],
      cycles: null,
      currentCycleSpent: 0,
      currency,
    };
  }

  const transactions = enrichTransactions(
    txRes.data ?? [],
    allAccounts,
    categories
  );

  const cycles =
    account.account_type === "credit_card"
      ? getCreditCardCycles(account.statement_day, account.due_day)
      : null;

  const currentCycleSpent = cycles
    ? transactions
        .filter(
          (t) =>
            t.type === "expense" &&
            t.account_id === account.id &&
            t.transaction_date >= cycles.currentCycle.startDate &&
            t.transaction_date <= cycles.currentCycle.endDate
        )
        .reduce((s, t) => s + t.amount, 0)
    : 0;

  return {
    schemaReady: true,
    account,
    otherAccounts,
    categories,
    transactions,
    groupedTransactions: groupTransactionsByDate(transactions),
    cycles,
    currentCycleSpent: Math.round(currentCycleSpent * 100) / 100,
    currency,
  };
}

export async function getDashboardAccountsSnapshot(
  userId: string,
  currency: CurrencyCode,
  cycleStartDay = 15
): Promise<DashboardAccountsSnapshot> {
  const data = await getUnifiedFinanceData(userId, currency, cycleStartDay, 0);
  return {
    schemaReady: data.schemaReady,
    accounts: data.accounts,
    totalAssets: data.totalAssets,
    totalDebts: data.totalDebts,
    cycleIncome: data.cycleIncome,
    cycleExpense: data.cycleExpense,
    cycleLabel: data.cycle.label,
  };
}
