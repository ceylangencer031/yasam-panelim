import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Lütfen geçerli bir e-posta adresi girin."),
  password: z
    .string()
    .min(6, "Şifre en az 6 karakter olmalıdır."),
});

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Ad Soyad en az 2 karakter olmalıdır.")
      .max(80, "Ad Soyad en fazla 80 karakter olabilir."),
    email: z
      .string()
      .trim()
      .email("Lütfen geçerli bir e-posta adresi girin."),
    password: z
      .string()
      .min(8, "Güvenliğiniz için şifre en az 8 karakter olmalıdır.")
      .max(128, "Şifre en fazla 128 karakter olabilir."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Girilen şifreler birbiriyle eşleşmiyor.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Lütfen kayıtlı e-posta adresinizi girin."),
});

export const updatePasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Yeni şifre en az 8 karakter olmalıdır.")
      .max(128, "Şifre en fazla 128 karakter olabilir."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Yeni şifreler birbiriyle eşleşmiyor.",
    path: ["confirmPassword"],
  });

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Ad Soyad en az 2 karakter olmalıdır.")
    .max(80, "Ad Soyad en fazla 80 karakter olabilir."),
  defaultCurrency: z.enum(["TRY", "USD", "EUR", "GBP"]),
  theme: z.enum(["light", "dark", "system"]),
  creditCardDue: z.boolean(),
  installmentDue: z.boolean(),
  debtDue: z.boolean(),
  favoriteTeamMatch: z.boolean(),
  weatherAlert: z.boolean(),
  reminderDaysBefore: z.coerce.number().int().min(1).max(14),
});

export const locationCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  district: z.string().trim().max(120).nullable().optional(),
  city: z.string().trim().min(1).max(120),
  country: z.string().trim().min(1).max(120),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().trim().min(1).max(80).default("Europe/Istanbul"),
  isDefault: z.boolean().default(true),
});
