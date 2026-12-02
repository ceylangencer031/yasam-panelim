"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Maximize2,
  Moon,
  Pencil,
  Sun,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  getChiefForShift,
  getShiftDisplayMeta,
  normalizeChiefEntry,
  normalizeShiftCode,
  type ChiefEntryValue,
  type DutyChiefSchedule,
} from "@/modules/shifts/data";

function getTodayIstanbulIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function formatDayTr(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    weekday: "short",
  }).format(new Date(y, m - 1, d));
}

function formatDayFullTr(iso: string): { dateStr: string; weekday: string } {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dateStr = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
  }).format(dt);
  const w = new Intl.DateTimeFormat("tr-TR", { weekday: "long" }).format(dt);
  return { dateStr, weekday: w.charAt(0).toUpperCase() + w.slice(1) };
}

function formatChiefEntrySummary(val: ChiefEntryValue): string {
  const n = normalizeChiefEntry(val);
  if (n.day && n.night && n.day !== n.night) {
    return `G: ${n.day} · N: ${n.night}`;
  }
  return n.day ?? n.night ?? n.allDay ?? "";
}

async function prepareChiefPhoto(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const tryCanvas = (): Promise<{ base64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxDim = 1500;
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
            return reject(new Error("Görsel işlenemedi."));
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
          URL.revokeObjectURL(objectUrl);
          resolve({
            base64: dataUrl.split(",")[1] ?? "",
            mimeType: "image/jpeg",
          });
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Görsel açılamadı."));
      };
      img.src = objectUrl;
    });

  try {
    return await tryCanvas();
  } catch {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Fotoğraf okunamadı."));
      reader.onload = () => {
        const res = String(reader.result ?? "");
        resolve({
          base64: res.split(",")[1] ?? "",
          mimeType: file.type || "image/jpeg",
        });
      };
      reader.readAsDataURL(file);
    });
  }
}

export function DutyChiefPanel({
  todayShiftCode = "",
  tomorrowShiftCode = "",
  myShiftsByDate = {},
}: {
  todayShiftCode?: string;
  tomorrowShiftCode?: string;
  myShiftsByDate?: Record<string, string>;
}) {
  const {
    chiefSchedules,
    saveChiefSchedule,
    setDutyChiefForDate,
    deleteChiefSchedule,
  } = useAppData();

  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = useMemo(() => getTodayIstanbulIso(), []);
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const [modalOpen, setModalOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [fullScreenListOpen, setFullScreenListOpen] = useState(false);
  const [manualDate, setManualDate] = useState(todayIso);
  const [manualDayChief, setManualDayChief] = useState("");
  const [manualNightChief, setManualNightChief] = useState("");
  const [yearMonth, setYearMonth] = useState(todayIso.slice(0, 7));
  const [parsing, setParsing] = useState(false);
  const [preview, setPreview] = useState<DutyChiefSchedule | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!fullScreenListOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullScreenListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullScreenListOpen]);

  const mergedEntries = useMemo(() => {
    const out: Record<string, ChiefEntryValue> = {};
    for (let i = chiefSchedules.length - 1; i >= 0; i--) {
      Object.assign(out, chiefSchedules[i].entries);
    }
    return out;
  }, [chiefSchedules]);

  const allSortedEntries = useMemo(
    () =>
      Object.entries(mergedEntries).sort(([a], [b]) => a.localeCompare(b)),
    [mergedEntries]
  );

  const todayMatch = useMemo(
    () => getChiefForShift(mergedEntries[todayIso], todayShiftCode),
    [mergedEntries, todayIso, todayShiftCode]
  );

  const tomorrowMatch = useMemo(
    () => getChiefForShift(mergedEntries[tomorrowIso], tomorrowShiftCode),
    [mergedEntries, tomorrowIso, tomorrowShiftCode]
  );

  function openManualForDate(iso: string) {
    const existing = normalizeChiefEntry(mergedEntries[iso]);
    setManualDate(iso);
    setManualDayChief(existing.day ?? existing.allDay ?? "");
    setManualNightChief(existing.night ?? existing.allDay ?? "");
    setManualOpen(true);
  }

  async function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setPreview(null);
    setParsing(true);
    try {
      const { base64, mimeType } = await prepareChiefPhoto(file);
      const res = await fetch("/api/shifts/parse-chief-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType, yearMonth }),
      });
      const data = (await res.json()) as {
        schedule?: DutyChiefSchedule;
        error?: string;
      };
      if (!res.ok || !data.schedule) {
        setErrorMsg(data.error ?? "Nöbetçi şef listesi okunamadı.");
      } else {
        setPreview(data.schedule);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Fotoğraf yüklenemedi."
      );
    } finally {
      setParsing(false);
      e.target.value = "";
    }
  }

  const todayNormShift = normalizeShiftCode(todayShiftCode);

  return (
    <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Vardiyamdaki Nöbetçi Şef
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFullScreenListOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[var(--accent)]" />
            Tam Ekran Liste ({allSortedEntries.length})
          </button>
          <button
            type="button"
            onClick={() => openManualForDate(todayIso)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
            Gün Gir
          </button>
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setPreview(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Aylık Şef Listesi Yükle
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/30 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Bugün · {formatDayTr(todayIso)}
            </p>
            {todayNormShift && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                {todayNormShift === "20-8" ? (
                  <Moon className="h-2.5 w-2.5" />
                ) : (
                  <Sun className="h-2.5 w-2.5" />
                )}
                Vardiyam: {todayNormShift}
              </span>
            )}
          </div>
          <p className="text-[11px] font-medium text-[var(--accent-ink)]">
            {todayMatch.matchedMyShift
              ? todayMatch.shiftContext
              : "Bugün İstirahat / İzinli — Günün Şefleri"}
          </p>
          <p className="text-base font-bold text-[var(--text-primary)]">
            {todayMatch.chiefName ?? "Henüz yüklenmedi"}
          </p>
          {(todayMatch.dayChief || todayMatch.nightChief) && (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5 text-[11px] text-[var(--text-secondary)]">
              {todayMatch.dayChief && (
                <span>
                  Gündüz (8-20): <strong>{todayMatch.dayChief}</strong>
                </span>
              )}
              {todayMatch.nightChief && (
                <span>
                  Gece (20-8): <strong>{todayMatch.nightChief}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3.5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Yarın · {formatDayTr(tomorrowIso)}
          </p>
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            {tomorrowMatch.matchedMyShift
              ? tomorrowMatch.shiftContext
              : "Yarının Nöbetçi Şefi"}
          </p>
          <p className="text-base font-bold text-[var(--text-primary)]">
            {tomorrowMatch.chiefName ?? "Henüz yüklenmedi"}
          </p>
          {(tomorrowMatch.dayChief || tomorrowMatch.nightChief) && (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5 text-[11px] text-[var(--text-muted)]">
              {tomorrowMatch.dayChief && (
                <span>Gündüz: {tomorrowMatch.dayChief}</span>
              )}
              {tomorrowMatch.nightChief && (
                <span>Gece: {tomorrowMatch.nightChief}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ================== TAM EKRAN NÖBETÇİ ŞEF LİSTESİ ================== */}
      {fullScreenListOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)]">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-[var(--accent)]" />
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
                  Aylık Nöbetçi Şef Listesi (Tam Ekran)
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Herhangi bir güne dokunarak o günün Gündüz / Gece şefini
                  düzenleyebilirsiniz
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openManualForDate(todayIso)}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Gün Ekle / Düzenle
              </button>
              <button
                type="button"
                onClick={() => setFullScreenListOpen(false)}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
                Kapat
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="mx-auto max-w-5xl space-y-4">
              {chiefSchedules.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>Yüklü listeler:</span>
                  {chiefSchedules.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1 text-[var(--text-primary)]"
                    >
                      <strong>{c.periodLabel}</strong>
                      <button
                        type="button"
                        onClick={() => void deleteChiefSchedule(c.id)}
                        title="Listeyi sil"
                        className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {allSortedEntries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Henüz nöbetçi şef listesi yüklenmedi
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Aylık nöbetçi şef listenizin fotoğrafını yükleyebilir veya
                    gün gün manuel ekleyebilirsiniz.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFullScreenListOpen(false);
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    Aylık Şef Listesi Yükle
                  </button>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
                  <div className="grid grid-cols-12 border-b border-[var(--border-default)] bg-[var(--bg-subtle)]/60 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <div className="col-span-4 sm:col-span-3">Tarih</div>
                    <div className="col-span-4 sm:col-span-3">
                      Gündüz Şefi (8-20)
                    </div>
                    <div className="col-span-4 sm:col-span-3">
                      Gece Şefi (20-8)
                    </div>
                    <div className="hidden sm:block sm:col-span-3 text-right">
                      Benim Vardiyam
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--border-default)]">
                    {allSortedEntries.map(([dt, rawVal]) => {
                      const entry = normalizeChiefEntry(rawVal);
                      const dayChief = entry.day ?? entry.allDay ?? "—";
                      const nightChief = entry.night ?? entry.allDay ?? "—";
                      const { dateStr, weekday } = formatDayFullTr(dt);
                      const isToday = dt === todayIso;
                      const myCode = normalizeShiftCode(
                        myShiftsByDate[dt] ?? ""
                      );
                      const myMeta = getShiftDisplayMeta(myCode);

                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => openManualForDate(dt)}
                          className={`grid w-full grid-cols-12 items-center gap-2 px-4 py-3 text-left text-xs transition-colors hover:bg-[var(--bg-page)] cursor-pointer ${
                            isToday
                              ? "bg-[var(--accent-soft)]/35 ring-1 ring-inset ring-[var(--accent)]"
                              : ""
                          }`}
                        >
                          <div className="col-span-4 sm:col-span-3">
                            <p className="font-bold text-[var(--text-primary)]">
                              {dateStr}
                              {isToday && (
                                <span className="ml-1.5 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[9px] text-white">
                                  BUGÜN
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {weekday}
                            </p>
                          </div>

                          <div
                            className={`col-span-4 sm:col-span-3 font-semibold ${
                              myCode === "8-20" || myCode === "8-17"
                                ? "text-sky-700 dark:text-sky-300"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {dayChief}
                          </div>

                          <div
                            className={`col-span-4 sm:col-span-3 font-semibold ${
                              myCode === "20-8"
                                ? "text-indigo-700 dark:text-indigo-300"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {nightChief}
                          </div>

                          <div className="hidden sm:flex sm:col-span-3 justify-end">
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                                myMeta.kind === "day"
                                  ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                  : myMeta.kind === "night"
                                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                    : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                              }`}
                            >
                              {myCode || "İstirahat"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Aylık Fotoğraf Yükleme Modalı (iPhone/Android uyumlu) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Aylık Nöbetçi Şef Listesi Yükle
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Dönem Ayı (Yıl-Ay)
              </label>
              <input
                type="month"
                value={yearMonth}
                onChange={(e) => setYearMonth(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>

            <p className="text-xs text-[var(--text-secondary)]">
              Aylık nöbetçi şef çizelgesinin fotoğrafını seçin. Sistem hem{" "}
              <strong>Gündüz (8-20)</strong> hem{" "}
              <strong>Gece (20-8)</strong> şeflerini okuyup sizin vardiyanızla
              otomatik eşleştirir.
            </p>

            <div className="relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-6 text-center hover:border-[var(--accent)]">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                disabled={parsing}
                onChange={handlePhotoSelect}
                className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
              />
              {parsing ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Şef listesi okunuyor...
                  </span>
                </>
              ) : (
                <>
                  <Camera className="h-6 w-6 text-[var(--accent)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Nöbetçi Şef Listesi Fotoğrafı Seç
                  </span>
                </>
              )}
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {errorMsg}
              </p>
            )}

            {preview && (
              <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  {Object.keys(preview.entries).length} gün okundu (
                  {preview.periodLabel})
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                  {Object.entries(preview.entries)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .slice(0, 12)
                    .map(([dt, ch]) => (
                      <div key={dt} className="flex justify-between gap-2">
                        <span className="text-[var(--text-muted)]">
                          {formatDayTr(dt)}
                        </span>
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                          {formatChiefEntrySummary(ch)}
                        </span>
                      </div>
                    ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void saveChiefSchedule(preview);
                    setPreview(null);
                    setModalOpen(false);
                  }}
                  className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  Nöbetçi Şef Listesini Kaydet
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tek Gün Manuel Gündüz & Gece Şef Giriş Modalı */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void setDutyChiefForDate(manualDate, {
                day: manualDayChief,
                night: manualNightChief,
              });
              setManualOpen(false);
            }}
            className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Günün Nöbetçi Şeflerini Düzenle
              </h3>
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="date"
              value={manualDate}
              onChange={(e) => {
                const d = e.target.value;
                setManualDate(d);
                const ex = normalizeChiefEntry(mergedEntries[d]);
                setManualDayChief(ex.day ?? ex.allDay ?? "");
                setManualNightChief(ex.night ?? ex.allDay ?? "");
              }}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            />
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Gündüz Vardiyası Şefi (08:00–20:00)
              </label>
              <input
                type="text"
                value={manualDayChief}
                onChange={(e) => setManualDayChief(e.target.value)}
                placeholder="Gündüz şefi ad soyad"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Gece Vardiyası Şefi (20:00–08:00)
              </label>
              <input
                type="text"
                value={manualNightChief}
                onChange={(e) => setManualNightChief(e.target.value)}
                placeholder="Gece şefi ad soyad (aynıysa boş/aynı bırakın)"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              Kaydet
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
