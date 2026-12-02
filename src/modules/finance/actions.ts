"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { logEvent } from "@/core/logging/logger";
import type { ActionState } from "@/modules/auth/actions";
import {
  categoryFormSchema,
  expenseFormSchema,
  incomeFormSchema,
} from "./validation";

async function getAuthenticatedUserWithCurrency() {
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

export async function createIncomeAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = incomeFormSchema.safeParse({
    sourceType: formData.get("sourceType"),
    amount: formData.get("amount"),
    incomeDate: formData.get("incomeDate"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Gelir bilgilerini kontrol edin.",
    };
  }

  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı. Lütfen giriş yapın." };
  }

  const { error } = await ctx.supabase.from("incomes").insert({
    user_id: ctx.userId,
    source_type: parsed.data.sourceType,
    amount: parsed.data.amount,
    currency: ctx.currency,
    income_date: parsed.data.incomeDate,
    description: parsed.data.description,
  });

  if (error) {
    logEvent({
      level: "error",
      module: "finance",
      message: "Gelir kaydı oluşturulamadı",
      metadata: { code: error.code },
    });
    return { status: "error", message: "Gelir kaydedilirken bir hata oluştu." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return { status: "success", message: "Gelir kaydı başarıyla eklendi." };
}

export async function deleteIncomeAction(incomeId: string): Promise<ActionState> {
  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await ctx.supabase
    .from("incomes")
    .delete()
    .eq("id", incomeId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Gelir kaydı silinemedi." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return { status: "success", message: "Gelir kaydı silindi." };
}

export async function createExpenseAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rawCategory = String(formData.get("categoryId") ?? "").trim();

  const parsed = expenseFormSchema.safeParse({
    categoryId: rawCategory || null,
    amount: formData.get("amount"),
    expenseDate: formData.get("expenseDate"),
    description: formData.get("description") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Gider bilgilerini kontrol edin.",
    };
  }

  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı. Lütfen giriş yapın." };
  }

  const { error } = await ctx.supabase.from("expenses").insert({
    user_id: ctx.userId,
    category_id: parsed.data.categoryId ?? null,
    amount: parsed.data.amount,
    currency: ctx.currency,
    expense_date: parsed.data.expenseDate,
    description: parsed.data.description,
  });

  if (error) {
    logEvent({
      level: "error",
      module: "finance",
      message: "Gider kaydı oluşturulamadı",
      metadata: { code: error.code },
    });
    return { status: "error", message: "Gider kaydedilirken bir hata oluştu." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return { status: "success", message: "Harcama kaydı başarıyla eklendi." };
}

export async function deleteExpenseAction(expenseId: string): Promise<ActionState> {
  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await ctx.supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Gider kaydı silinemedi." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return { status: "success", message: "Harcama kaydı silindi." };
}

export async function createCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = categoryFormSchema.safeParse({
    name: formData.get("name"),
    color: formData.get("color") || "#0d9488",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Kategori bilgilerini kontrol edin.",
    };
  }

  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await ctx.supabase.from("expense_categories").insert({
    user_id: ctx.userId,
    name: parsed.data.name,
    color: parsed.data.color,
    icon: "tag",
    is_default: false,
  });

  if (error) {
    if (error.code === "23505") {
      return {
        status: "error",
        message: `"${parsed.data.name}" adında bir gider kategoriniz zaten var.`,
      };
    }
    return { status: "error", message: "Kategori eklenemedi." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return {
    status: "success",
    message: `"${parsed.data.name}" kategorisi eklendi.`,
  };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<ActionState> {
  const ctx = await getAuthenticatedUserWithCurrency();
  if (!ctx) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await ctx.supabase
    .from("expense_categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", ctx.userId);

  if (error) {
    return { status: "error", message: "Kategori silinemedi." };
  }

  revalidatePath("/finans");
  revalidatePath("/panel");
  return {
    status: "success",
    message: "Kategori silindi (eski harcamalarınız korundu).",
  };
}
