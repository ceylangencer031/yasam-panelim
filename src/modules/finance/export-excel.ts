"use client";

import * as XLSX from "xlsx";
import type { ExpenseCategoryRow } from "@/core/types/database";
import type {
  AccountRow,
  TransactionRow,
} from "@/modules/finance/accounts-types";
import type { FullInstallmentPlan } from "@/core/store/app-data-provider";

export function exportFinanceWorkbook(params: {
  cycleLabel: string;
  transactions: TransactionRow[];
  accounts: AccountRow[];
  categories: ExpenseCategoryRow[];
  installmentPlans: FullInstallmentPlan[];
}) {
  const {
    cycleLabel,
    transactions,
    accounts,
    categories,
    installmentPlans,
  } = params;

  const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  // 1. İşlemler sayfası
  const txRows = transactions.map((t) => ({
    Tarih: t.transaction_date,
    Tür:
      t.type === "income"
        ? "Gelir"
        : t.type === "transfer"
          ? "Transfer"
          : "Gider",
    Açıklama: t.title || t.note || "-",
    Kategori: t.category_id ? categoryNameById.get(t.category_id) || "-" : "-",
    Hesap: t.account_id ? accountNameById.get(t.account_id) || "-" : "-",
    Tutar: t.type === "expense" ? -t.amount : t.amount,
  }));

  // 2. Kategori özeti sayfası
  const catTotals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    const catName = t.category_id
      ? categoryNameById.get(t.category_id) || "Diğer"
      : "Kategorisiz";
    catTotals.set(catName, (catTotals.get(catName) ?? 0) + t.amount);
  }
  const catRows = Array.from(catTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([Kategori, ToplamGider]) => ({ Kategori, ToplamGider }));

  // 3. Taksit planları sayfası
  const instRows = installmentPlans.flatMap((plan) =>
    plan.payments.map((p) => ({
      Plan: plan.description,
      Taksit: `${p.installment_number}/${plan.installment_count}`,
      VadeTarihi: p.due_date,
      Tutar: p.amount,
      Durum: p.is_paid ? "Ödendi" : "Bekliyor",
    }))
  );

  const wb = XLSX.utils.book_new();

  const wsTx = XLSX.utils.json_to_sheet(
    txRows.length > 0
      ? txRows
      : [{ Tarih: "-", Tür: "-", Açıklama: "Kayıt yok", Kategori: "-", Hesap: "-", Tutar: 0 }]
  );
  XLSX.utils.book_append_sheet(wb, wsTx, "İşlemler");

  const wsCat = XLSX.utils.json_to_sheet(
    catRows.length > 0 ? catRows : [{ Kategori: "Kayıt yok", ToplamGider: 0 }]
  );
  XLSX.utils.book_append_sheet(wb, wsCat, "Kategori Özeti");

  const wsInst = XLSX.utils.json_to_sheet(
    instRows.length > 0
      ? instRows
      : [{ Plan: "Kayıt yok", Taksit: "-", VadeTarihi: "-", Tutar: 0, Durum: "-" }]
  );
  XLSX.utils.book_append_sheet(wb, wsInst, "Taksitler");

  const safeSlug = cycleLabel
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  XLSX.writeFile(wb, `Yonetim_Finans_${safeSlug || "Rapor"}.xlsx`);
}
