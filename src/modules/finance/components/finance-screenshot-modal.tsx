"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, X } from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { formatCurrency, getTodayIsoDate } from "@/modules/finance/format";
import type {
  ParsedFinanceInstallment,
  ParsedFinanceTx,
} from "@/app/api/finance/parse-screenshot/route";

/**
 * iPhone Safari / Android Chrome / Windows tam uyumlu görsel sıkıştırma.
 * ObjectURL kullanarak iOS bellek sınırına takılmadan sıkıştırır;
 * canvas desteklemeyen mobil formatlarda (ör. HEIC) güvenli fallback uygular.
 */
async function prepareImageForUpload(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const tryCanvas = (): Promise<{ base64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxDim = 1400;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Canvas bağlamı oluşturulamadı."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          URL.revokeObjectURL(objectUrl);
          const base64 = dataUrl.split(",")[1] ?? "";
          if (!base64) {
            reject(new Error("Görsel sıkıştırılamadı."));
            return;
          }
          resolve({ base64, mimeType: "image/jpeg" });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Görsel çözümlenemedi."));
      };
      img.src = objectUrl;
    });

  try {
    return await tryCanvas();
  } catch {
    // Fallback: doğrudan dosyayı base64 olarak oku (en fazla 3.8 MB)
    if (file.size > 3.8 * 1024 * 1024) {
      throw new Error(
        "Görsel çok büyük. Lütfen daha küçük bir ekran görüntüsü seçin."
      );
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Dosya okunamadı."));
      reader.onload = () => {
        const result = String(reader.result ?? "");
        const base64 = result.split(",")[1] ?? "";
        if (!base64) return reject(new Error("Görsel okunamadı."));
        resolve({ base64, mimeType: file.type || "image/jpeg" });
      };
      reader.readAsDataURL(file);
    });
  }
}

export function FinanceScreenshotModal({
  open,
  onClose,
  defaultAccountId,
}: {
  open: boolean;
  onClose: () => void;
  defaultAccountId?: string;
}) {
  const { accounts, currency, createTransaction, createInstallmentPlan } =
    useAppData();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [accountId, setAccountId] = useState(
    defaultAccountId ??
      accounts.find((a) => a.account_type === "credit_card")?.id ??
      accounts[0]?.id ??
      ""
  );
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [parsedTx, setParsedTx] = useState<
    (ParsedFinanceTx & { selected: boolean })[]
  >([]);
  const [parsedInst, setParsedInst] = useState<
    (ParsedFinanceInstallment & { selected: boolean })[]
  >([]);

  // Hesap detay sayfasından açıldığında o hesabı otomatik seç
  useEffect(() => {
    if (!open) return;
    if (defaultAccountId) {
      const t = setTimeout(() => setAccountId(defaultAccountId), 0);
      return () => clearTimeout(t);
    }
  }, [open, defaultAccountId]);

  if (!open) return null;

  const effectiveAccountId =
    defaultAccountId || accountId || accounts[0]?.id || "";
  const selectedAccount = accounts.find((a) => a.id === effectiveAccountId);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setSuccessMsg("");
    setParsedTx([]);
    setParsedInst([]);
    setParsing(true);

    try {
      const { base64, mimeType } = await prepareImageForUpload(file);
      const res = await fetch("/api/finance/parse-screenshot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const data = (await res.json()) as {
        transactions?: ParsedFinanceTx[];
        installments?: ParsedFinanceInstallment[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Ekran görüntüsü okunamadı.");
      } else {
        setParsedTx(
          (data.transactions ?? []).map((t) => ({ ...t, selected: true }))
        );
        setParsedInst(
          (data.installments ?? []).map((i) => ({ ...i, selected: true }))
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Görsel yüklenirken hata oluştu."
      );
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  }

  async function handleImportAll() {
    const txToImport = parsedTx.filter((t) => t.selected);
    const instToImport = parsedInst.filter((i) => i.selected);
    if (txToImport.length === 0 && instToImport.length === 0) return;

    if (txToImport.length > 0 && !effectiveAccountId) {
      setError("Harcamaları eklemek için önce en az bir hesap/kart oluşturun.");
      return;
    }

    setSaving(true);
    setError("");

    for (const tx of txToImport) {
      await createTransaction({
        type: tx.type,
        accountId: effectiveAccountId,
        title: tx.title,
        note: tx.note || "Ekran görüntüsünden aktarıldı",
        amount: tx.amount,
        transactionDate: tx.date,
      });
    }

    for (const inst of instToImport) {
      await createInstallmentPlan({
        description: inst.description,
        accountLabel: selectedAccount?.name,
        totalAmount: inst.totalAmount,
        installmentCount: inst.installmentCount,
        alreadyPaidCount: inst.alreadyPaidCount,
        startDate: getTodayIsoDate(),
        firstDueDate: inst.nextDueDate,
      });
    }

    setSaving(false);
    setSuccessMsg(
      `${txToImport.length} işlem ve ${instToImport.length} taksit planı ${selectedAccount ? `"${selectedAccount.name}" hesabına` : "sisteme"} aktarıldı!`
    );
    setTimeout(() => {
      setParsedTx([]);
      setParsedInst([]);
      setSuccessMsg("");
      onClose();
    }, 900);
  }

  const hasResults = parsedTx.length > 0 || parsedInst.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Ekran Görüntüsünden Otomatik Aktar
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Kredi kartı veya banka uygulamanızdaki harcama ya da taksit listesinin
          ekran görüntüsünü seçin; tüm tutarlar tek tek yazmadan otomatik
          okunur.
        </p>

        {accounts.length > 0 && (
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">
              Hedef Kart / Hesap
            </label>
            {defaultAccountId && selectedAccount ? (
              <div className="flex items-center justify-between rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]/30 px-3 py-2 text-sm font-semibold text-[var(--text-primary)]">
                <span>{selectedAccount.name}</span>
                <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] text-white">
                  Otomatik Seçili
                </span>
              </div>
            ) : (
              <select
                value={effectiveAccountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {!hasResults ? (
          <div className="relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-7 text-center hover:border-[var(--accent)]">
            <input
              ref={fileInputRef}
              id="finance-screenshot-file"
              type="file"
              accept="image/*"
              disabled={parsing}
              onChange={handleFile}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
            />
            {parsing ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)]" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Ekran görüntüsü analiz ediliyor...
                </span>
              </>
            ) : (
              <>
                <Camera className="h-7 w-7 text-[var(--accent)]" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Banka / Kart Ekran Görüntüsü Seç
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  iPhone, Android ve Bilgisayar ekran görüntüleri desteklenir
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {parsedTx.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Tespit Edilen Harcamalar / İşlemler ({parsedTx.length})
                </p>
                <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
                  {parsedTx.map((t, idx) => (
                    <label
                      key={`ptx_${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={t.selected}
                          onChange={() =>
                            setParsedTx((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, selected: !x.selected } : x
                              )
                            )
                          }
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text-primary)]">
                            {t.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {t.date} · {t.type === "income" ? "Gelir" : "Harcama"}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-bold tabular-nums">
                        {formatCurrency(t.amount, currency)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {parsedInst.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Tespit Edilen Taksitli İşlemler ({parsedInst.length})
                </p>
                <div className="max-h-48 overflow-y-auto divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
                  {parsedInst.map((inst, idx) => (
                    <label
                      key={`pinst_${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={inst.selected}
                          onChange={() =>
                            setParsedInst((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, selected: !x.selected } : x
                              )
                            )
                          }
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--text-primary)]">
                            {inst.description}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {inst.installmentCount} Taksit (
                            {inst.alreadyPaidCount} ödenmiş) · İlk tarih:{" "}
                            {inst.nextDueDate}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono font-bold tabular-nums">
                        {formatCurrency(inst.totalAmount, currency)}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setParsedTx([]);
                  setParsedInst([]);
                }}
                className="flex-1 rounded-xl border border-[var(--border-default)] py-2.5 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
              >
                Başka Görsel Seç
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleImportAll()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Seçilenleri Sisteme Aktar
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
            {error}
          </p>
        )}
        {successMsg && (
          <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </p>
        )}
      </div>
    </div>
  );
}
