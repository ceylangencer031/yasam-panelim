"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  FastFinanceHub,
  type FastFinanceTab,
} from "@/modules/finance/components/fast-finance-hub";

const VALID_TABS: FastFinanceTab[] = [
  "overview",
  "assets",
  "transactions",
  "installments",
  "budgets",
  "reports",
];

function FinancePageInner() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("sekme");
  const initialTab = VALID_TABS.includes(rawTab as FastFinanceTab)
    ? (rawTab as FastFinanceTab)
    : "overview";
  const initialQuickAction =
    searchParams.get("hizli") === "islem" ? "tx" : null;

  return (
    <FastFinanceHub
      initialTab={initialTab}
      initialQuickAction={initialQuickAction}
    />
  );
}

export default function FinancePage() {
  return (
    <Suspense fallback={null}>
      <FinancePageInner />
    </Suspense>
  );
}
