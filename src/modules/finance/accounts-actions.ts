"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/core/supabase/server";
import type { ActionState } from "@/modules/auth/actions";
import type { AccountRow } from "./accounts-types";
import { getTodayIsoDate } from "./format";

function parseSignedTurkishDecimal(raw: unknown): number {
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string") return NaN;
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return 0;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  if (cleaned.includes(",")) {
    return Number(cleaned.replace(",", "."));
  }
  return Number(cleaned);
}

const signedMoneySchema = z.preprocess(
  parseSignedTurkishDecimal,
  z
    .number({ message: "Geçerli bir tutar girin." })
    .min(-999999999999)
    .max(999999999999)
    .transform((n) => Math.round(n * 100) / 100)
);

const positiveMoneySchema = z.preprocess(
  parseSignedTurkishDecimal,
  z
    .number({ message: "Geçerli bir tutar girin." })
    .positive("Tutar 0'dan büyük olmalıdır.")
    .max(999999999999)
    .transform((n) => Math.round(n * 100) / 100)
);

const nonNegativeMoneySchema = z.preprocess(
  parseSignedTurkishDecimal,
  z
    .number({ message: "Geçerli bir tutar girin." })
    .min(0, "Tutar negatif olamaz.")
    .max(999999999999)
    .transform((n) => Math.round(n * 100) / 100)
);

const createAccountSchema = z.object({
  name: z.string().trim().min(2, "Hesap adı en az 2 karakter olmalıdır.").max(60),
  accountType: z.enum(["credit_card", "bank", "cash", "personal"]),
  icon: z
    .enum(["wallet", "landmark", "credit-card", "piggy-bank", "user"])
    .default("wallet"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#06b6d4"),
  balance: signedMoneySchema,
  creditLimit: nonNegativeMoneySchema,
  statementDay: z.coerce.number().int().min(1).max(31).default(15),
  dueDay: z.coerce.number().int().min(1).max(31).default(25),
  cycleStatementTotal: nonNegativeMoneySchema,
  cyclePaidAmount: nonNegativeMoneySchema,
  isFavorite: z.boolean().default(false),
});

async function getCtx() {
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

function revalidateAllFinance(accountId?: string) {
  revalidatePath("/finans");
  revalidatePath("/panel");
  if (accountId) {
    revalidatePath(`/finans/hesap/${accountId}`);
  }
}

export async function createAccountAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const accountType = String(formData.get("accountType") ?? "bank");
  const rawBalance = formData.get("balance") ?? "0";
  const rawStmtTotal = formData.get("cycleStatementTotal") ?? "";

  const parsed = createAccountSchema.safeParse({
    name: formData.get("name"),
    accountType,
    icon: formData.get("icon") || "wallet",
    color: formData.get("color") || "#06b6d4",
    balance: rawBalance,
    creditLimit: formData.get("creditLimit") || "0",
    statementDay: formData.get("statementDay") || "15",
    dueDay: formData.get("dueDay") || "25",
    cycleStatementTotal:
      rawStmtTotal === "" && accountType === "credit_card"
        ? Math.max(parseSignedTurkishDecimal(rawBalance), 0)
        : rawStmtTotal || "0",
    cyclePaidAmount: formData.get("cyclePaidAmount") || "0",
    isFavorite: formData.get("isFavorite") === "on",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Hesap bilgilerini kontrol edin.",
    };
  }

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const finalBalance =
    parsed.data.accountType === "credit_card"
      ? Math.abs(parsed.data.balance)
      : parsed.data.balance;

  const { data: created, error } = await ctx.supabase
    .from("accounts")
    .insert({
      user_id: ctx.userId,
      name: parsed.data.name,
      account_type: parsed.data.accountType,
      icon: parsed.data.icon,
      color: parsed.data.color,
      balance: finalBalance,
      credit_limit: parsed.data.creditLimit,
      statement_day: parsed.data.statementDay,
      due_day: parsed.data.dueDay,
      cycle_statement_total: parsed.data.cycleStatementTotal,
      cycle_paid_amount: parsed.data.cyclePaidAmount,
      currency: ctx.currency,
      is_favorite: parsed.data.isFavorite,
    })
    .select("id")
    .single<{ id: string }>();

  if (error || !created) {
    return { status: "error", message: "Hesap eklenemedi." };
  }

  // Başlangıç miktarı hareketi kaydet (Referans görseldeki gibi)
  await ctx.supabase.from("transactions").insert({
    user_id: ctx.userId,
    account_id: created.id,
    type: "reconciliation",
    title: "Genel Gelir",
    note: "Başlangıç miktarı",
    amount: Math.abs(finalBalance),
    signed_delta: finalBalance,
    transaction_date: getTodayIsoDate(),
    currency: ctx.currency,
  });

  revalidateAllFinance(created.id);
  return { status: "success", message: `${parsed.data.name} hesabı oluşturuldu.` };
}

export async function updateAccountAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const accountId = String(formData.get("accountId") ?? "");
  if (!accountId) return { status: "error", message: "Hesap bulunamadı." };

  const parsed = createAccountSchema.safeParse({
    name: formData.get("name"),
    accountType: formData.get("accountType"),
    icon: formData.get("icon") || "wallet",
    color: formData.get("color") || "#06b6d4",
    balance: formData.get("balance") || "0",
    creditLimit: formData.get("creditLimit") || "0",
    statementDay: formData.get("statementDay") || "15",
    dueDay: formData.get("dueDay") || "25",
    cycleStatementTotal: formData.get("cycleStatementTotal") || "0",
    cyclePaidAmount: formData.get("cyclePaidAmount") || "0",
    isFavorite: formData.get("isFavorite") === "on",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Hesap bilgilerini kontrol edin.",
    };
  }

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      icon: parsed.data.icon,
      color: parsed.data.color,
      credit_limit: parsed.data.creditLimit,
      statement_day: parsed.data.statementDay,
      due_day: parsed.data.dueDay,
      cycle_statement_total: parsed.data.cycleStatementTotal,
      cycle_paid_amount: parsed.data.cyclePaidAmount,
      is_favorite: parsed.data.isFavorite,
    })
    .eq("id", accountId)
    .eq("user_id", ctx.userId);

  if (error) return { status: "error", message: "Hesap güncellenemedi." };

  revalidateAllFinance(accountId);
  return { status: "success", message: "Hesap bilgileri güncellendi." };
}

export async function deleteAccountAction(
  accountId: string
): Promise<ActionState> {
  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("accounts")
    .delete()
    .eq("id", accountId)
    .eq("user_id", ctx.userId);

  if (error) return { status: "error", message: "Hesap silinemedi." };

  revalidateAllFinance();
  return { status: "success", message: "Hesap silindi." };
}

export async function createTransactionAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const type = String(formData.get("type") ?? "expense");
  const accountId = String(formData.get("accountId") ?? "");
  const toAccountId = String(formData.get("toAccountId") ?? "").trim() || null;
  const categoryId = String(formData.get("categoryId") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const transactionDate =
    String(formData.get("transactionDate") ?? "").trim() || getTodayIsoDate();

  const amountParsed = positiveMoneySchema.safeParse(formData.get("amount"));
  if (!amountParsed.success) {
    return {
      status: "error",
      message: amountParsed.error.issues[0]?.message ?? "Geçerli tutar girin.",
    };
  }
  const amount = amountParsed.data;

  if (!accountId) {
    return { status: "error", message: "Lütfen bir hesap seçin." };
  }

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: acc } = await ctx.supabase
    .from("accounts")
    .select("*")
    .eq("id", accountId)
    .eq("user_id", ctx.userId)
    .single<AccountRow>();

  if (!acc) return { status: "error", message: "Seçilen hesap bulunamadı." };

  // Kategori adını başlık olarak kullan
  let resolvedTitle = title;
  if (!resolvedTitle && categoryId) {
    const { data: cat } = await ctx.supabase
      .from("expense_categories")
      .select("name")
      .eq("id", categoryId)
      .single<{ name: string }>();
    resolvedTitle = cat?.name ?? "Genel";
  }
  if (!resolvedTitle) {
    resolvedTitle =
      type === "income"
        ? "Genel Gelir"
        : type === "transfer" || type === "payment"
          ? "Hesap Transferi / Ödeme"
          : "Genel";
  }

  // TRANSFER / KART ÖDEMESİ
  if (type === "transfer" || type === "payment") {
    if (!toAccountId || toAccountId === accountId) {
      return {
        status: "error",
        message: "Transfer/Ödeme için farklı bir hedef hesap seçin.",
      };
    }

    const { data: targetAcc } = await ctx.supabase
      .from("accounts")
      .select("*")
      .eq("id", toAccountId)
      .eq("user_id", ctx.userId)
      .single<AccountRow>();

    if (!targetAcc) {
      return { status: "error", message: "Hedef hesap bulunamadı." };
    }

    const sourceDelta = acc.account_type === "credit_card" ? amount : -amount;
    const nextSourceBalance =
      Math.round((Number(acc.balance) + sourceDelta) * 100) / 100;

    const targetDelta =
      targetAcc.account_type === "credit_card" ? -amount : amount;
    const nextTargetBalance =
      targetAcc.account_type === "credit_card"
        ? Math.max(
            Math.round((Number(targetAcc.balance) + targetDelta) * 100) / 100,
            0
          )
        : Math.round((Number(targetAcc.balance) + targetDelta) * 100) / 100;

    const targetUpdate: Record<string, number> = { balance: nextTargetBalance };
    if (targetAcc.account_type === "credit_card") {
      targetUpdate.cycle_paid_amount =
        Math.round((Number(targetAcc.cycle_paid_amount) + amount) * 100) / 100;
    }

    await Promise.all([
      ctx.supabase
        .from("accounts")
        .update({ balance: nextSourceBalance })
        .eq("id", acc.id)
        .eq("user_id", ctx.userId),
      ctx.supabase
        .from("accounts")
        .update(targetUpdate)
        .eq("id", targetAcc.id)
        .eq("user_id", ctx.userId),
      ctx.supabase.from("transactions").insert({
        user_id: ctx.userId,
        account_id: acc.id,
        to_account_id: targetAcc.id,
        type: targetAcc.account_type === "credit_card" ? "payment" : "transfer",
        title:
          targetAcc.account_type === "credit_card"
            ? `${targetAcc.name} Ödemesi`
            : `${acc.name} → ${targetAcc.name}`,
        note,
        amount,
        signed_delta: sourceDelta,
        transaction_date: transactionDate,
        currency: ctx.currency,
      }),
    ]);

    revalidateAllFinance(acc.id);
    revalidateAllFinance(targetAcc.id);
    return { status: "success", message: "İşlem kaydedildi." };
  }

  // GİDER VEYA GELİR
  let delta = 0;
  if (type === "expense") {
    delta = acc.account_type === "credit_card" ? amount : -amount;
  } else {
    delta = acc.account_type === "credit_card" ? -amount : amount;
  }

  const nextBalance =
    acc.account_type === "credit_card"
      ? Math.max(Math.round((Number(acc.balance) + delta) * 100) / 100, 0)
      : Math.round((Number(acc.balance) + delta) * 100) / 100;

  const { error: txErr } = await ctx.supabase.from("transactions").insert({
    user_id: ctx.userId,
    account_id: acc.id,
    category_id: categoryId,
    type: type === "income" ? "income" : "expense",
    title: resolvedTitle,
    note,
    amount,
    signed_delta: delta,
    transaction_date: transactionDate,
    currency: ctx.currency,
  });

  if (txErr) return { status: "error", message: "İşlem kaydedilemedi." };

  const accUpdate: Record<string, number> = { balance: nextBalance };
  if (acc.account_type === "credit_card" && type === "income") {
    accUpdate.cycle_paid_amount =
      Math.round((Number(acc.cycle_paid_amount) + amount) * 100) / 100;
  }

  await ctx.supabase
    .from("accounts")
    .update(accUpdate)
    .eq("id", acc.id)
    .eq("user_id", ctx.userId);

  revalidateAllFinance(acc.id);
  return { status: "success", message: "İşlem kaydedildi." };
}

export async function recordCardDirectPaymentAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const cardId = String(formData.get("cardId") ?? "");
  const fromAccountId = String(formData.get("fromAccountId") ?? "").trim() || null;
  const note = String(formData.get("note") ?? "").trim() || "Kart ödemesi";
  const paymentDate =
    String(formData.get("paymentDate") ?? "").trim() || getTodayIsoDate();

  const parsedAmount = positiveMoneySchema.safeParse(formData.get("amount"));
  if (!parsedAmount.success) {
    return {
      status: "error",
      message: parsedAmount.error.issues[0]?.message ?? "Geçerli tutar girin.",
    };
  }
  const amount = parsedAmount.data;

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: card } = await ctx.supabase
    .from("accounts")
    .select("*")
    .eq("id", cardId)
    .eq("user_id", ctx.userId)
    .single<AccountRow>();

  if (!card) return { status: "error", message: "Kart hesabı bulunamadı." };

  const nextCardDebt = Math.max(
    Math.round((Number(card.balance) - amount) * 100) / 100,
    0
  );
  const nextPaid =
    Math.round((Number(card.cycle_paid_amount) + amount) * 100) / 100;

  await ctx.supabase
    .from("accounts")
    .update({
      balance: nextCardDebt,
      cycle_paid_amount: nextPaid,
    })
    .eq("id", card.id)
    .eq("user_id", ctx.userId);

  if (fromAccountId) {
    const { data: sourceAcc } = await ctx.supabase
      .from("accounts")
      .select("*")
      .eq("id", fromAccountId)
      .eq("user_id", ctx.userId)
      .single<AccountRow>();

    if (sourceAcc) {
      const nextSourceBal =
        Math.round((Number(sourceAcc.balance) - amount) * 100) / 100;
      await ctx.supabase
        .from("accounts")
        .update({ balance: nextSourceBal })
        .eq("id", sourceAcc.id)
        .eq("user_id", ctx.userId);
    }
  }

  await ctx.supabase.from("transactions").insert({
    user_id: ctx.userId,
    account_id: fromAccountId ?? card.id,
    to_account_id: fromAccountId ? card.id : null,
    type: "payment",
    title: `${card.name} Ödemesi`,
    note,
    amount,
    signed_delta: -amount,
    transaction_date: paymentDate,
    currency: ctx.currency,
  });

  revalidateAllFinance(card.id);
  if (fromAccountId) revalidateAllFinance(fromAccountId);
  return { status: "success", message: "Ödeme işlendi ve borç güncellendi." };
}

export async function reconcileAccountAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const accountId = String(formData.get("accountId") ?? "");
  const parsed = signedMoneySchema.safeParse(formData.get("targetBalance"));

  if (!accountId || !parsed.success) {
    return { status: "error", message: "Geçerli bir güncel bakiye girin." };
  }

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: acc } = await ctx.supabase
    .from("accounts")
    .select("*")
    .eq("id", accountId)
    .eq("user_id", ctx.userId)
    .single<AccountRow>();

  if (!acc) return { status: "error", message: "Hesap bulunamadı." };

  const target =
    acc.account_type === "credit_card" ? Math.abs(parsed.data) : parsed.data;
  const diff = Math.round((target - Number(acc.balance)) * 100) / 100;

  await Promise.all([
    ctx.supabase
      .from("accounts")
      .update({ balance: target })
      .eq("id", acc.id)
      .eq("user_id", ctx.userId),
    ctx.supabase.from("transactions").insert({
      user_id: ctx.userId,
      account_id: acc.id,
      type: "reconciliation",
      title: "Genel",
      note: "Hesap mutabakatı",
      amount: Math.abs(diff),
      signed_delta: diff,
      transaction_date: getTodayIsoDate(),
      currency: ctx.currency,
    }),
  ]);

  revalidateAllFinance(acc.id);
  return { status: "success", message: "Hesap mutabakatı kaydedildi." };
}

export async function deleteTransactionAction(
  txId: string
): Promise<ActionState> {
  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { data: tx } = await ctx.supabase
    .from("transactions")
    .select("*")
    .eq("id", txId)
    .eq("user_id", ctx.userId)
    .single<{
      id: string;
      account_id: string;
      to_account_id: string | null;
      type: string;
      amount: number;
      signed_delta: number;
    }>();

  if (!tx) return { status: "error", message: "İşlem bulunamadı." };

  // Hesap bakiyesini geri al
  const { data: acc } = await ctx.supabase
    .from("accounts")
    .select("id, balance, account_type")
    .eq("id", tx.account_id)
    .eq("user_id", ctx.userId)
    .single<{ id: string; balance: number; account_type: string }>();

  if (acc) {
    const reverted =
      Math.round((Number(acc.balance) - Number(tx.signed_delta)) * 100) / 100;
    await ctx.supabase
      .from("accounts")
      .update({
        balance: acc.account_type === "credit_card" ? Math.max(reverted, 0) : reverted,
      })
      .eq("id", acc.id)
      .eq("user_id", ctx.userId);
  }

  if (tx.to_account_id) {
    const { data: targetAcc } = await ctx.supabase
      .from("accounts")
      .select("id, balance, account_type, cycle_paid_amount")
      .eq("id", tx.to_account_id)
      .eq("user_id", ctx.userId)
      .single<{
        id: string;
        balance: number;
        account_type: string;
        cycle_paid_amount: number;
      }>();

    if (targetAcc) {
      const amt = Number(tx.amount);
      if (targetAcc.account_type === "credit_card") {
        await ctx.supabase
          .from("accounts")
          .update({
            balance: Math.round((Number(targetAcc.balance) + amt) * 100) / 100,
            cycle_paid_amount: Math.max(
              Math.round((Number(targetAcc.cycle_paid_amount) - amt) * 100) / 100,
              0
            ),
          })
          .eq("id", targetAcc.id)
          .eq("user_id", ctx.userId);
      } else {
        await ctx.supabase
          .from("accounts")
          .update({
            balance: Math.round((Number(targetAcc.balance) - amt) * 100) / 100,
          })
          .eq("id", targetAcc.id)
          .eq("user_id", ctx.userId);
      }
    }
  }

  await ctx.supabase
    .from("transactions")
    .delete()
    .eq("id", tx.id)
    .eq("user_id", ctx.userId);

  revalidateAllFinance(tx.account_id);
  if (tx.to_account_id) revalidateAllFinance(tx.to_account_id);
  return { status: "success", message: "İşlem silindi ve bakiye güncellendi." };
}

export async function upsertCategoryBudgetAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const categoryId = String(formData.get("categoryId") ?? "");
  const limitParsed = positiveMoneySchema.safeParse(formData.get("monthlyLimit"));

  if (!categoryId || !limitParsed.success) {
    return { status: "error", message: "Kategori ve bütçe tutarını kontrol edin." };
  }

  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase.from("category_budgets").upsert(
    {
      user_id: ctx.userId,
      category_id: categoryId,
      monthly_limit: limitParsed.data,
    },
    { onConflict: "user_id,category_id" }
  );

  if (error) return { status: "error", message: "Bütçe kaydedilemedi." };

  revalidateAllFinance();
  return { status: "success", message: "Kategori bütçesi kaydedildi." };
}

export async function deleteCategoryBudgetAction(
  budgetId: string
): Promise<ActionState> {
  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  await ctx.supabase
    .from("category_budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", ctx.userId);

  revalidateAllFinance();
  return { status: "success", message: "Bütçe kaldırıldı." };
}

export async function updateBillingCycleDayAction(
  day: number
): Promise<ActionState> {
  const safeDay = Math.min(Math.max(Math.round(day), 1), 28);
  const ctx = await getCtx();
  if (!ctx) return { status: "error", message: "Oturum bulunamadı." };

  const { error } = await ctx.supabase
    .from("profiles")
    .update({ billing_cycle_start_day: safeDay })
    .eq("id", ctx.userId);

  if (error) return { status: "error", message: "Döngü günü güncellenemedi." };

  revalidateAllFinance();
  return { status: "success", message: `Döngü başlangıcı ayın ${safeDay}. günü olarak kaydedildi.` };
}
