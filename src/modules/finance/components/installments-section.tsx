"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  Layers,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react";
import type { CurrencyCode } from "@/core/types/database";
import type { ActionState } from "@/modules/auth/actions";
import type {
  EnrichedCreditCard,
  EnrichedInstallmentPlan,
} from "@/modules/finance/advanced-queries";
import {
  createInstallmentPlanAction,
  deleteInstallmentPlanAction,
  toggleInstallmentPaymentAction,
} from "@/modules/finance/advanced-actions";
import {
  addMonthsIsoDate,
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

export function InstallmentsSection({
  plans,
  cards,
  currency,
  totalInstallmentRemaining,
}: {
  plans: EnrichedInstallmentPlan[];
  cards: EnrichedCreditCard[];
  currency: CurrencyCode;
  totalInstallmentRemaining: number;
}) {
  const [previewTotal, setPreviewTotal] = useState("");
  const [previewCount, setPreviewCount] = useState("12");
  const [previewFirstDue, setPreviewFirstDue] = useState(() =>
    addMonthsIsoDate(getTodayIsoDate(), 1)
  );
  const formRef = useRef<HTMLFormElement>(null);

  const [createState, createAction, isCreating] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const res = await createInstallmentPlanAction(prev, formData);
      if (res.status === "success") {
        formRef.current?.reset();
        setPreviewTotal("");
        setPreviewCount("12");
      }
      return res;
    },
    initialState
  );
  const [feedback, setFeedback] = useState<ActionState>(initialState);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(
    plans[0]?.id ?? null
  );
  const [isMutating, startMutation] = useTransition();

  const parsedTotal = Number(previewTotal.replace(/\./g, "").replace(",", "."));
  const parsedCount = Number(previewCount);
  const canPreview =
    Number.isFinite(parsedTotal) &&
    parsedTotal > 0 &&
    Number.isInteger(parsedCount) &&
    parsedCount >= 2 &&
    parsedCount <= 120 &&
    /^\d{4}-\d{2}-\d{2}$/.test(previewFirstDue);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form
        ref={formRef}
        action={createAction}
        className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
      >
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Yeni Taksitli Alışveriş Ekle
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Örneğin 12 taksit girdiğinizde sistem aylık ödeme planını otomatik
            oluşturur.
          </p>
        </div>

        <Banner state={createState} />

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-primary)]">
            Alışveriş Açıklaması
          </label>
          <input
            name="description"
            required
            placeholder="Örn. Dizüstü Bilgisayar, Telefon, Mobilya"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-primary)]">
            Bağlı Kredi Kartı (İsteğe bağlı)
          </label>
          <select
            name="creditCardId"
            defaultValue=""
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
          >
            <option value="">Kart seçmeden takip et</option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.bank_name} — {c.card_name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Toplam Tutar ({currency})
            </label>
            <input
              name="totalAmount"
              type="text"
              inputMode="decimal"
              required
              value={previewTotal}
              onChange={(e) => setPreviewTotal(e.target.value)}
              placeholder="Örn. 36000"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Taksit Sayısı
            </label>
            <input
              name="installmentCount"
              type="number"
              min={2}
              max={120}
              required
              value={previewCount}
              onChange={(e) => setPreviewCount(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Alışveriş Tarihi
            </label>
            <input
              name="startDate"
              type="date"
              required
              defaultValue={getTodayIsoDate()}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              İlk Taksit Son Ödeme
            </label>
            <input
              name="firstDueDate"
              type="date"
              required
              value={previewFirstDue}
              onChange={(e) => setPreviewFirstDue(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        {canPreview && (
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3.5 text-xs space-y-1">
            <p className="font-semibold text-[var(--text-primary)]">
              Otomatik Plan Önizlemesi
            </p>
            <p className="text-[var(--text-secondary)]">
              Aylık taksit:{" "}
              <strong className="font-mono text-[var(--accent)] tabular-nums">
                {formatCurrency(parsedTotal / parsedCount, currency)}
              </strong>
            </p>
            <p className="text-[var(--text-secondary)]">
              Borcun biteceği tarih:{" "}
              <strong className="text-[var(--text-primary)]">
                {formatDateTr(
                  addMonthsIsoDate(previewFirstDue, parsedCount - 1)
                )}
              </strong>
            </p>
          </div>
        )}

        <button
          id="btn-add-installment"
          type="submit"
          disabled={isCreating}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Plan Oluşturuluyor...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Otomatik Taksit Planı Oluştur
            </>
          )}
        </button>
      </form>

      <div className="space-y-4 lg:col-span-3">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4 shadow-sm">
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              Kalan Toplam Taksit Borcu
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {formatCurrency(totalInstallmentRemaining, currency)}
            </p>
          </div>
          <span className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
            {plans.filter((p) => p.status === "active").length} aktif plan
          </span>
        </div>

        <Banner state={feedback} />

        {plans.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
            Henüz taksitli alışveriş eklemediniz. Yeni bir plan eklediğinizde
            tüm aylık ödeme tarihleri otomatik oluşur.
          </p>
        ) : (
          plans.map((plan) => {
            const isExpanded = expandedPlanId === plan.id;
            const progressPct =
              plan.installment_count > 0
                ? (plan.paidCount / plan.installment_count) * 100
                : 0;

            return (
              <article
                key={plan.id}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--text-primary)]">
                          {plan.description}
                        </h3>
                        {plan.status === "completed" && (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                            Tamamlandı
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        {plan.cardLabel ? `${plan.cardLabel} · ` : ""}
                        Başlangıç: {formatDateTr(plan.start_date)} · Bitiş:{" "}
                        <strong className="text-[var(--text-secondary)]">
                          {formatDateTr(plan.end_date)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPlanId(isExpanded ? null : plan.id)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      Ödeme Planı
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      aria-label={`${plan.description} taksit planını sil`}
                      onClick={() =>
                        startMutation(async () => {
                          const res = await deleteInstallmentPlanAction(plan.id);
                          setFeedback(res);
                        })
                      }
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* İlerleme Çubuğu */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>
                      Ödenen: <strong>{plan.paidCount}</strong> /{" "}
                      {plan.installment_count} taksit (Kalan:{" "}
                      <strong>{plan.remainingCount}</strong>)
                    </span>
                    <span className="font-mono tabular-nums">
                      %{progressPct.toFixed(0)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[var(--bg-page)] p-3">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Aylık Taksit
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                      {formatCurrency(plan.monthly_amount, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-page)] p-3">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kalan Borç
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[var(--danger)] tabular-nums">
                      {formatCurrency(plan.remainingDebt, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-page)] p-3">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Toplam Tutar
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                      {formatCurrency(plan.total_amount, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-page)] p-3">
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Sıradaki Ödeme
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[var(--text-primary)]">
                      {plan.nextUnpaidDate
                        ? formatDateTr(plan.nextUnpaidDate)
                        : "Tümü ödendi"}
                    </p>
                  </div>
                </div>

                {/* Genişletilebilir Taksit Satırları */}
                {isExpanded && (
                  <div className="divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
                    {plan.payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                            {pay.installment_number}/{plan.installment_count}
                          </span>
                          <span
                            className={
                              pay.is_paid
                                ? "text-[var(--text-muted)] line-through"
                                : "text-[var(--text-primary)]"
                            }
                          >
                            {formatDateTr(pay.due_date)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                            {formatCurrency(pay.amount, currency)}
                          </span>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              startMutation(async () => {
                                const res =
                                  await toggleInstallmentPaymentAction(
                                    pay.id,
                                    plan.id,
                                    !pay.is_paid
                                  );
                                setFeedback(res);
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                              pay.is_paid
                                ? "bg-emerald-500/15 text-[var(--success)]"
                                : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                            {pay.is_paid ? "Ödendi" : "Öde"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
