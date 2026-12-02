"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { logEvent } from "@/core/logging/logger";
import type { ActionState } from "@/modules/auth/actions";
import { addMonthsIsoDate } from "./format";
import {
  creditCardFormSchema,
  creditCardPaymentSchema,
  creditCardUpdateDebtSchema,
  debtFormSchema,
  debtPaymentSchema,
  installmentPlanFormSchema,
} from "./validation";

async function getUserAndCurrency() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("default_currency")
    .eq("id", user.id)
    .single<{ default_currency: string }>();

  return {
    supabase,
    userId: user.id,
    currency: profile?.default_currency ?? "TRY",
  };
}

function revalidateFinance() {
  revalidatePath("/finans");
  revalidatePath("/panel");
}

// ============================================================================
// KREDİ KARTLARI
// ============================================================================
export async function createCreditCardAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = creditCardFormSchema.safeParse({
    bankName: formData.get("bankName"),
    cardName: formData.get("cardName"),
    creditLimit: formData.get("creditLimit"),
    totalDebt: formData.get("totalDebt"),
    paidAmount: formData.get("paidAmount"),
    minimumPayment: formData.get("minimumPayment"),
    statementDay: formData.get("statementDay"),
    dueDay: formData.get("dueDay"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Kart bilgilerini kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase.from("credit_cards").insert({
    user_id: ctx.userId,
    bank_name: parsed.data.bankName,
    card_name: parsed.data.cardName,
    credit_limit: parsed.data.creditLimit,
    total_debt: parsed.data.totalDebt,
    paid_amount: parsed.data.paidAmount,
    minimum_payment: parsed.data.minimumPayment,
    statement_day: parsed.data.statementDay,
    due_day: parsed.data.dueDay,
    currency: ctx.currency,
  });

  if (error) {
    logEvent({
      level: "error",
      module: "finance",
      message: "Kredi kartı eklenemedi",
      metadata: { code: error.code },
    });
    return { status: "error", message: "Kredi kartı kaydedilemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Kredi kartı başarıyla eklendi." };
}

export async function recordCreditCardPaymentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = creditCardPaymentSchema.safeParse({
    creditCardId: formData.get("creditCardId"),
    amount: formData.get("amount"),
    paymentDate: formData.get("paymentDate"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Ödeme tutarını kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: card } = await ctx.supabase
    .from("credit_cards")
    .select("paid_amount, total_debt")
    .eq("id", parsed.data.creditCardId)
    .eq("user_id", ctx.userId)
    .single<{ paid_amount: number; total_debt: number }>();

  if (!card) {
    return { status: "error", message: "Kredi kartı bulunamadı." };
  }

  const { error: insertErr } = await ctx.supabase
    .from("credit_card_payments")
    .insert({
      user_id: ctx.userId,
      credit_card_id: parsed.data.creditCardId,
      amount: parsed.data.amount,
      payment_date: parsed.data.paymentDate,
      note: parsed.data.note,
    });

  if (insertErr) {
    return { status: "error", message: "Kart ödemesi kaydedilemedi." };
  }

  const nextPaid =
    Math.round((Number(card.paid_amount) + parsed.data.amount) * 100) / 100;

  await ctx.supabase
    .from("credit_cards")
    .update({ paid_amount: nextPaid })
    .eq("id", parsed.data.creditCardId)
    .eq("user_id", ctx.userId);

  revalidateFinance();
  return {
    status: "success",
    message: "Kart ödemesi işlendi; kalan borç ve kullanılabilir limit güncellendi.",
  };
}

export async function updateCreditCardDebtAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = creditCardUpdateDebtSchema.safeParse({
    creditCardId: formData.get("creditCardId"),
    totalDebt: formData.get("totalDebt"),
    minimumPayment: formData.get("minimumPayment"),
    paidAmount: formData.get("paidAmount"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Ekstre bilgilerini kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("credit_cards")
    .update({
      total_debt: parsed.data.totalDebt,
      minimum_payment: parsed.data.minimumPayment,
      paid_amount: parsed.data.paidAmount,
    })
    .eq("id", parsed.data.creditCardId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Kart borcu güncellenemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Kart ekstre bilgileri güncellendi." };
}

export async function deleteCreditCardAction(
  cardId: string
): Promise<ActionState> {
  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("credit_cards")
    .delete()
    .eq("id", cardId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Kredi kartı silinemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Kredi kartı silindi." };
}

// ============================================================================
// TAKSİT TAKİP SİSTEMİ (OTOMATİK ÖDEME PLANI)
// ============================================================================
export async function createInstallmentPlanAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = installmentPlanFormSchema.safeParse({
    description: formData.get("description"),
    creditCardId: formData.get("creditCardId") ?? "",
    totalAmount: formData.get("totalAmount"),
    installmentCount: formData.get("installmentCount"),
    startDate: formData.get("startDate"),
    firstDueDate: formData.get("firstDueDate"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Taksit bilgilerini kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const {
    description,
    creditCardId,
    totalAmount,
    installmentCount,
    startDate,
    firstDueDate,
  } = parsed.data;

  // Kuruş hassasiyetli aylık taksit dağıtımı (toplam her zaman tam tutar)
  const baseMonthly =
    Math.floor((totalAmount / installmentCount) * 100) / 100;
  const lastMonthly =
    Math.round((totalAmount - baseMonthly * (installmentCount - 1)) * 100) /
    100;
  const endDate = addMonthsIsoDate(firstDueDate, installmentCount - 1);

  const { data: plan, error: planError } = await ctx.supabase
    .from("installment_plans")
    .insert({
      user_id: ctx.userId,
      credit_card_id: creditCardId,
      description,
      total_amount: totalAmount,
      installment_count: installmentCount,
      monthly_amount: baseMonthly,
      start_date: startDate,
      first_due_date: firstDueDate,
      end_date: endDate,
      currency: ctx.currency,
      status: "active",
    })
    .select("id")
    .single<{ id: string }>();

  if (planError || !plan) {
    logEvent({
      level: "error",
      module: "finance",
      message: "Taksit planı oluşturulamadı",
      metadata: { code: planError?.code },
    });
    return { status: "error", message: "Taksit planı kaydedilemedi." };
  }

  const paymentRows = Array.from({ length: installmentCount }, (_, idx) => ({
    user_id: ctx.userId,
    plan_id: plan.id,
    installment_number: idx + 1,
    due_date: addMonthsIsoDate(firstDueDate, idx),
    amount: idx === installmentCount - 1 ? lastMonthly : baseMonthly,
    is_paid: false,
  }));

  const { error: rowsError } = await ctx.supabase
    .from("installment_payments")
    .insert(paymentRows);

  if (rowsError) {
    // Tutarlılık için planı geri al
    await ctx.supabase
      .from("installment_plans")
      .delete()
      .eq("id", plan.id)
      .eq("user_id", ctx.userId);
    return {
      status: "error",
      message: "Otomatik taksit ödeme satırları oluşturulamadı.",
    };
  }

  revalidateFinance();
  return {
    status: "success",
    message: `${installmentCount} taksitlik otomatik ödeme planı oluşturuldu.`,
  };
}

export async function toggleInstallmentPaymentAction(
  paymentId: string,
  planId: string,
  markAsPaid: boolean
): Promise<ActionState> {
  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("installment_payments")
    .update({
      is_paid: markAsPaid,
      paid_at: markAsPaid ? new Date().toISOString() : null,
    })
    .eq("id", paymentId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Taksit durumu güncellenemedi." };
  }

  // Planın kalan ödenmemiş taksiti var mı kontrol et ve durumunu otomatik güncelle
  const { count: unpaidCount } = await ctx.supabase
    .from("installment_payments")
    .select("id", { count: "exact", head: true })
    .eq("plan_id", planId)
    .eq("user_id", ctx.userId)
    .eq("is_paid", false);

  await ctx.supabase
    .from("installment_plans")
    .update({ status: (unpaidCount ?? 0) === 0 ? "completed" : "active" })
    .eq("id", planId)
    .eq("user_id", ctx.userId);

  revalidateFinance();
  return {
    status: "success",
    message: markAsPaid
      ? "Taksit ödendi olarak işaretlendi; kalan borç güncellendi."
      : "Taksit ödenmedi durumuna alındı.",
  };
}

export async function deleteInstallmentPlanAction(
  planId: string
): Promise<ActionState> {
  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("installment_plans")
    .delete()
    .eq("id", planId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Taksit planı silinemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Taksit planı silindi." };
}

// ============================================================================
// BORÇ TAKİP SİSTEMİ (BANKA KREDİLERİ & KİŞİSEL BORÇLAR)
// ============================================================================
export async function createDebtAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rawRemaining = String(formData.get("remainingAmount") ?? "").trim();
  const totalRaw = formData.get("totalAmount");

  const parsed = debtFormSchema.safeParse({
    debtType: formData.get("debtType"),
    name: formData.get("name"),
    totalAmount: totalRaw,
    remainingAmount: rawRemaining === "" ? totalRaw : rawRemaining,
    monthlyPayment: formData.get("monthlyPayment"),
    paymentDay: formData.get("paymentDay") ?? "",
    nextDueDate: formData.get("nextDueDate") ?? "",
    endDate: formData.get("endDate") ?? "",
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Borç bilgilerini kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const status = parsed.data.remainingAmount <= 0 ? "completed" : "active";

  const { error } = await ctx.supabase.from("debts").insert({
    user_id: ctx.userId,
    debt_type: parsed.data.debtType,
    name: parsed.data.name,
    total_amount: parsed.data.totalAmount,
    remaining_amount: parsed.data.remainingAmount,
    monthly_payment: parsed.data.monthlyPayment,
    payment_day: parsed.data.paymentDay,
    next_due_date: parsed.data.nextDueDate,
    end_date: parsed.data.endDate,
    currency: ctx.currency,
    status,
    notes: parsed.data.notes,
  });

  if (error) {
    logEvent({
      level: "error",
      module: "finance",
      message: "Borç kaydı oluşturulamadı",
      metadata: { code: error.code },
    });
    return { status: "error", message: "Borç kaydedilemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Borç kaydı oluşturuldu." };
}

export async function recordDebtPaymentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = debtPaymentSchema.safeParse({
    debtId: formData.get("debtId"),
    amount: formData.get("amount"),
    paymentDate: formData.get("paymentDate"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Ödeme tutarını kontrol edin.",
    };
  }

  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: debt } = await ctx.supabase
    .from("debts")
    .select("remaining_amount, next_due_date")
    .eq("id", parsed.data.debtId)
    .eq("user_id", ctx.userId)
    .single<{ remaining_amount: number; next_due_date: string | null }>();

  if (!debt) {
    return { status: "error", message: "Borç kaydı bulunamadı." };
  }

  const { error: payErr } = await ctx.supabase.from("debt_payments").insert({
    user_id: ctx.userId,
    debt_id: parsed.data.debtId,
    amount: parsed.data.amount,
    payment_date: parsed.data.paymentDate,
    note: parsed.data.note,
  });

  if (payErr) {
    return { status: "error", message: "Borç ödemesi kaydedilemedi." };
  }

  const nextRemaining = Math.max(
    Math.round((Number(debt.remaining_amount) - parsed.data.amount) * 100) /
      100,
    0
  );
  const nextStatus = nextRemaining <= 0 ? "completed" : "active";
  const nextDue =
    nextStatus === "active" && debt.next_due_date
      ? addMonthsIsoDate(debt.next_due_date, 1)
      : debt.next_due_date;

  await ctx.supabase
    .from("debts")
    .update({
      remaining_amount: nextRemaining,
      status: nextStatus,
      next_due_date: nextDue,
    })
    .eq("id", parsed.data.debtId)
    .eq("user_id", ctx.userId);

  revalidateFinance();
  return {
    status: "success",
    message:
      nextStatus === "completed"
        ? "Tebrikler! Borç tamamen kapandı."
        : "Ödeme işlendi; kalan borç otomatik güncellendi.",
  };
}

export async function deleteDebtAction(debtId: string): Promise<ActionState> {
  const ctx = await getUserAndCurrency();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("debts")
    .delete()
    .eq("id", debtId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Borç kaydı silinemedi." };
  }

  revalidateFinance();
  return { status: "success", message: "Borç kaydı silindi." };
}
