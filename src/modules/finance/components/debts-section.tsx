"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  Landmark,
  Users,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Banknote,
} from "lucide-react";
import type { CurrencyCode, DebtRow, DebtType } from "@/core/types/database";
import type { ActionState } from "@/modules/auth/actions";
import {
  createDebtAction,
  deleteDebtAction,
  recordDebtPaymentAction,
} from "@/modules/finance/advanced-actions";
import {
  DEBT_TYPE_LABELS,
  formatCurrency,
  formatDateTr,
  getTodayIsoDate,
} from "@/modules/finance/format";

const initialState: ActionState = { status: "idle", message: "" };

function Banner({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const err = state.status === "error";
  return (
    <div
      role={err ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
        err
          ? "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
      }`}
    >
      {err ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{state.message}</span>
    </div>
  );
}

function DebtCard({
  debt,
  currency,
  onDeleted,
}: {
  debt: DebtRow;
  currency: CurrencyCode;
  onDeleted: (s: ActionState) => void;
}) {
  const [payingOpen, setPayingOpen] = useState(false);
  const [payState, payAction, isPaying] = useActionState(
    recordDebtPaymentAction,
    initialState
  );
  const [isDeleting, startDelete] = useTransition();

  const paidAmount = Math.max(debt.total_amount - debt.remaining_amount, 0);
  const paidPct =
    debt.total_amount > 0 ? Math.min((paidAmount / debt.total_amount) * 100, 100) : 0;

  return (
    <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            {debt.debt_type === "bank_loan" ? (
              <Landmark className="h-5 w-5" />
            ) : (
              <Users className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {debt.name}
              </h3>
              <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                {DEBT_TYPE_LABELS[debt.debt_type]}
              </span>
              {debt.status === "completed" && (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                  Kapandı
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {debt.payment_day ? `Ödeme günü: Ayın ${debt.payment_day}. günü · ` : ""}
              Sonraki ödeme: {formatDateTr(debt.next_due_date)} · Bitiş:{" "}
              <strong className="text-[var(--text-secondary)]">
                {formatDateTr(debt.end_date)}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {debt.status === "active" && (
            <button
              type="button"
              onClick={() => setPayingOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              <Banknote className="h-3.5 w-3.5" />
              Ödeme Yap
            </button>
          )}
          <button
            type="button"
            disabled={isDeleting}
            aria-label={`${debt.name} borcunu sil`}
            onClick={() =>
              startDelete(async () => {
                const res = await deleteDebtAction(debt.id);
                onDeleted(res);
              })
            }
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Ödeme İlerlemesi</span>
          <span className="font-mono tabular-nums">%{paidPct.toFixed(0)}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all"
            style={{ width: `${paidPct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Kalan Borç</p>
          <p className="mt-1 font-mono text-sm font-bold text-[var(--danger)] tabular-nums">
            {formatCurrency(debt.remaining_amount, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Aylık Ödeme</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(debt.monthly_payment, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Toplam Borç</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(debt.total_amount, currency)}
          </p>
        </div>
      </div>

      {payingOpen && (
        <form
          action={payAction}
          className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4"
        >
          <input type="hidden" name="debtId" value={debt.id} />
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Borç Ödemesi İşle
          </p>
          <Banner state={payState} />
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              name="amount"
              type="text"
              inputMode="decimal"
              required
              defaultValue={
                debt.monthly_payment > 0 ? String(debt.monthly_payment) : ""
              }
              placeholder={`Tutar (${currency})`}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
            <input
              name="paymentDate"
              type="date"
              required
              defaultValue={getTodayIsoDate()}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
            <input
              name="note"
              type="text"
              placeholder="Not (isteğe bağlı)"
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPayingOpen(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isPaying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {isPaying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Ödemeyi Kaydet
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function DebtsSection({
  debts,
  currency,
  totalLoansAndPersonalDebt,
}: {
  debts: DebtRow[];
  currency: CurrencyCode;
  totalLoansAndPersonalDebt: number;
}) {
  const [filterType, setFilterType] = useState<"all" | DebtType>("all");
  const [createState, createAction, isCreating] = useActionState(
    createDebtAction,
    initialState
  );
  const [deleteState, setDeleteState] = useState<ActionState>(initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (createState.status === "success") {
      formRef.current?.reset();
    }
  }, [createState]);

  const filtered =
    filterType === "all"
      ? debts
      : debts.filter((d) => d.debt_type === filterType);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form
        ref={formRef}
        action={createAction}
        className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
      >
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Yeni Borç / Kredi Ekle
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Banka kredileri ve kişisel borçlarınızı ayrı ayrı takip edin.
          </p>
        </div>

        <Banner state={createState} />

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-primary)]">
            Borç Türü
          </label>
          <select
            name="debtType"
            defaultValue="bank_loan"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="bank_loan">Banka Kredisi</option>
            <option value="personal">Kişisel Borç</option>
            <option value="other">Diğer Borç</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-primary)]">
            Borç Adı
          </label>
          <input
            name="name"
            required
            placeholder="Örn. Taşıt Kredisi, İhtiyaç Kredisi, Ahmet'e Borç"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Toplam Borç ({currency})
            </label>
            <input
              name="totalAmount"
              type="text"
              inputMode="decimal"
              required
              placeholder="Örn. 200000"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Kalan Borç (boşsa toplam)
            </label>
            <input
              name="remainingAmount"
              type="text"
              inputMode="decimal"
              placeholder="Örn. 145000"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Aylık Ödeme ({currency})
            </label>
            <input
              name="monthlyPayment"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Ödeme Günü (1–31)
            </label>
            <input
              name="paymentDay"
              type="number"
              min={1}
              max={31}
              placeholder="Örn. 15"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Sonraki Ödeme Tarihi
            </label>
            <input
              name="nextDueDate"
              type="date"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Borcun Biteceği Tarih
            </label>
            <input
              name="endDate"
              type="date"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <button
          id="btn-add-debt"
          type="submit"
          disabled={isCreating}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Kaydediliyor...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Borç Kaydı Ekle
            </>
          )}
        </button>
      </form>

      <div className="space-y-4 lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4 shadow-sm">
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              Aktif Kredi ve Kişisel Borç Toplamı
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-[var(--danger)] tabular-nums">
              {formatCurrency(totalLoansAndPersonalDebt, currency)}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: "Tümü" },
                { id: "bank_loan", label: "Banka Kredisi" },
                { id: "personal", label: "Kişisel" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  filterType === opt.id
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <Banner state={deleteState} />

        {filtered.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
            Bu kategoride kayıtlı borç bulunmuyor.
          </p>
        ) : (
          filtered.map((debt) => (
            <DebtCard
              key={debt.id}
              debt={debt}
              currency={currency}
              onDeleted={setDeleteState}
            />
          ))
        )}
      </div>
    </div>
  );
}
