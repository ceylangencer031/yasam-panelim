"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  createServerSupabaseClient,
  createServiceSupabaseClient,
} from "@/core/supabase/server";
import { logEvent } from "@/core/logging/logger";
import type { ThemePreference } from "@/core/types/database";
import {
  deriveSupabasePassword,
  getFamilyUser,
  verifyUserPin,
} from "./pin-users";
import {
  forgotPasswordSchema,
  locationCreateSchema,
  profileUpdateSchema,
  signInSchema,
  signUpSchema,
  updatePasswordSchema,
} from "./validation";

export interface ActionState {
  status: "idle" | "success" | "error";
  message: string;
}

function translateAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Şifre hatalı. Lütfen tekrar deneyin.";
  }
  if (lower.includes("password should be at least")) {
    return "Şifre en az 8 karakter uzunluğunda olmalıdır.";
  }
  return `Giriş yapılamadı: ${rawMessage}`;
}

async function getOriginUrl(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) return origin;
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  if (host) return `${proto}://${host}`;
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function pinSignInAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const userKey = String(formData.get("userKey") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();
  const nextPath = String(formData.get("next") ?? "/panel");
  const safeNext = nextPath.startsWith("/") ? nextPath : "/panel";

  const familyUser = getFamilyUser(userKey);
  if (!familyUser) {
    return { status: "error", message: "Lütfen kullanıcı seçin." };
  }

  if (!/^\d{4}$/.test(pin)) {
    return { status: "error", message: "Lütfen 4 haneli şifrenizi girin." };
  }

  if (!verifyUserPin(familyUser.key, pin)) {
    logEvent({
      level: "warn",
      module: "auth",
      message: "Hatalı PIN giriş denemesi",
      metadata: { userKey: familyUser.key },
    });
    return { status: "error", message: "Şifre hatalı. Lütfen tekrar deneyin." };
  }

  const supabase = await createServerSupabaseClient();
  const derivedPassword = deriveSupabasePassword(familyUser.key);

  const firstTry = await supabase.auth.signInWithPassword({
    email: familyUser.email,
    password: derivedPassword,
  });

  if (!firstTry.error && firstTry.data.session) {
    revalidatePath("/", "layout");
    redirect(safeNext);
  }

  // Hesap yoksa yalnızca Admin API ile (e-posta göndermeden, limitsiz) oluşturup giriş yap
  const serviceClient = createServiceSupabaseClient();
  if (serviceClient) {
    await serviceClient.auth.admin.createUser({
      email: familyUser.email,
      password: derivedPassword,
      email_confirm: true,
      user_metadata: { full_name: familyUser.displayName },
    });

    const retry = await supabase.auth.signInWithPassword({
      email: familyUser.email,
      password: derivedPassword,
    });

    if (!retry.error && retry.data.session) {
      revalidatePath("/", "layout");
      redirect(safeNext);
    }
    return {
      status: "error",
      message: translateAuthError(retry.error?.message ?? "Giriş yapılamadı."),
    };
  }

  return {
    status: "error",
    message: translateAuthError(
      firstTry.error?.message ?? "Giriş yapılamadı. Lütfen tekrar deneyin."
    ),
  };
}

export async function signInAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Form bilgilerini kontrol edin.",
    };
  }

  const nextPath = String(formData.get("next") ?? "/panel");
  const safeNext = nextPath.startsWith("/") ? nextPath : "/panel";

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: translateAuthError(error.message) };
  }

  revalidatePath("/", "layout");
  redirect(safeNext);
}

export async function signUpAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Form bilgilerini kontrol edin.",
    };
  }

  const origin = await getOriginUrl();
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/panel`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return { status: "error", message: translateAuthError(error.message) };
  }

  if (!data.session) {
    return {
      status: "success",
      message: "Hesabınız oluşturuldu.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/panel");
}

export async function signOutAction() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/giris");
}

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Geçerli bir e-posta girin.",
    };
  }

  const origin = await getOriginUrl();
  const supabase = await createServerSupabaseClient();

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/auth/callback?next=/sifre-yenile`,
    }
  );

  if (error) {
    return { status: "error", message: translateAuthError(error.message) };
  }

  return {
    status: "success",
    message: "Sıfırlama bağlantısı gönderildi.",
  };
}

export async function updatePasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = updatePasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Şifre bilgilerini kontrol edin.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: translateAuthError(error.message) };
  }

  return {
    status: "success",
    message: "Şifreniz başarıyla güncellendi.",
  };
}

export async function updateProfileAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = profileUpdateSchema.safeParse({
    fullName: formData.get("fullName"),
    defaultCurrency: formData.get("defaultCurrency"),
    theme: formData.get("theme"),
    creditCardDue: formData.get("creditCardDue") === "on",
    installmentDue: formData.get("installmentDue") === "on",
    debtDue: formData.get("debtDue") === "on",
    favoriteTeamMatch: formData.get("favoriteTeamMatch") === "on",
    weatherAlert: formData.get("weatherAlert") === "on",
    reminderDaysBefore: formData.get("reminderDaysBefore"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Profil bilgileri geçersiz.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Oturumunuz sona ermiş. Lütfen tekrar giriş yapın." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      default_currency: parsed.data.defaultCurrency,
      theme: parsed.data.theme,
      notification_settings: {
        credit_card_due: parsed.data.creditCardDue,
        installment_due: parsed.data.installmentDue,
        debt_due: parsed.data.debtDue,
        favorite_team_match: parsed.data.favoriteTeamMatch,
        weather_alert: parsed.data.weatherAlert,
        reminder_days_before: parsed.data.reminderDaysBefore,
      },
    })
    .eq("id", user.id);

  if (error) {
    logEvent({
      level: "error",
      module: "auth",
      message: "Profil güncellenemedi",
      metadata: { code: error.code },
    });
    return { status: "error", message: "Profil kaydedilirken bir hata oluştu." };
  }

  revalidatePath("/profil");
  revalidatePath("/panel");
  return {
    status: "success",
    message: "Ayarlarınız kaydedildi.",
  };
}

export async function updateThemeQuickAction(theme: ThemePreference) {
  if (!["light", "dark", "system"].includes(theme)) return;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase.from("profiles").update({ theme }).eq("id", user.id);
  revalidatePath("/profil");
  revalidatePath("/panel");
}

export async function updateAvatarUrlAction(
  avatarUrl: string | null
): Promise<ActionState> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", user.id);

  if (error) {
    return { status: "error", message: "Profil fotoğrafı kaydedilemedi." };
  }

  revalidatePath("/profil");
  revalidatePath("/panel");
  return {
    status: "success",
    message: avatarUrl
      ? "Profil fotoğrafınız güncellendi."
      : "Profil fotoğrafınız kaldırıldı.",
  };
}

export async function saveLocationAction(payload: {
  name: string;
  district?: string | null;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone?: string;
  isDefault?: boolean;
}): Promise<ActionState> {
  const parsed = locationCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return { status: "error", message: "Konum bilgileri eksik veya geçersiz." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  if (parsed.data.isDefault) {
    await supabase
      .from("saved_locations")
      .update({ is_default: false })
      .eq("user_id", user.id);
  }

  const { error } = await supabase.from("saved_locations").insert({
    user_id: user.id,
    name: parsed.data.name,
    district: parsed.data.district ?? null,
    city: parsed.data.city,
    country: parsed.data.country,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    timezone: parsed.data.timezone,
    is_default: parsed.data.isDefault,
  });

  if (error) {
    return { status: "error", message: "Konum kaydedilemedi." };
  }

  revalidatePath("/profil");
  revalidatePath("/hava-durumu");
  revalidatePath("/panel");
  return { status: "success", message: `${parsed.data.name} eklendi.` };
}

export async function setDefaultLocationAction(
  locationId: string
): Promise<ActionState> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  await supabase
    .from("saved_locations")
    .update({ is_default: false })
    .eq("user_id", user.id);

  const { error } = await supabase
    .from("saved_locations")
    .update({ is_default: true })
    .eq("id", locationId)
    .eq("user_id", user.id);

  if (error) {
    return { status: "error", message: "Varsayılan konum güncellenemedi." };
  }

  revalidatePath("/profil");
  revalidatePath("/hava-durumu");
  revalidatePath("/panel");
  return { status: "success", message: "Varsayılan konum güncellendi." };
}

export async function deleteLocationAction(
  locationId: string
): Promise<ActionState> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Oturum bulunamadı." };
  }

  const { error } = await supabase
    .from("saved_locations")
    .delete()
    .eq("id", locationId)
    .eq("user_id", user.id);

  if (error) {
    return { status: "error", message: "Konum silinemedi." };
  }

  revalidatePath("/profil");
  revalidatePath("/hava-durumu");
  revalidatePath("/panel");
  return { status: "success", message: "Konum silindi." };
}
