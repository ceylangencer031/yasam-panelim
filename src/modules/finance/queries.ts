import { createServerSupabaseClient } from "@/core/supabase/server";
import type {
  CurrencyCode,
  ExpenseCategoryRow,
  ExpenseRow,
  IncomeRow,
} from "@/core/types/database";
import { parseYearMonth } from "./format";

export interface ExpenseWithCategory extends ExpenseRow {
  categoryName: string;
  categoryColor: string;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  total: number;
  percentage: number;
  count: number;
}

export interface FinanceOverviewData {
  period: ReturnType<typeof parseYearMonth>;
  currency: CurrencyCode;
  monthlyIncomeTotal: number;
  yearlyIncomeTotal: number;
  monthlyExpenseTotal: number;
  yearlyExpenseTotal: number;
  monthlySavings: number;
  incomes: IncomeRow[];
  expenses: ExpenseWithCategory[];
  categories: ExpenseCategoryRow[];
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface DashboardFinanceSnapshot {
  monthlyIncome: number;
  monthlyExpense: number;
  monthlySavings: number;
  incomeCount: number;
  expenseCount: number;
}

const DEFAULT_CATEGORIES = [
  { name: "Market", icon: "shopping-cart", color: "#10b981", is_default: true },
  { name: "Akaryakıt", icon: "fuel", color: "#f59e0b", is_default: true },
  { name: "Faturalar", icon: "receipt", color: "#3b82f6", is_default: true },
  { name: "Alışveriş", icon: "shopping-bag", color: "#ec4899", is_default: true },
  { name: "Ulaşım", icon: "bus", color: "#06b6d4", is_default: true },
  { name: "Yemek", icon: "utensils", color: "#f97316", is_default: true },
  { name: "Kira", icon: "home", color: "#6366f1", is_default: true },
  { name: "Diğer", icon: "tag", color: "#64748b", is_default: true },
];

export async function getFinanceOverview(
  userId: string,
  currency: CurrencyCode,
  yearMonthParam?: string
): Promise<FinanceOverviewData> {
  const period = parseYearMonth(yearMonthParam);
  const supabase = await createServerSupabaseClient();

  let { data: categories } = await supabase
    .from("expense_categories")
    .select("*")
    .eq("user_id", userId)
    .order("is_default", { ascending: false })
    .order("name", { ascending: true })
    .returns<ExpenseCategoryRow[]>();

  if (!categories || categories.length === 0) {
    const seedRows = DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      user_id: userId,
    }));
    await supabase
      .from("expense_categories")
      .upsert(seedRows, { onConflict: "user_id,name" });

    const { data: reFetched } = await supabase
      .from("expense_categories")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("name", { ascending: true })
      .returns<ExpenseCategoryRow[]>();
    categories = reFetched ?? [];
  }

  const [monthIncomesRes, yearIncomesRes, monthExpensesRes, yearExpensesRes] =
    await Promise.all([
      supabase
        .from("incomes")
        .select("*")
        .eq("user_id", userId)
        .gte("income_date", period.monthStart)
        .lte("income_date", period.monthEnd)
        .order("income_date", { ascending: false })
        .order("created_at", { ascending: false })
        .returns<IncomeRow[]>(),
      supabase
        .from("incomes")
        .select("amount")
        .eq("user_id", userId)
        .gte("income_date", period.yearStart)
        .lte("income_date", period.yearEnd),
      supabase
        .from("expenses")
        .select("*")
        .eq("user_id", userId)
        .gte("expense_date", period.monthStart)
        .lte("expense_date", period.monthEnd)
        .order("expense_date", { ascending: false })
        .order("created_at", { ascending: false })
        .returns<ExpenseRow[]>(),
      supabase
        .from("expenses")
        .select("amount")
        .eq("user_id", userId)
        .gte("expense_date", period.yearStart)
        .lte("expense_date", period.yearEnd),
    ]);

  const incomes = (monthIncomesRes.data ?? []).map((row) => ({
    ...row,
    amount: Number(row.amount),
  }));

  const categoryMap = new Map(categories.map((cat) => [cat.id, cat]));

  const expenses: ExpenseWithCategory[] = (monthExpensesRes.data ?? []).map(
    (row) => {
      const cat = row.category_id ? categoryMap.get(row.category_id) : null;
      return {
        ...row,
        amount: Number(row.amount),
        categoryName: cat?.name ?? "Kategorisiz",
        categoryColor: cat?.color ?? "#64748b",
      };
    }
  );

  const monthlyIncomeTotal = incomes.reduce((sum, item) => sum + item.amount, 0);
  const yearlyIncomeTotal = (yearIncomesRes.data ?? []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );
  const monthlyExpenseTotal = expenses.reduce(
    (sum, item) => sum + item.amount,
    0
  );
  const yearlyExpenseTotal = (yearExpensesRes.data ?? []).reduce(
    (sum, item) => sum + Number(item.amount),
    0
  );
  const monthlySavings = monthlyIncomeTotal - monthlyExpenseTotal;

  // Kategori bazlı dağılım hesapla
  const breakdownMap = new Map<
    string,
    { categoryId: string | null; name: string; color: string; total: number; count: number }
  >();

  for (const exp of expenses) {
    const key = exp.category_id ?? "__uncategorized__";
    const existing = breakdownMap.get(key);
    if (existing) {
      existing.total += exp.amount;
      existing.count += 1;
    } else {
      breakdownMap.set(key, {
        categoryId: exp.category_id,
        name: exp.categoryName,
        color: exp.categoryColor,
        total: exp.amount,
        count: 1,
      });
    }
  }

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(
    breakdownMap.values()
  )
    .sort((a, b) => b.total - a.total)
    .map((item) => ({
      ...item,
      percentage:
        monthlyExpenseTotal > 0 ? (item.total / monthlyExpenseTotal) * 100 : 0,
    }));

  return {
    period,
    currency,
    monthlyIncomeTotal,
    yearlyIncomeTotal,
    monthlyExpenseTotal,
    yearlyExpenseTotal,
    monthlySavings,
    incomes,
    expenses,
    categories,
    categoryBreakdown,
  };
}

export async function getDashboardFinanceSnapshot(
  userId: string
): Promise<DashboardFinanceSnapshot> {
  const period = parseYearMonth();
  const supabase = await createServerSupabaseClient();

  const [incomesRes, expensesRes] = await Promise.all([
    supabase
      .from("incomes")
      .select("amount")
      .eq("user_id", userId)
      .gte("income_date", period.monthStart)
      .lte("income_date", period.monthEnd),
    supabase
      .from("expenses")
      .select("amount")
      .eq("user_id", userId)
      .gte("expense_date", period.monthStart)
      .lte("expense_date", period.monthEnd),
  ]);

  const incomeRows = incomesRes.data ?? [];
  const expenseRows = expensesRes.data ?? [];

  const monthlyIncome = incomeRows.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );
  const monthlyExpense = expenseRows.reduce(
    (sum, r) => sum + Number(r.amount),
    0
  );

  return {
    monthlyIncome,
    monthlyExpense,
    monthlySavings: monthlyIncome - monthlyExpense,
    incomeCount: incomeRows.length,
    expenseCount: expenseRows.length,
  };
}
