"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Layers,
  Check,
  Trash2,
  ChevronDown,
  ChevronUp,
  X,
  CalendarDays,
  Loader2,
  Pencil,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  addMonthsIsoDate,
  formatCurrency,
  formatDateTr,
  getCurrentYearMonth,
  getTodayIsoDate,
  parseYearMonth,
  shiftYearMonth,
} from "@/modules/finance/format";

function parseTurkishNumber(raw: string): number {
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

export function FastInstallmentsTab() {
  const {
    accounts,
    installmentPlans,
    currency,
    createInstallmentPlan,
    updateInstallmentPlan,
    toggleInstallmentPayment,
    deleteInstallmentPlan,
  } = useAppData();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(
    installmentPlans[0]?.id ?? null
  );
  const [selectedYM, setSelectedYM] = useState<string>(getCurrentYearMonth());

  // Yeni taksit form alanları
  const [description, setDescription] = useState("");
  const [accountLabel, setAccountLabel] = useState("");
  const [totalStr, setTotalStr] = useState("");
  const [countStr, setCountStr] = useState("6");
  const [paidStr, setPaidStr] = useState("0");
  const [firstDueDate, setFirstDueDate] = useState(() =>
    addMonthsIsoDate(getTodayIsoDate(), 1)
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Önümüzdeki 12 ayın ay ay taksit toplamları
  const upcoming12Months = useMemo(() => {
    const baseYM = getCurrentYearMonth();
    const months = Array.from({ length: 12 }, (_, idx) => {
      const ym = shiftYearMonth(baseYM, idx);
      const meta = parseYearMonth(ym);
      return {
        ym,
        label: meta.label,
        shortLabel: meta.shortLabel,
        total: 0,
        items: [] as {
          id: string;
          planId: string;
          title: string;
          installmentNumber: number;
          totalCount: number;
          dueDate: string;
          amount: number;
          isPaid: boolean;
        }[],
      };
    });

    const map = new Map(months.map((m) => [m.ym, m]));
    for (const plan of installmentPlans) {
      for (const pay of plan.payments) {
        const ym = pay.due_date.slice(0, 7);
        const bucket = map.get(ym);
        if (!bucket) continue;
        if (!pay.is_paid) {
          bucket.total = Math.round((bucket.total + pay.amount) * 100) / 100;
        }
        bucket.items.push({
          id: pay.id,
          planId: plan.id,
          title: plan.description,
          installmentNumber: pay.installment_number,
          totalCount: plan.installment_count,
          dueDate: pay.due_date,
          amount: pay.amount,
          isPaid: pay.is_paid,
        });
      }
    }

    for (const m of months) {
      m.items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    }

    return months;
  }, [installmentPlans]);

  const activeMonth =
    upcoming12Months.find((m) => m.ym === selectedYM) ?? upcoming12Months[0];

  const totalRemainingAll = useMemo(
    () =>
      Math.round(
        installmentPlans.reduce((s, p) => s + p.remainingDebt, 0) * 100
      ) / 100,
    [installmentPlans]
  );

  const parsedTotal = parseTurkishNumber(totalStr);
  const parsedCount = Number(countStr);
  const parsedPaid = Number(paidStr) || 0;
  const canPreview =
    Number.isFinite(parsedTotal) &&
    parsedTotal > 0 &&
    Number.isInteger(parsedCount) &&
    parsedCount >= 2 &&
    parsedCount <= 120 &&
    parsedPaid >= 0 &&
    parsedPaid < parsedCount;

  function openCreateModal() {
    setEditingPlanId(null);
    setDescription("");
    setAccountLabel("");
    setTotalStr("");
    setCountStr("6");
    setPaidStr("0");
    setFirstDueDate(addMonthsIsoDate(getTodayIsoDate(), 1));
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(plan: (typeof installmentPlans)[number]) {
    setEditingPlanId(plan.id);
    const sepIdx = plan.description.lastIndexOf(" · ");
    const suffix = sepIdx !== -1 ? plan.description.slice(sepIdx + 3).trim() : "";
    const matchedAcc = suffix
      ? accounts.find((a) => a.name === suffix)
      : undefined;
    setDescription(
      matchedAcc && sepIdx !== -1
        ? plan.description.slice(0, sepIdx).trim()
        : plan.description
    );
    setAccountLabel(matchedAcc?.id ?? "");
    setTotalStr(String(plan.total_amount));
    setCountStr(String(plan.installment_count));
    setPaidStr(String(plan.paidCount));
    setFirstDueDate(
      plan.nextUnpaidDate ??
        addMonthsIsoDate(plan.first_due_date, plan.paidCount)
    );
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (description.trim().length < 2) {
      setFormError("Lütfen taksit açıklaması girin (ör. Telefon, Sigorta).");
      return;
    }
    if (!canPreview) {
      setFormError("Lütfen geçerli tutar ve taksit sayısı girin.");
      return;
    }

    const selectedAcc = accountLabel
      ? accounts.find((a) => a.id === accountLabel || a.name === accountLabel)
      : undefined;

    setSaving(true);
    const res = editingPlanId
      ? await updateInstallmentPlan(editingPlanId, {
          description,
          accountId: selectedAcc?.id ?? null,
          accountLabel: selectedAcc?.name || undefined,
          totalAmount: parsedTotal,
          installmentCount: parsedCount,
          alreadyPaidCount: parsedPaid,
          firstDueDate,
        })
      : await createInstallmentPlan({
          description,
          accountId: selectedAcc?.id ?? null,
          accountLabel: selectedAcc?.name || undefined,
          totalAmount: parsedTotal,
          installmentCount: parsedCount,
          alreadyPaidCount: parsedPaid,
          startDate: getTodayIsoDate(),
          firstDueDate,
        });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.message);
      return;
    }

    setEditingPlanId(null);
    setDescription("");
    setTotalStr("");
    setCountStr("6");
    setPaidStr("0");
    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      {/* Üst Özet ve + Taksit Ekle */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
        <div>
          <p className="text-xs text-[var(--text-muted)]">
            Kalan Toplam Taksit Borcu
          </p>
          <p className="mt-1 text-xl font-bold text-[var(--text-primary)] tabular-nums">
            {formatCurrency(totalRemainingAll, currency)}
          </p>
        </div>

        <button
          id="btn-open-add-installment"
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Yeni Taksit Ekle
        </button>
      </div>

      {/* Gelecek Aylar Taksit Ödeme Şeridi (Ay Ay Ne Kadar Ödeyeceğim?) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Gelecek Aylarda Ödenecek Taksitler
          </h2>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {upcoming12Months.map((m) => {
            const active = m.ym === activeMonth?.ym;
            return (
              <button
                key={m.ym}
                type="button"
                onClick={() => setSelectedYM(m.ym)}
                className={`min-w-28 shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border-default)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <p className="text-[11px] font-medium">{m.shortLabel}</p>
                <p className="mt-1 text-sm font-bold tabular-nums">
                  {formatCurrency(m.total, currency)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Seçili Ayın Taksit Listesi */}
        {activeMonth && (
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-default)]">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {activeMonth.label} Taksitleri
              </span>
              <span className="text-xs font-bold text-[var(--accent)] tabular-nums">
                Ödenecek: {formatCurrency(activeMonth.total, currency)}
              </span>
            </div>

            {activeMonth.items.length === 0 ? (
              <p className="pt-3 text-xs text-[var(--text-muted)]">
                Bu ayda kayıtlı taksit ödemeniz yok.
              </p>
            ) : (
              <div className="mt-1 divide-y divide-[var(--border-default)]">
                {activeMonth.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p
                        className={`truncate font-medium ${
                          item.isPaid
                            ? "text-[var(--text-muted)] line-through"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {item.installmentNumber}/{item.totalCount}. taksit ·{" "}
                        {formatDateTr(item.dueDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-sm font-semibold tabular-nums">
                        {formatCurrency(item.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void toggleInstallmentPayment(
                            item.id,
                            item.planId,
                            !item.isPaid
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          item.isPaid
                            ? "bg-emerald-500/15 text-[var(--success)]"
                            : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {item.isPaid ? "Ödendi" : "Öde"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Tüm Taksit Planları */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Tüm Taksit Planları ({installmentPlans.length})
        </h2>

        {installmentPlans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
            <Layers className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Henüz taksit planı eklemediniz
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              &quot;Yeni Taksit Ekle&quot; butonuna basarak 3, 6, 9 veya 12
              taksitli harcamalarınızı ekleyebilir, gelecek aylardaki ödeme
              yükünüzü anında görebilirsiniz.
            </p>
          </div>
        ) : (
          installmentPlans.map((plan) => {
            const isOpen = expandedId === plan.id;
            const pct =
              plan.installment_count > 0
                ? (plan.paidCount / plan.installment_count) * 100
                : 0;

            return (
              <article
                key={plan.id}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                        {plan.description}
                      </h3>
                      {plan.status === "completed" && (
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                          Bitti
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                      {plan.paidCount}/{plan.installment_count} ödendi · Kalan:{" "}
                      <strong className="text-[var(--text-primary)] tabular-nums">
                        {formatCurrency(plan.remainingDebt, currency)}
                      </strong>{" "}
                      · Bitiş: {formatDateTr(plan.end_date)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : plan.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                    >
                      Takvim
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(plan)}
                      aria-label="Taksit planını düzenle"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteInstallmentPlan(plan.id)}
                      aria-label="Taksit planını sil"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {isOpen && (
                  <div className="divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
                    {plan.payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-[var(--text-muted)] tabular-nums">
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
                        <div className="flex items-center gap-2.5">
                          <span className="font-semibold tabular-nums">
                            {formatCurrency(pay.amount, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void toggleInstallmentPayment(
                                pay.id,
                                plan.id,
                                !pay.is_paid
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              pay.is_paid
                                ? "bg-emerald-500/15 text-[var(--success)]"
                                : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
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
      </section>

      {/* Yeni Taksit Ekle Modalı */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {editingPlanId ? "Taksit Planını Düzenle" : "Yeni Taksit Planı Ekle"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingPlanId(null);
                  setModalOpen(false);
                }}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              {formError && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-300">
                  {formError}
                </p>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Alışveriş / Taksit Adı
                </label>
                <input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Örn. Telefon, Klima, Araç Sigortası"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                />
              </div>

              {accounts.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Hangi Kart / Hesap? (İsteğe bağlı)
                  </label>
                  <select
                    value={accountLabel}
                    onChange={(e) => setAccountLabel(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Seçilmedi</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {editingPlanId
                      ? "Kartı değiştirirseniz ilgili taksit tutarı eski karttan düşülüp yeni seçilen karta otomatik aktarılır."
                      : "Seçilen banka/kredi kartının Genel bölümündeki bakiyesine bu ayki taksit tutarı otomatik eklenir."}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Toplam Tutar ({currency})
                </label>
                <input
                  required
                  inputMode="decimal"
                  value={totalStr}
                  onChange={(e) => setTotalStr(e.target.value)}
                  placeholder="Örn. 24000"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-base font-semibold tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Toplam Taksit Sayısı
                </label>
                <div className="flex gap-2">
                  {["3", "6", "9", "12"].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCountStr(n)}
                      className={`flex-1 rounded-xl py-2 text-xs font-semibold cursor-pointer ${
                        countStr === n
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {n} Taksit
                    </button>
                  ))}
                  <input
                    type="number"
                    min={2}
                    max={120}
                    value={countStr}
                    onChange={(e) => setCountStr(e.target.value)}
                    className="w-16 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 text-center text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Önceden Ödenen Taksit
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(parsedCount - 1, 0)}
                    value={paidStr}
                    onChange={(e) => setPaidStr(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Sıradaki Ödeme Tarihi
                  </label>
                  <input
                    type="date"
                    required
                    value={firstDueDate}
                    onChange={(e) => setFirstDueDate(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {canPreview && (
                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3 text-xs space-y-1">
                  <p className="text-[var(--text-secondary)]">
                    Aylık taksit:{" "}
                    <strong className="text-[var(--accent)] tabular-nums">
                      {formatCurrency(parsedTotal / parsedCount, currency)}
                    </strong>
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    Kalan {parsedCount - parsedPaid} taksit · Bitiş:{" "}
                    <strong className="text-[var(--text-primary)]">
                      {formatDateTr(
                        addMonthsIsoDate(
                          firstDueDate,
                          parsedCount - parsedPaid - 1
                        )
                      )}
                    </strong>
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] py-3 text-sm font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Taksit Planını Kaydet
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
