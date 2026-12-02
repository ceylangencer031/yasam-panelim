"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  CreditCard,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Banknote,
  Edit3,
  Calendar,
} from "lucide-react";
import type { CurrencyCode } from "@/core/types/database";
import type { ActionState } from "@/modules/auth/actions";
import type { EnrichedCreditCard } from "@/modules/finance/advanced-queries";
import {
  createCreditCardAction,
  deleteCreditCardAction,
  recordCreditCardPaymentAction,
  updateCreditCardDebtAction,
} from "@/modules/finance/advanced-actions";
import {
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

function CreditCardItem({
  card,
  currency,
  onDeleted,
}: {
  card: EnrichedCreditCard;
  currency: CurrencyCode;
  onDeleted: (s: ActionState) => void;
}) {
  const [mode, setMode] = useState<"none" | "pay" | "edit">("none");
  const [isDeleting, startDelete] = useTransition();

  const [payState, payAction, isPaying] = useActionState(
    recordCreditCardPaymentAction,
    initialState
  );
  const [editState, editAction, isEditing] = useActionState(
    updateCreditCardDebtAction,
    initialState
  );

  const dueUrgent = card.remainingDebt > 0 && card.daysUntilDue <= 5;

  return (
    <article className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              {card.bank_name} — {card.card_name}
            </h3>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <span>Hesap Kesim: Her ayın {card.statement_day}. günü</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Son Ödeme: {formatDateTr(card.nextDueDate)}{" "}
                {card.remainingDebt > 0 && (
                  <strong
                    className={
                      dueUrgent
                        ? "text-[var(--danger)]"
                        : "text-[var(--text-secondary)]"
                    }
                  >
                    ({card.daysUntilDue === 0 ? "Bugün" : `${card.daysUntilDue} gün`})
                  </strong>
                )}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode(mode === "pay" ? "none" : "pay")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            <Banknote className="h-3.5 w-3.5" />
            Ödeme Gir
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === "edit" ? "none" : "edit")}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Ekstre
          </button>
          <button
            type="button"
            disabled={isDeleting}
            aria-label={`${card.card_name} kartını sil`}
            onClick={() =>
              startDelete(async () => {
                const res = await deleteCreditCardAction(card.id);
                onDeleted(res);
              })
            }
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Limit Kullanım Çubuğu */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Limit Kullanımı</span>
          <span className="font-mono tabular-nums">
            %{card.utilizationPct.toFixed(0)} · Limit:{" "}
            {formatCurrency(card.credit_limit, currency)}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${card.utilizationPct}%`,
              backgroundColor:
                card.utilizationPct >= 80
                  ? "#ef4444"
                  : card.utilizationPct >= 50
                    ? "#f59e0b"
                    : "#0d9488",
            }}
          />
        </div>
      </div>

      {/* 5 Detay Metrik */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Kalan Borç</p>
          <p className="mt-1 font-mono text-sm font-bold text-[var(--danger)] tabular-nums">
            {formatCurrency(card.remainingDebt, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Kullanılabilir</p>
          <p className="mt-1 font-mono text-sm font-bold text-[var(--success)] tabular-nums">
            {formatCurrency(card.availableLimit, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Toplam Borç</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(card.total_debt, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3">
          <p className="text-[11px] text-[var(--text-muted)]">Ödenen Tutar</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(card.paid_amount, currency)}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-page)] p-3 col-span-2 sm:col-span-1">
          <p className="text-[11px] text-[var(--text-muted)]">Asgari Ödeme</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(card.minimum_payment, currency)}
          </p>
        </div>
      </div>

      {/* Hızlı Kart Ödeme Formu */}
      {mode === "pay" && (
        <form
          action={payAction}
          className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4"
        >
          <input type="hidden" name="creditCardId" value={card.id} />
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Kredi Kartı Ödemesi Kaydet
          </p>
          <Banner state={payState} />
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              name="amount"
              type="text"
              inputMode="decimal"
              required
              placeholder={`Ödeme tutarı (${currency})`}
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
              onClick={() => setMode("none")}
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
              Ödemeyi İşle
            </button>
          </div>
        </form>
      )}

      {/* Ekstre / Borç Güncelleme Formu */}
      {mode === "edit" && (
        <form
          action={editAction}
          className="space-y-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4"
        >
          <input type="hidden" name="creditCardId" value={card.id} />
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Dönem Ekstresi / Borç Durumunu Güncelle
          </p>
          <Banner state={editState} />
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs text-[var(--text-muted)]">
              <span>Toplam Borç</span>
              <input
                name="totalDebt"
                type="text"
                inputMode="decimal"
                defaultValue={String(card.total_debt)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs text-[var(--text-muted)]">
              <span>Asgari Ödeme</span>
              <input
                name="minimumPayment"
                type="text"
                inputMode="decimal"
                defaultValue={String(card.minimum_payment)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs text-[var(--text-muted)]">
              <span>Ödenen Tutar</span>
              <input
                name="paidAmount"
                type="text"
                inputMode="decimal"
                defaultValue={String(card.paid_amount)}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode("none")}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={isEditing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {isEditing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Güncelle
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function CreditCardsSection({
  cards,
  currency,
  totalCreditCardDebt,
}: {
  cards: EnrichedCreditCard[];
  currency: CurrencyCode;
  totalCreditCardDebt: number;
}) {
  const [createState, createAction, isCreating] = useActionState(
    createCreditCardAction,
    initialState
  );
  const [deleteState, setDeleteState] = useState<ActionState>(initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (createState.status === "success") {
      formRef.current?.reset();
    }
  }, [createState]);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form
        ref={formRef}
        action={createAction}
        className="space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm lg:col-span-2 h-fit"
      >
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Yeni Kredi Kartı Ekle
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Banka bağlantısı yapılmaz; kart limit ve borç bilgilerinizi güvenle
            kendiniz takip edersiniz.
          </p>
        </div>

        <Banner state={createState} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Banka Adı
            </label>
            <input
              name="bankName"
              required
              placeholder="Örn. Garanti BBVA"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Kart Adı
            </label>
            <input
              name="cardName"
              required
              placeholder="Örn. Bonus Platinum"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Kart Limiti ({currency})
            </label>
            <input
              name="creditLimit"
              type="text"
              inputMode="decimal"
              required
              placeholder="Örn. 100000"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Toplam Borç ({currency})
            </label>
            <input
              name="totalDebt"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Asgari Ödeme ({currency})
            </label>
            <input
              name="minimumPayment"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Ödenen Tutar ({currency})
            </label>
            <input
              name="paidAmount"
              type="text"
              inputMode="decimal"
              defaultValue="0"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Hesap Kesim Günü (1–31)
            </label>
            <input
              name="statementDay"
              type="number"
              min={1}
              max={31}
              required
              defaultValue={15}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Son Ödeme Günü (1–31)
            </label>
            <input
              name="dueDay"
              type="number"
              min={1}
              max={31}
              required
              defaultValue={25}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <button
          id="btn-add-credit-card"
          type="submit"
          disabled={isCreating}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Ekleniyor...
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Kredi Kartı Ekle
            </>
          )}
        </button>
      </form>

      <div className="space-y-4 lg:col-span-3">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4 shadow-sm">
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              Toplam Kredi Kartı Kalan Borcu
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold text-[var(--danger)] tabular-nums">
              {formatCurrency(totalCreditCardDebt, currency)}
            </p>
          </div>
          <span className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
            {cards.length} kart
          </span>
        </div>

        <Banner state={deleteState} />

        {cards.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-sm text-[var(--text-muted)]">
            Henüz kredi kartı eklemediniz. Soldaki formdan birden fazla kart
            ekleyip limit ve borçlarınızı ayrı ayrı takip edebilirsiniz.
          </p>
        ) : (
          cards.map((card) => (
            <CreditCardItem
              key={card.id}
              card={card}
              currency={currency}
              onDeleted={setDeleteState}
            />
          ))
        )}
      </div>
    </div>
  );
}
