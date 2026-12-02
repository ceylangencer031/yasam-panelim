import { z } from "zod";

function parseTurkishDecimal(raw: unknown): number {
  if (typeof raw === "number") return raw;
  if (typeof raw !== "string") return NaN;
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return NaN;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  if (cleaned.includes(",")) {
    return Number(cleaned.replace(",", "."));
  }
  return Number(cleaned);
}

function parseOptionalTurkishDecimal(raw: unknown): number {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === "string" && raw.trim() === "") return 0;
  return parseTurkishDecimal(raw);
}

const positiveMoneySchema = z.preprocess(
  parseTurkishDecimal,
  z
    .number({ message: "Lütfen geçerli bir tutar girin." })
    .positive("Tutar 0'dan büyük olmalıdır.")
    .max(999999999999, "Girilen tutar çok büyük.")
    .transform((n) => Math.round(n * 100) / 100)
);

const nonNegativeMoneySchema = z.preprocess(
  parseOptionalTurkishDecimal,
  z
    .number({ message: "Lütfen geçerli bir tutar girin." })
    .min(0, "Tutar negatif olamaz.")
    .max(999999999999, "Girilen tutar çok büyük.")
    .transform((n) => Math.round(n * 100) / 100)
);

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Lütfen geçerli bir tarih seçin.");

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v),
    "Lütfen geçerli bir tarih seçin."
  )
  .transform((v) => (v === "" ? null : v));

export const incomeFormSchema = z.object({
  sourceType: z.enum(["salary", "extra", "other"], {
    message: "Lütfen bir gelir türü seçin.",
  }),
  amount: positiveMoneySchema,
  incomeDate: isoDateSchema,
  description: z
    .string()
    .trim()
    .max(200, "Açıklama en fazla 200 karakter olabilir.")
    .default(""),
});

export const expenseFormSchema = z.object({
  categoryId: z
    .string()
    .uuid("Lütfen geçerli bir gider kategorisi seçin.")
    .nullable()
    .optional(),
  amount: positiveMoneySchema,
  expenseDate: isoDateSchema,
  description: z
    .string()
    .trim()
    .max(200, "Açıklama en fazla 200 karakter olabilir.")
    .default(""),
});

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Kategori adı en az 2 karakter olmalıdır.")
    .max(40, "Kategori adı en fazla 40 karakter olabilir."),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Geçerli bir renk kodu seçin.")
    .default("#0d9488"),
});

export const creditCardFormSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(2, "Banka adı en az 2 karakter olmalıdır.")
    .max(60, "Banka adı en fazla 60 karakter olabilir."),
  cardName: z
    .string()
    .trim()
    .min(2, "Kart adı en az 2 karakter olmalıdır.")
    .max(60, "Kart adı en fazla 60 karakter olabilir."),
  creditLimit: nonNegativeMoneySchema,
  totalDebt: nonNegativeMoneySchema,
  paidAmount: nonNegativeMoneySchema,
  minimumPayment: nonNegativeMoneySchema,
  statementDay: z.coerce
    .number()
    .int()
    .min(1, "Hesap kesim günü 1 ile 31 arasında olmalıdır.")
    .max(31, "Hesap kesim günü 1 ile 31 arasında olmalıdır."),
  dueDay: z.coerce
    .number()
    .int()
    .min(1, "Son ödeme günü 1 ile 31 arasında olmalıdır.")
    .max(31, "Son ödeme günü 1 ile 31 arasında olmalıdır."),
});

export const creditCardPaymentSchema = z.object({
  creditCardId: z.string().uuid("Geçersiz kart bilgisi."),
  amount: positiveMoneySchema,
  paymentDate: isoDateSchema,
  note: z.string().trim().max(150).default(""),
});

export const creditCardUpdateDebtSchema = z.object({
  creditCardId: z.string().uuid("Geçersiz kart bilgisi."),
  totalDebt: nonNegativeMoneySchema,
  minimumPayment: nonNegativeMoneySchema,
  paidAmount: nonNegativeMoneySchema,
});

export const installmentPlanFormSchema = z.object({
  description: z
    .string()
    .trim()
    .min(2, "Alışveriş açıklaması en az 2 karakter olmalıdır.")
    .max(150, "Açıklama en fazla 150 karakter olabilir."),
  creditCardId: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || /^[0-9a-fA-F-]{36}$/.test(v),
      "Geçersiz kredi kartı seçimi."
    )
    .transform((v) => (v === "" ? null : v)),
  totalAmount: positiveMoneySchema,
  installmentCount: z.coerce
    .number()
    .int()
    .min(2, "Taksit sayısı en az 2 olmalıdır.")
    .max(120, "Taksit sayısı en fazla 120 olabilir."),
  startDate: isoDateSchema,
  firstDueDate: isoDateSchema,
});

export const debtFormSchema = z.object({
  debtType: z.enum(["bank_loan", "personal", "other"], {
    message: "Lütfen borç türünü seçin.",
  }),
  name: z
    .string()
    .trim()
    .min(2, "Borç adı en az 2 karakter olmalıdır.")
    .max(100, "Borç adı en fazla 100 karakter olabilir."),
  totalAmount: positiveMoneySchema,
  remainingAmount: nonNegativeMoneySchema,
  monthlyPayment: nonNegativeMoneySchema,
  paymentDay: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 31),
      "Ödeme günü 1 ile 31 arasında olmalıdır."
    ),
  nextDueDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  notes: z.string().trim().max(200).default(""),
});

export const debtPaymentSchema = z.object({
  debtId: z.string().uuid("Geçersiz borç bilgisi."),
  amount: positiveMoneySchema,
  paymentDate: isoDateSchema,
  note: z.string().trim().max(150).default(""),
});
