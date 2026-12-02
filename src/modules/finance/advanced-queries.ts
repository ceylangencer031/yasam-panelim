import { createServerSupabaseClient } from "@/core/supabase/server";
import type {
  CreditCardRow,
  CurrencyCode,
  DebtRow,
  InstallmentPaymentRow,
  InstallmentPlanRow,
} from "@/core/types/database";
import {
  getCurrentYearMonth,
  getNextOccurrenceOfDay,
  parseYearMonth,
  shiftYearMonth,
} from "./format";

export interface EnrichedCreditCard extends CreditCardRow {
  remainingDebt: number;
  availableLimit: number;
  utilizationPct: number;
  nextDueDate: string;
  daysUntilDue: number;
}

export interface EnrichedInstallmentPlan extends InstallmentPlanRow {
  cardLabel: string | null;
  payments: InstallmentPaymentRow[];
  paidCount: number;
  remainingCount: number;
  paidAmount: number;
  remainingDebt: number;
  nextUnpaidDate: string | null;
}

export interface MonthlyTrendPoint {
  yearMonth: string;
  label: string;
  income: number;
  expense: number;
  savings: number;
}

export interface FutureCalendarItem {
  id: string;
  kind: "installment" | "debt";
  title: string;
  dueDate: string;
  amount: number;
  subtitle: string;
}

export interface FutureCalendarMonth {
  yearMonth: string;
  label: string;
  shortLabel: string;
  installmentsTotal: number;
  debtsTotal: number;
  totalDue: number;
  items: FutureCalendarItem[];
}

export interface PayoffMilestone {
  id: string;
  kind: "installment" | "debt";
  name: string;
  remainingDebt: number;
  endDate: string;
}

export interface AdvancedFinanceData {
  currency: CurrencyCode;
  creditCards: EnrichedCreditCard[];
  installmentPlans: EnrichedInstallmentPlan[];
  debts: DebtRow[];
  totalCreditCardDebt: number;
  totalInstallmentRemaining: number;
  totalLoansAndPersonalDebt: number;
  grandTotalDebt: number;
  nextMonthTotalDue: number;
  trend6Months: MonthlyTrendPoint[];
  futureCalendar12Months: FutureCalendarMonth[];
  payoffMilestones: PayoffMilestone[];
}

export interface DashboardDebtSummary {
  grandTotalDebt: number;
  totalCreditCardDebt: number;
  nextMonthTotalDue: number;
  upcomingCards: {
    id: string;
    label: string;
    remainingDebt: number;
    nextDueDate: string;
    daysUntilDue: number;
  }[];
  upcomingInstallments: {
    id: string;
    planDescription: string;
    installmentNumber: number;
    totalCount: number;
    dueDate: string;
    amount: number;
  }[];
}

export async function getAdvancedFinanceData(
  userId: string,
  currency: CurrencyCode
): Promise<AdvancedFinanceData> {
  const supabase = await createServerSupabaseClient();
  const currentYM = getCurrentYearMonth();

  // Son 6 ay aralığı (grafik için)
  const oldestYM = shiftYearMonth(currentYM, -5);
  const oldestRange = parseYearMonth(oldestYM);
  const currentRange = parseYearMonth(currentYM);

  const [
    cardsRes,
    plansRes,
    planPaymentsRes,
    debtsRes,
    trendIncomesRes,
    trendExpensesRes,
  ] = await Promise.all([
    supabase
      .from("credit_cards")
      .select("*")
      .eq("user_id", userId)
      .order("due_day", { ascending: true })
      .returns<CreditCardRow[]>(),
    supabase
      .from("installment_plans")
      .select("*")
      .eq("user_id", userId)
      .order("status", { ascending: true })
      .order("end_date", { ascending: true })
      .returns<InstallmentPlanRow[]>(),
    supabase
      .from("installment_payments")
      .select("*")
      .eq("user_id", userId)
      .order("installment_number", { ascending: true })
      .returns<InstallmentPaymentRow[]>(),
    supabase
      .from("debts")
      .select("*")
      .eq("user_id", userId)
      .order("status", { ascending: true })
      .order("end_date", { ascending: true })
      .returns<DebtRow[]>(),
    supabase
      .from("incomes")
      .select("amount, income_date")
      .eq("user_id", userId)
      .gte("income_date", oldestRange.monthStart)
      .lte("income_date", currentRange.monthEnd),
    supabase
      .from("expenses")
      .select("amount, expense_date")
      .eq("user_id", userId)
      .gte("expense_date", oldestRange.monthStart)
      .lte("expense_date", currentRange.monthEnd),
  ]);

  // 1. Kredi Kartları
  const creditCards: EnrichedCreditCard[] = (cardsRes.data ?? []).map((c) => {
    const creditLimit = Number(c.credit_limit);
    const totalDebt = Number(c.total_debt);
    const paidAmount = Number(c.paid_amount);
    const minimumPayment = Number(c.minimum_payment);
    const remainingDebt = Math.max(
      Math.round((totalDebt - paidAmount) * 100) / 100,
      0
    );
    const availableLimit = Math.max(
      Math.round((creditLimit - remainingDebt) * 100) / 100,
      0
    );
    const utilizationPct =
      creditLimit > 0 ? Math.min((remainingDebt / creditLimit) * 100, 100) : 0;
    const { isoDate: nextDueDate, daysUntil: daysUntilDue } =
      getNextOccurrenceOfDay(c.due_day);

    return {
      ...c,
      credit_limit: creditLimit,
      total_debt: totalDebt,
      paid_amount: paidAmount,
      minimum_payment: minimumPayment,
      remainingDebt,
      availableLimit,
      utilizationPct,
      nextDueDate,
      daysUntilDue,
    };
  });

  const cardLookup = new Map(
    creditCards.map((c) => [c.id, `${c.bank_name} — ${c.card_name}`])
  );

  // 2. Taksit Planları ve Ödeme Satırları
  const paymentsByPlan = new Map<string, InstallmentPaymentRow[]>();
  for (const row of planPaymentsRes.data ?? []) {
    const normalized: InstallmentPaymentRow = {
      ...row,
      amount: Number(row.amount),
    };
    const arr = paymentsByPlan.get(row.plan_id) ?? [];
    arr.push(normalized);
    paymentsByPlan.set(row.plan_id, arr);
  }

  const installmentPlans: EnrichedInstallmentPlan[] = (plansRes.data ?? []).map(
    (plan) => {
      const payments = paymentsByPlan.get(plan.id) ?? [];
      const paidPayments = payments.filter((p) => p.is_paid);
      const unpaidPayments = payments.filter((p) => !p.is_paid);
      const paidAmount =
        Math.round(paidPayments.reduce((s, p) => s + p.amount, 0) * 100) / 100;
      const remainingDebt =
        Math.round(unpaidPayments.reduce((s, p) => s + p.amount, 0) * 100) /
        100;

      return {
        ...plan,
        total_amount: Number(plan.total_amount),
        monthly_amount: Number(plan.monthly_amount),
        cardLabel: plan.credit_card_id
          ? (cardLookup.get(plan.credit_card_id) ?? null)
          : null,
        payments,
        paidCount: paidPayments.length,
        remainingCount: unpaidPayments.length,
        paidAmount,
        remainingDebt,
        nextUnpaidDate: unpaidPayments[0]?.due_date ?? null,
      };
    }
  );

  // 3. Borçlar (Banka Kredisi & Kişisel)
  const debts: DebtRow[] = (debtsRes.data ?? []).map((d) => ({
    ...d,
    total_amount: Number(d.total_amount),
    remaining_amount: Number(d.remaining_amount),
    monthly_payment: Number(d.monthly_payment),
  }));

  // 4. Toplam Borç Özetleri
  const totalCreditCardDebt =
    Math.round(creditCards.reduce((s, c) => s + c.remainingDebt, 0) * 100) /
    100;
  const totalInstallmentRemaining =
    Math.round(
      installmentPlans.reduce((s, p) => s + p.remainingDebt, 0) * 100
    ) / 100;
  const totalLoansAndPersonalDebt =
    Math.round(
      debts
        .filter((d) => d.status === "active")
        .reduce((s, d) => s + d.remaining_amount, 0) * 100
    ) / 100;
  const grandTotalDebt =
    Math.round(
      (totalCreditCardDebt +
        totalInstallmentRemaining +
        totalLoansAndPersonalDebt) *
        100
    ) / 100;

  // 5. Son 6 Ay Gelir-Gider Grafik Serisi
  const trendMap = new Map<string, MonthlyTrendPoint>();
  for (let i = -5; i <= 0; i++) {
    const ym = shiftYearMonth(currentYM, i);
    const meta = parseYearMonth(ym);
    trendMap.set(ym, {
      yearMonth: ym,
      label: meta.shortLabel,
      income: 0,
      expense: 0,
      savings: 0,
    });
  }

  for (const r of trendIncomesRes.data ?? []) {
    const ym = String(r.income_date).slice(0, 7);
    const bucket = trendMap.get(ym);
    if (bucket) {
      bucket.income =
        Math.round((bucket.income + Number(r.amount)) * 100) / 100;
    }
  }

  for (const r of trendExpensesRes.data ?? []) {
    const ym = String(r.expense_date).slice(0, 7);
    const bucket = trendMap.get(ym);
    if (bucket) {
      bucket.expense =
        Math.round((bucket.expense + Number(r.amount)) * 100) / 100;
    }
  }

  const trend6Months = Array.from(trendMap.values()).map((pt) => ({
    ...pt,
    savings: Math.round((pt.income - pt.expense) * 100) / 100,
  }));

  // 6. Gelecek 12 Aylık Finansal Ödeme Takvimi
  const futureMonthsMap = new Map<string, FutureCalendarMonth>();
  for (let offset = 0; offset < 12; offset++) {
    const ym = shiftYearMonth(currentYM, offset);
    const meta = parseYearMonth(ym);
    futureMonthsMap.set(ym, {
      yearMonth: ym,
      label: meta.label,
      shortLabel: meta.shortLabel,
      installmentsTotal: 0,
      debtsTotal: 0,
      totalDue: 0,
      items: [],
    });
  }

  for (const plan of installmentPlans) {
    for (const pay of plan.payments) {
      if (pay.is_paid) continue;
      const ym = pay.due_date.slice(0, 7);
      const bucket = futureMonthsMap.get(ym);
      if (bucket) {
        bucket.installmentsTotal =
          Math.round((bucket.installmentsTotal + pay.amount) * 100) / 100;
        bucket.items.push({
          id: pay.id,
          kind: "installment",
          title: plan.description,
          dueDate: pay.due_date,
          amount: pay.amount,
          subtitle: `${pay.installment_number}/${plan.installment_count}. taksit${plan.cardLabel ? ` · ${plan.cardLabel}` : ""}`,
        });
      }
    }
  }

  for (const debt of debts) {
    if (debt.status !== "active" || debt.remaining_amount <= 0) continue;
    if (debt.monthly_payment <= 0) continue;

    let simulatedRemaining = debt.remaining_amount;
    for (let offset = 0; offset < 12; offset++) {
      if (simulatedRemaining <= 0) break;
      const ym = shiftYearMonth(currentYM, offset);
      if (debt.end_date && ym > debt.end_date.slice(0, 7)) break;

      const bucket = futureMonthsMap.get(ym);
      if (!bucket) continue;

      const dueAmount =
        Math.round(Math.min(debt.monthly_payment, simulatedRemaining) * 100) /
        100;
      simulatedRemaining =
        Math.round((simulatedRemaining - dueAmount) * 100) / 100;

      const meta = parseYearMonth(ym);
      const day = Math.min(debt.payment_day ?? 15, Number(meta.monthEnd.slice(8, 10)));
      const dueDate = `${ym}-${String(day).padStart(2, "0")}`;

      bucket.debtsTotal =
        Math.round((bucket.debtsTotal + dueAmount) * 100) / 100;
      bucket.items.push({
        id: `${debt.id}-${ym}`,
        kind: "debt",
        title: debt.name,
        dueDate,
        amount: dueAmount,
        subtitle:
          debt.debt_type === "bank_loan" ? "Banka Kredisi" : "Kişisel Borç",
      });
    }
  }

  const futureCalendar12Months = Array.from(futureMonthsMap.values()).map(
    (m) => {
      m.items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return {
        ...m,
        totalDue:
          Math.round((m.installmentsTotal + m.debtsTotal) * 100) / 100,
      };
    }
  );

  // Önümüzdeki ay (offset = 1) ödenecek toplam taksit + borç yükü
  const nextMonthTotalDue = futureCalendar12Months[1]?.totalDue ?? 0;

  // 7. Borçların Bitiş Tarihleri Zaman Çizelgesi
  const payoffMilestones: PayoffMilestone[] = [];
  for (const plan of installmentPlans) {
    if (plan.remainingDebt > 0) {
      payoffMilestones.push({
        id: plan.id,
        kind: "installment",
        name: `${plan.description} (${plan.remainingCount} taksit kaldı)`,
        remainingDebt: plan.remainingDebt,
        endDate: plan.end_date,
      });
    }
  }
  for (const debt of debts) {
    if (debt.status === "active" && debt.remaining_amount > 0 && debt.end_date) {
      payoffMilestones.push({
        id: debt.id,
        kind: "debt",
        name: debt.name,
        remainingDebt: debt.remaining_amount,
        endDate: debt.end_date,
      });
    }
  }
  payoffMilestones.sort((a, b) => a.endDate.localeCompare(b.endDate));

  return {
    currency,
    creditCards,
    installmentPlans,
    debts,
    totalCreditCardDebt,
    totalInstallmentRemaining,
    totalLoansAndPersonalDebt,
    grandTotalDebt,
    nextMonthTotalDue,
    trend6Months,
    futureCalendar12Months,
    payoffMilestones,
  };
}

export async function getDashboardDebtSummary(
  userId: string,
  currency: CurrencyCode
): Promise<DashboardDebtSummary> {
  const adv = await getAdvancedFinanceData(userId, currency);

  const upcomingCards = adv.creditCards
    .filter((c) => c.remainingDebt > 0)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
    .slice(0, 4)
    .map((c) => ({
      id: c.id,
      label: `${c.bank_name} — ${c.card_name}`,
      remainingDebt: c.remainingDebt,
      nextDueDate: c.nextDueDate,
      daysUntilDue: c.daysUntilDue,
    }));

  const nowIso = new Date().toISOString().slice(0, 10);
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const upcomingInstallments: DashboardDebtSummary["upcomingInstallments"] = [];
  for (const plan of adv.installmentPlans) {
    for (const pay of plan.payments) {
      if (!pay.is_paid && pay.due_date >= nowIso && pay.due_date <= in30Days) {
        upcomingInstallments.push({
          id: pay.id,
          planDescription: plan.description,
          installmentNumber: pay.installment_number,
          totalCount: plan.installment_count,
          dueDate: pay.due_date,
          amount: pay.amount,
        });
      }
    }
  }
  upcomingInstallments.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    grandTotalDebt: adv.grandTotalDebt,
    totalCreditCardDebt: adv.totalCreditCardDebt,
    nextMonthTotalDue: adv.nextMonthTotalDue,
    upcomingCards,
    upcomingInstallments: upcomingInstallments.slice(0, 5),
  };
}
