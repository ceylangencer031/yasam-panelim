"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Clock,
  Moon,
  Sun,
  ShieldCheck,
  Upload,
  Maximize2,
  X,
  Plus,
  CheckCircle2,
  Briefcase,
  Palmtree,
  Coffee,
  Trash2,
  Camera,
  History,
  Loader2,
  FileSpreadsheet,
  UserCheck,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  calculateStaffSummaries,
  createBlankScheduleForPeriod,
  getChiefForShift,
  getShiftDisplayMeta,
  getShiftHours,
  normalizeShiftCode,
  SHIFT_CODE_OPTIONS,
  type ChiefEntryValue,
  type ShiftSchedule,
} from "@/modules/shifts/data";
import { parseShiftExcelFile } from "@/modules/shifts/excel-parser";
import { DutyChiefPanel } from "./duty-chief-panel";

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

function formatDayShortTr(iso: string): {
  dayNum: string;
  weekday: string;
  weekday2: string;
  monthShort: string;
  full: string;
} {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat("tr-TR", { weekday: "short" }).format(
    dt
  );
  const capW = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const monthShort = new Intl.DateTimeFormat("tr-TR", {
    month: "short",
  }).format(dt);
  const full = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    weekday: "long",
  }).format(dt);
  return {
    dayNum: String(d),
    weekday: capW,
    weekday2: capW.slice(0, 2),
    monthShort,
    full: full.charAt(0).toUpperCase() + full.slice(1),
  };
}

function shiftBadgeClass(kind: ReturnType<typeof getShiftDisplayMeta>["kind"]) {
  switch (kind) {
    case "day":
      return "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300";
    case "night":
      return "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300";
    case "mesai":
      return "border-teal-500/35 bg-teal-500/12 text-teal-700 dark:text-teal-300";
    case "leave":
      return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
    case "off":
      return "border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300";
  }
}

async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  const tryCanvas = (): Promise<{ base64: string; mimeType: string }> =>
    new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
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
            reject(new Error("Görsel işlenemedi."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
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

export function ShiftsHub() {
  const {
    shiftSchedules,
    shiftSettings,
    chiefSchedules,
    saveShiftSchedule,
    updateShiftCell,
    deleteShiftSchedule,
    updateShiftSettings,
  } = useAppData();

  const shiftPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const todayIso = useMemo(() => getTodayIstanbulIso(), []);
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  // Bugünü kapsayan dönemi varsayılan seç
  const defaultScheduleId = useMemo(
    () =>
      shiftSchedules.find((s) => s.dates.includes(todayIso))?.id ??
      shiftSchedules[0]?.id ??
      "",
    [shiftSchedules, todayIso]
  );

  const [selectedScheduleId, setSelectedScheduleId] =
    useState<string>(defaultScheduleId);
  const [activeTab, setActiveTab] = useState<"calendar" | "hours" | "archive">(
    "calendar"
  );
  const [calendarView, setCalendarView] = useState<"grid" | "list">("grid");
  const [fullScreenOpen, setFullScreenOpen] = useState(false);

  // Hücre düzenleme modalı
  const [editingCell, setEditingCell] = useState<{
    staffName: string;
    dateIso: string;
    currentCode: string;
  } | null>(null);
  const [expandedHoursStaff, setExpandedHoursStaff] = useState<string | null>(
    null
  );

  // Yeni çizelge yükleme / fotoğraf okuma / oluşturma modalı
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<"photo" | "excel" | "blank">(
    "photo"
  );
  const [startDateInput, setStartDateInput] = useState("2026-12-15");
  const [dayCountInput, setDayCountInput] = useState("31");
  const [titleInput, setTitleInput] = useState("");
  const [parsingPhoto, setParsingPhoto] = useState(false);
  const [previewSchedule, setPreviewSchedule] = useState<ShiftSchedule | null>(
    null
  );
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  // ESC tuşu ile tam ekran çizelgeyi kapat
  useEffect(() => {
    if (!fullScreenOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullScreenOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullScreenOpen]);

  const activeSchedule =
    shiftSchedules.find((s) => s.id === selectedScheduleId) ??
    shiftSchedules.find((s) => s.dates.includes(todayIso)) ??
    shiftSchedules[0];

  const isViewingPastPeriod = useMemo(() => {
    if (!activeSchedule) return false;
    const lastDate = activeSchedule.dates[activeSchedule.dates.length - 1];
    return Boolean(lastDate && lastDate < todayIso);
  }, [activeSchedule, todayIso]);

  const myRow = useMemo(() => {
    if (!activeSchedule) return null;
    const target = shiftSettings.myStaffName.toLocaleUpperCase("tr-TR");
    return (
      activeSchedule.staff.find(
        (p) => p.name.toLocaleUpperCase("tr-TR") === target
      ) ??
      activeSchedule.staff[0] ??
      null
    );
  }, [activeSchedule, shiftSettings.myStaffName]);

  const staffSummaries = useMemo(() => {
    if (!activeSchedule) return [];
    return calculateStaffSummaries(activeSchedule, shiftSettings);
  }, [activeSchedule, shiftSettings]);

  const mySummary = useMemo(
    () => staffSummaries.find((s) => s.name === myRow?.name) ?? null,
    [staffSummaries, myRow]
  );

  const todayShiftCode = myRow?.shifts[todayIso] ?? "";
  const tomorrowShiftCode = myRow?.shifts[tomorrowIso] ?? "";
  const todayMeta = getShiftDisplayMeta(todayShiftCode);
  const tomorrowMeta = getShiftDisplayMeta(tomorrowShiftCode);

  const mergedChiefEntries = useMemo(() => {
    const out: Record<string, ChiefEntryValue> = {};
    for (let i = chiefSchedules.length - 1; i >= 0; i--) {
      Object.assign(out, chiefSchedules[i].entries);
    }
    return out;
  }, [chiefSchedules]);

  const todayShiftChief = useMemo(
    () => getChiefForShift(mergedChiefEntries[todayIso], todayShiftCode),
    [mergedChiefEntries, todayIso, todayShiftCode]
  );

  const calendarLeadingEmptyDays = useMemo(() => {
    const first = activeSchedule?.dates[0];
    if (!first) return 0;
    const [y, m, d] = first.split("-").map(Number);
    const jsDay = new Date(y, m - 1, d).getDay(); // 0=Paz, 1=Pzt..6=Cmt
    return (jsDay + 6) % 7; // Pzt=0 .. Paz=6
  }, [activeSchedule]);

  const upcomingDuties = useMemo(() => {
    if (!activeSchedule || !myRow) return [];
    return activeSchedule.dates
      .filter((d) => d >= todayIso)
      .map((d) => ({
        dateIso: d,
        code: normalizeShiftCode(myRow.shifts[d] ?? ""),
      }))
      .filter(
        (x) =>
          x.code !== "" &&
          !["Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ"].includes(x.code)
      )
      .slice(0, 6);
  }, [activeSchedule, myRow, todayIso]);

  // Günlük Gündüz / Gece / Toplam personel kontrol satırları (Tam ekran çizelge için)
  const dailyHeadcounts = useMemo(() => {
    if (!activeSchedule) return [];
    return activeSchedule.dates.map((dateIso) => {
      let dayCnt = 0;
      let nightCnt = 0;
      for (const p of activeSchedule.staff) {
        const c = normalizeShiftCode(p.shifts[dateIso] ?? "");
        if (c === "8-20" || c === "8-17") dayCnt += 1;
        else if (c === "20-8") nightCnt += 1;
      }
      return { dateIso, dayCnt, nightCnt, total: dayCnt + nightCnt };
    });
  }, [activeSchedule]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setUploadSuccess("");
    setPreviewSchedule(null);
    setParsingPhoto(true);

    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      const res = await fetch("/api/shifts/parse-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          startDate: startDateInput,
          title: titleInput,
        }),
      });
      const data = (await res.json()) as {
        schedule?: ShiftSchedule;
        error?: string;
      };
      if (!res.ok || !data.schedule) {
        setUploadError(
          data.error ?? "Fotoğraf okunamadı. Daha net bir fotoğraf deneyin."
        );
      } else {
        setPreviewSchedule(data.schedule);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Fotoğraf yüklenirken hata oluştu."
      );
    } finally {
      setParsingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleConfirmPreview() {
    if (!previewSchedule) return;
    await saveShiftSchedule(previewSchedule);
    setSelectedScheduleId(previewSchedule.id);
    setPreviewSchedule(null);
    setUploadSuccess("Yeni çizelge kaydedildi! Önceki çizelgeler arşivde saklandı.");
    setTimeout(() => {
      setUploadOpen(false);
      setUploadSuccess("");
      setTitleInput("");
    }, 900);
  }

  async function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setUploadSuccess("");

    const parsed = await parseShiftExcelFile(file, startDateInput, titleInput);
    if (!parsed.ok) {
      setUploadError(parsed.error);
      e.target.value = "";
      return;
    }

    await saveShiftSchedule(parsed.schedule);
    setSelectedScheduleId(parsed.schedule.id);
    setUploadSuccess(
      `${parsed.schedule.staff.length} personel ve ${parsed.schedule.dates.length} gün başarıyla yüklendi!`
    );
    setTimeout(() => {
      setUploadOpen(false);
      setUploadSuccess("");
      setTitleInput("");
    }, 800);
    e.target.value = "";
  }

  async function handleCreateBlank(e: React.FormEvent) {
    e.preventDefault();
    const staffNames = activeSchedule?.staff.map((s) => s.name) ?? [
      "CEYLAN GENCER",
    ];
    const created = createBlankScheduleForPeriod(
      startDateInput,
      Number(dayCountInput) || 30,
      staffNames,
      titleInput
    );
    await saveShiftSchedule(created);
    setSelectedScheduleId(created.id);
    setUploadOpen(false);
    setTitleInput("");
  }

  if (!activeSchedule) return null;

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Çizelge Seçici / Tam Ekran / Yeni Liste Yükle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Özel Güvenlik Nöbet Çizelgesi
            </h1>
            {isViewingPastPeriod && (
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Geçmiş Dönem
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {activeSchedule.institution} · {activeSchedule.periodLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeSchedule.id}
            onChange={(e) => setSelectedScheduleId(e.target.value)}
            aria-label="Dönem seç"
            className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            {shiftSchedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.periodLabel}
              </option>
            ))}
          </select>

          <button
            id="btn-fullscreen-roster"
            type="button"
            onClick={() => setFullScreenOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5 text-[var(--accent)]" />
            Tam Çizelge (Tam Ekran)
          </button>

          <button
            id="btn-upload-shift-schedule"
            type="button"
            onClick={() => {
              setUploadError("");
              setUploadSuccess("");
              setPreviewSchedule(null);
              setUploadOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5" />
            Fotoğraf / Liste Yükle
          </button>
        </div>
      </div>

      {/* BUGÜN & YARIN & ÖZET HERO KARTI */}
      {myRow && (
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)] pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--accent)]" />
              <div>
                <p className="text-xs text-[var(--text-muted)]">
                  Seçili Personel
                </p>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {myRow.name}
                </p>
              </div>
            </div>

            <select
              value={myRow.name}
              onChange={(e) =>
                void updateShiftSettings({ myStaffName: e.target.value })
              }
              aria-label="Personel seç"
              className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
            >
              {activeSchedule.staff.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div
              className={`rounded-xl border p-4 ${shiftBadgeClass(todayMeta.kind)}`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                Bugün · {formatDayShortTr(todayIso).dayNum}{" "}
                {formatDayShortTr(todayIso).monthShort}{" "}
                {formatDayShortTr(todayIso).weekday}
              </p>
              <div className="mt-2 flex items-center gap-2">
                {todayMeta.kind === "day" && <Sun className="h-5 w-5" />}
                {todayMeta.kind === "night" && <Moon className="h-5 w-5" />}
                {todayMeta.kind === "mesai" && <Briefcase className="h-5 w-5" />}
                {todayMeta.kind === "leave" && <Palmtree className="h-5 w-5" />}
                {todayMeta.kind === "off" && <Coffee className="h-5 w-5" />}
                <p className="text-base font-bold">{todayMeta.label}</p>
              </div>
              {getShiftHours(todayShiftCode, shiftSettings) > 0 && (
                <p className="mt-1 text-xs opacity-85">
                  Süre: {getShiftHours(todayShiftCode, shiftSettings)} saat
                </p>
              )}
              {todayShiftChief.chiefName && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-black/10 px-2 py-1 text-xs font-semibold dark:bg-white/10">
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {todayShiftChief.matchedMyShift
                      ? "Aynı Vardiyadaki Şef:"
                      : "Günün Şefi:"}{" "}
                    {todayShiftChief.chiefName}
                  </span>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Yarın · {formatDayShortTr(tomorrowIso).dayNum}{" "}
                {formatDayShortTr(tomorrowIso).monthShort}{" "}
                {formatDayShortTr(tomorrowIso).weekday}
              </p>
              <p className="mt-2 text-base font-bold text-[var(--text-primary)]">
                {tomorrowMeta.label}
              </p>
              {upcomingDuties.length > 0 && (
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Gideceğiniz ilk nöbet:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {formatDayShortTr(upcomingDuties[0].dateIso).dayNum}{" "}
                    {formatDayShortTr(upcomingDuties[0].dateIso).monthShort} (
                    {upcomingDuties[0].code})
                  </strong>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Dönem Toplam Nöbetim
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {mySummary?.totalHoursWithLeave ?? 0}{" "}
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  saat
                </span>
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {mySummary?.dayCount ?? 0} Gündüz · {mySummary?.nightCount ?? 0}{" "}
                Gece
                {(mySummary?.mesaiCount ?? 0) > 0
                  ? ` · ${mySummary?.mesaiCount} Mesai`
                  : ""}
                {(mySummary?.leaveDays ?? 0) > 0
                  ? ` · ${mySummary?.leaveDays} Gün İzin`
                  : ""}
              </p>
            </div>
          </div>

          {upcomingDuties.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sıradaki Nöbetlerim
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {upcomingDuties.map((u) => {
                  const d = formatDayShortTr(u.dateIso);
                  const m = getShiftDisplayMeta(u.code);
                  return (
                    <div
                      key={u.dateIso}
                      className={`min-w-28 shrink-0 rounded-xl border px-3 py-2 text-xs ${shiftBadgeClass(m.kind)}`}
                    >
                      <p className="font-semibold">
                        {d.dayNum} {d.monthShort} {d.weekday}
                      </p>
                      <p className="mt-0.5 font-mono font-bold">{u.code}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* NÖBETÇİ ŞEF PANELİ (BUGÜNÜN VARDİYASINDAKİ NÖBETÇİ ŞEF & TAM EKRAN LİSTE) */}
      <DutyChiefPanel
        todayShiftCode={todayShiftCode}
        tomorrowShiftCode={tomorrowShiftCode}
        myShiftsByDate={myRow?.shifts ?? {}}
      />

      {/* SEKMELER: TAKVİMİM | AYLIK SAAT HESABI | TAM ÇİZELGE (TAM EKRAN) | GEÇMİŞ ARŞİV */}
      <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
        <button
          type="button"
          onClick={() => setActiveTab("calendar")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "calendar"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Nöbet Takvimim
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("hours")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "hours"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Aylık Saat Hesabı ({activeSchedule.staff.length})
        </button>
        <button
          type="button"
          onClick={() => setFullScreenOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5 text-[var(--accent)]" />
          Tam Çizelge
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("archive")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
            activeTab === "archive"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--text-secondary)]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Geçmiş Çizelgeler ({shiftSchedules.length})
        </button>
      </div>

      {/* ================== SEKME 1: BENİM NÖBET TAKVİMİM (ANLAŞILIR PZT-PAZ + LİSTE) ================== */}
      {activeTab === "calendar" && myRow && (
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                {myRow.name} · Nöbet Takvimi
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Herhangi bir güne dokunarak vardiya değişikliği yapabilirsiniz
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCalendarView("grid")}
                className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  calendarView === "grid"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Takvim (Pzt–Paz)
              </button>
              <button
                type="button"
                onClick={() => setCalendarView("list")}
                className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${
                  calendarView === "list"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Gün Gün Liste
              </button>
            </div>
          </div>

          {/* Renk Açıklaması */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/35 bg-sky-500/12 px-2.5 py-0.5 font-semibold text-sky-700 dark:text-sky-300">
              <Sun className="h-3 w-3" /> Gündüz (08:00–20:00)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 font-semibold text-indigo-700 dark:text-indigo-300">
              <Moon className="h-3 w-3" /> Gece (20:00–08:00)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/8 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <Coffee className="h-3 w-3" /> İstirahat
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
              <Palmtree className="h-3 w-3" /> İzin / Rapor
            </span>
          </div>

          {calendarView === "grid" ? (
            <div className="space-y-1.5">
              {/* Haftanın Günleri Başlığı (Pzt - Paz) */}
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((w) => (
                  <div key={w} className="py-1">
                    {w}
                  </div>
                ))}
              </div>

              {/* Takvim Hücreleri */}
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: calendarLeadingEmptyDays }).map((_, i) => (
                  <div
                    key={`empty_${i}`}
                    className="rounded-xl border border-dashed border-[var(--border-default)]/40 bg-[var(--bg-page)]/30"
                  />
                ))}

                {activeSchedule.dates.map((dateIso) => {
                  const d = formatDayShortTr(dateIso);
                  const code = normalizeShiftCode(myRow.shifts[dateIso] ?? "");
                  const meta = getShiftDisplayMeta(code);
                  const isToday = dateIso === todayIso;
                  const isPast = dateIso < todayIso;

                  return (
                    <button
                      key={dateIso}
                      type="button"
                      onClick={() =>
                        setEditingCell({
                          staffName: myRow.name,
                          dateIso,
                          currentCode: code,
                        })
                      }
                      className={`flex min-h-[76px] sm:min-h-[88px] flex-col justify-between rounded-xl border p-1.5 sm:p-2.5 text-left transition-all hover:scale-[1.02] cursor-pointer ${shiftBadgeClass(meta.kind)} ${
                        isToday
                          ? "ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--bg-surface)]"
                          : isPast
                            ? "opacity-65"
                            : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-0.5">
                        <span className="text-[11px] sm:text-xs font-bold leading-none">
                          {d.dayNum}
                          <span className="hidden sm:inline font-medium opacity-75">
                            {" "}
                            {d.monthShort}
                          </span>
                        </span>
                        {isToday && (
                          <span className="rounded bg-[var(--accent)] px-1 py-0.5 text-[8px] font-bold text-white">
                            BUGÜN
                          </span>
                        )}
                      </div>

                      <div className="mt-1 space-y-0.5">
                        <div className="flex items-center gap-1">
                          {meta.kind === "day" && (
                            <Sun className="h-3 w-3 shrink-0" />
                          )}
                          {meta.kind === "night" && (
                            <Moon className="h-3 w-3 shrink-0" />
                          )}
                          {meta.kind === "mesai" && (
                            <Briefcase className="h-3 w-3 shrink-0" />
                          )}
                          {meta.kind === "leave" && (
                            <Palmtree className="h-3 w-3 shrink-0" />
                          )}
                          {meta.kind === "off" && (
                            <Coffee className="h-3 w-3 shrink-0 opacity-70" />
                          )}
                          <span className="truncate font-mono text-[11px] sm:text-xs font-bold">
                            {meta.kind === "day"
                              ? "Gündüz"
                              : meta.kind === "night"
                                ? "Gece"
                                : meta.kind === "off"
                                  ? "Boş"
                                  : code}
                          </span>
                        </div>
                        <p className="hidden sm:block truncate text-[10px] opacity-80">
                          {meta.kind === "day"
                            ? "08:00–20:00"
                            : meta.kind === "night"
                              ? "20:00–08:00"
                              : meta.kind === "mesai"
                                ? "08:00–17:00"
                                : meta.kind === "off"
                                  ? "İstirahat"
                                  : meta.label}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Gün Gün Liste Görünümü */
            <div className="divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] overflow-hidden">
              {activeSchedule.dates.map((dateIso) => {
                const d = formatDayShortTr(dateIso);
                const code = normalizeShiftCode(myRow.shifts[dateIso] ?? "");
                const meta = getShiftDisplayMeta(code);
                const isToday = dateIso === todayIso;
                const isPast = dateIso < todayIso;
                const dayChiefMatch = getChiefForShift(
                  mergedChiefEntries[dateIso],
                  code
                );

                return (
                  <button
                    key={dateIso}
                    type="button"
                    onClick={() =>
                      setEditingCell({
                        staffName: myRow.name,
                        dateIso,
                        currentCode: code,
                      })
                    }
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--bg-page)] cursor-pointer ${
                      isToday
                        ? "bg-[var(--accent-soft)]/30"
                        : isPast
                          ? "opacity-65"
                          : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {d.full}
                        {isToday && (
                          <span className="ml-2 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                            BUGÜN
                          </span>
                        )}
                      </p>
                      {dayChiefMatch.chiefName && (
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {dayChiefMatch.matchedMyShift
                            ? "Vardiya Şefi:"
                            : "Nöbetçi Şef:"}{" "}
                          <strong className="text-[var(--text-secondary)]">
                            {dayChiefMatch.chiefName}
                          </strong>
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${shiftBadgeClass(meta.kind)}`}
                    >
                      {meta.kind === "day" && <Sun className="h-3.5 w-3.5" />}
                      {meta.kind === "night" && (
                        <Moon className="h-3.5 w-3.5" />
                      )}
                      {meta.kind === "leave" && (
                        <Palmtree className="h-3.5 w-3.5" />
                      )}
                      {meta.kind === "off" && <Coffee className="h-3.5 w-3.5" />}
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================== SEKME 2: TÜM PERSONEL AYLIK SAAT HESABI ================== */}
      {activeTab === "hours" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">
                8-17 Mesai Süresi:
              </span>
              <select
                value={shiftSettings.hours8to17}
                onChange={(e) =>
                  void updateShiftSettings({
                    hours8to17: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-1 font-semibold text-[var(--text-primary)]"
              >
                <option value={8}>8 Saat (1s öğle arası hariç)</option>
                <option value={9}>9 Saat (tam süre)</option>
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">
                Yıllık İzin (Yİ):
              </span>
              <select
                value={shiftSettings.hoursAnnualLeave}
                onChange={(e) =>
                  void updateShiftSettings({
                    hoursAnnualLeave: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-1 font-semibold text-[var(--text-primary)]"
              >
                <option value={0}>0 Saat (Sadece fiili nöbet)</option>
                <option value={8}>Günlük 8 Saat Say</option>
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span className="text-[var(--text-secondary)]">
                Aylık Hedef Saat:
              </span>
              <input
                type="number"
                min={80}
                max={300}
                value={shiftSettings.monthlyTargetHours}
                onChange={(e) =>
                  void updateShiftSettings({
                    monthlyTargetHours: Math.max(
                      Number(e.target.value) || 180,
                      1
                    ),
                  })
                }
                className="w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] px-2 py-1 text-center font-mono font-semibold text-[var(--text-primary)] tabular-nums"
              />
            </label>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Hangi günlerin sayıldığını görmek veya çizelgede yanlış okunan bir
            günü (ör. 8-17 mesai) tek tıkla düzeltmek/temizlemek için personel
            satırına dokunun.
          </p>

          <div className="overflow-x-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[var(--border-default)] bg-[var(--bg-page)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Personel</th>
                  <th className="px-3 py-3 text-center">8-20 Gündüz</th>
                  <th className="px-3 py-3 text-center">20-8 Gece</th>
                  <th className="px-3 py-3 text-center">8-17 Mesai</th>
                  <th className="px-3 py-3 text-center">İzin (Yİ vb.)</th>
                  <th className="px-4 py-3 text-right">Toplam Saat</th>
                  <th className="px-4 py-3 text-right">Fazla Mesai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {staffSummaries.map((row) => {
                  const isMe = row.name === myRow?.name;
                  const isExpanded = expandedHoursStaff === row.name;
                  const staffRecord = activeSchedule.staff.find(
                    (s) => s.name === row.name
                  );

                  const formulaParts: string[] = [];
                  if (row.dayCount > 0) formulaParts.push(`${row.dayCount}×12`);
                  if (row.nightCount > 0)
                    formulaParts.push(`${row.nightCount}×12`);
                  if (row.mesaiCount > 0)
                    formulaParts.push(
                      `${row.mesaiCount}×${shiftSettings.hours8to17}`
                    );
                  if (row.leaveDays > 0 && shiftSettings.hoursAnnualLeave > 0) {
                    const yiCount = row.leaveDates.filter(
                      (d) =>
                        normalizeShiftCode(staffRecord?.shifts[d] ?? "") === "Yİ"
                    ).length;
                    if (yiCount > 0) {
                      formulaParts.push(
                        `${yiCount}×${shiftSettings.hoursAnnualLeave}(Yİ)`
                      );
                    }
                  }

                  const handleClearMesai = async () => {
                    if (!staffRecord) return;
                    const updatedSchedule: ShiftSchedule = {
                      ...activeSchedule,
                      updatedAt: new Date().toISOString(),
                      staff: activeSchedule.staff.map((st) => {
                        if (st.name !== row.name) return st;
                        const nextShifts = { ...st.shifts };
                        for (const dt of row.mesaiDates) {
                          delete nextShifts[dt];
                        }
                        return { ...st, shifts: nextShifts };
                      }),
                    };
                    await saveShiftSchedule(updatedSchedule);
                  };

                  return (
                    <Fragment key={row.name}>
                      <tr
                        onClick={() =>
                          setExpandedHoursStaff(isExpanded ? null : row.name)
                        }
                        className={`cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]/60 ${
                          isMe ? "bg-[var(--accent-soft)]/45" : ""
                        }`}
                      >
                        <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">
                          <span className="inline-flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            )}
                            <span>{row.name}</span>
                            {isMe && (
                              <span className="ml-1 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Ben
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums">
                          {row.dayCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums">
                          {row.nightCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums">
                          {row.mesaiCount > 0 ? (
                            <span className="rounded-md bg-teal-500/15 px-2 py-0.5 font-semibold text-teal-700 dark:text-teal-300">
                              {row.mesaiCount}
                            </span>
                          ) : (
                            "0"
                          )}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-[var(--text-muted)]">
                          {row.leaveDays > 0 ? `${row.leaveDays} gün` : "–"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <div className="text-base font-bold text-[var(--text-primary)]">
                            {row.totalHoursWithLeave} saat
                          </div>
                          {formulaParts.length > 0 && (
                            <div className="text-[10px] font-normal text-[var(--text-muted)]">
                              {formulaParts.join(" + ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                          {row.overtimeHours > 0 ? (
                            <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                              +{row.overtimeHours} saat
                            </span>
                          ) : (
                            <span className="text-[var(--text-muted)]">–</span>
                          )}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-[var(--bg-page)]/70">
                          <td colSpan={7} className="px-4 py-3.5">
                            <div className="space-y-3 text-xs">
                              {row.mesaiDates.length > 0 && (
                                <div className="rounded-xl border border-teal-500/30 bg-teal-500/8 p-3 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-teal-800 dark:text-teal-300">
                                      8-17 Mesai sayılan günler (
                                      {row.mesaiDates.length} gün ×{" "}
                                      {shiftSettings.hours8to17}s ={" "}
                                      {row.mesaiDates.length *
                                        shiftSettings.hours8to17}{" "}
                                      saat)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleClearMesai();
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-500/20 dark:text-red-300 cursor-pointer"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      Tüm 8-17&apos;leri Temizle (
                                      {row.mesaiDates.length})
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {row.mesaiDates.map((d) => {
                                      const f = formatDayShortTr(d);
                                      return (
                                        <button
                                          key={d}
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingCell({
                                              staffName: row.name,
                                              dateIso: d,
                                              currentCode:
                                                staffRecord?.shifts[d] ?? "8-17",
                                            });
                                          }}
                                          className="rounded-lg border border-teal-500/40 bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                                          title="Bu günü düzenlemek için tıklayın"
                                        >
                                          {f.dayNum} {f.monthShort} ({f.weekday2})
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              <div className="grid gap-2.5 sm:grid-cols-2">
                                {row.dayDates.length > 0 && (
                                  <div className="space-y-1.5">
                                    <p className="font-semibold text-sky-700 dark:text-sky-300">
                                      8-20 Gündüz ({row.dayDates.length} gün ·{" "}
                                      {row.dayDates.length * 12} saat)
                                    </p>
                                    <div className="flex flex-wrap gap-1">
                                      {row.dayDates.map((d) => {
                                        const f = formatDayShortTr(d);
                                        return (
                                          <button
                                            key={d}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingCell({
                                                staffName: row.name,
                                                dateIso: d,
                                                currentCode:
                                                  staffRecord?.shifts[d] ??
                                                  "8-20",
                                              });
                                            }}
                                            className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-800 hover:border-sky-500 dark:text-sky-200 cursor-pointer"
                                          >
                                            {f.dayNum} {f.monthShort}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {row.nightDates.length > 0 && (
                                  <div className="space-y-1.5">
                                    <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                                      20-8 Gece ({row.nightDates.length} gün ·{" "}
                                      {row.nightDates.length * 12} saat)
                                    </p>
                                    <div className="flex flex-wrap gap-1">
                                      {row.nightDates.map((d) => {
                                        const f = formatDayShortTr(d);
                                        return (
                                          <button
                                            key={d}
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setEditingCell({
                                                staffName: row.name,
                                                dateIso: d,
                                                currentCode:
                                                  staffRecord?.shifts[d] ??
                                                  "20-8",
                                              });
                                            }}
                                            className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-800 hover:border-indigo-500 dark:text-indigo-200 cursor-pointer"
                                          >
                                            {f.dayNum} {f.monthShort}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ================== SEKME 3: GEÇMİŞ NÖBET ÇİZELGELERİ ARŞİVİ ================== */}
      {activeTab === "archive" && (
        <section className="space-y-3">
          <p className="text-xs text-[var(--text-muted)]">
            Yüklediğiniz her aylık nöbet çizelgesi burada arşivlenir. İstediğiniz
            zaman geçmiş dönemleri açıp nöbet günlerinizi ve tüm personelin o
            ayki saatlerini kontrol edebilirsiniz.
          </p>

          <div className="space-y-2.5">
            {shiftSchedules.map((sch) => {
              const sums = calculateStaffSummaries(sch, shiftSettings);
              const target = shiftSettings.myStaffName.toLocaleUpperCase("tr-TR");
              const myPeriodSum =
                sums.find((x) => x.name.toLocaleUpperCase("tr-TR") === target) ??
                sums[0];
              const isCurrent = sch.dates.includes(todayIso);
              const isSelected = sch.id === activeSchedule.id;

              return (
                <div
                  key={sch.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-[var(--bg-surface)] p-4 ${
                    isSelected
                      ? "border-[var(--accent)]"
                      : "border-[var(--border-default)]"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {sch.periodLabel}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isCurrent
                            ? "bg-emerald-500/15 text-[var(--success)]"
                            : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                        }`}
                      >
                        {isCurrent ? "Aktif Dönem" : "Arşiv"}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {sch.institution} · {sch.staff.length} personel ·{" "}
                      {sch.dates.length} gün
                      {myPeriodSum && (
                        <>
                          {" "}
                          · <strong>{myPeriodSum.name}:</strong>{" "}
                          {myPeriodSum.totalHoursWithLeave} saat
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedScheduleId(sch.id);
                        setActiveTab("calendar");
                      }}
                      className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      İncele
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedScheduleId(sch.id);
                        setFullScreenOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3" />
                      Tam Ekran
                    </button>
                    {shiftSchedules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void deleteShiftSchedule(sch.id)}
                        title="Dönemi Sil"
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================== TAM EKRAN (KAYDIRMASIZ) TAM ÇİZELGE ================== */}
      {fullScreenOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-surface)]">
          {/* Tam Ekran Üst Çubuk */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-page)] px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {activeSchedule.institution} — {activeSchedule.periodLabel}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Kaydırmasız Tam Ekran Görünüm · Düzenlemek için herhangi bir
                hücreye tıklayın (Kapat: ESC)
              </p>
            </div>

            <div className="flex items-center gap-2">
              {shiftSchedules.length > 1 && (
                <select
                  value={activeSchedule.id}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium"
                >
                  {shiftSchedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.periodLabel}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setFullScreenOpen(false)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
                Kapat
              </button>
            </div>
          </div>

          {/* Tam Ekran Sığdırılmış Tablo (Yatay Kaydırma Yok!) */}
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-2 sm:p-4">
            <div className="w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-sm">
              <table className="w-full table-fixed border-collapse text-center">
                <thead>
                  <tr className="border-b border-[var(--border-strong)] bg-[var(--text-primary)] text-[var(--bg-surface)]">
                    <th className="w-[12%] min-w-20 border-r border-[var(--border-default)]/30 px-1.5 py-2 text-left text-[9px] font-bold sm:text-[11px]">
                      ADI SOYADI
                    </th>
                    {activeSchedule.dates.map((dateIso) => {
                      const d = formatDayShortTr(dateIso);
                      const isToday = dateIso === todayIso;
                      return (
                        <th
                          key={`fs_h_${dateIso}`}
                          className={`border-r border-[var(--border-default)]/20 px-0.5 py-1.5 leading-tight ${
                            isToday ? "bg-[var(--accent)] text-white" : ""
                          }`}
                        >
                          <div className="font-mono text-[9px] font-bold sm:text-[11px]">
                            {d.dayNum}
                          </div>
                          <div className="text-[7px] opacity-85 sm:text-[9px]">
                            {d.weekday2}
                          </div>
                        </th>
                      );
                    })}
                    <th className="w-[5.5%] px-1 py-1.5 text-[8px] font-bold sm:text-[10px]">
                      SAAT
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {activeSchedule.staff.map((person) => {
                    const sum = staffSummaries.find(
                      (s) => s.name === person.name
                    );
                    const isMe = person.name === myRow?.name;
                    return (
                      <tr
                        key={`fs_r_${person.name}`}
                        className={isMe ? "bg-[var(--accent-soft)]/35" : ""}
                      >
                        <td className="truncate border-r border-[var(--border-default)] px-1.5 py-2.5 text-left text-[9px] font-bold text-[var(--text-primary)] sm:text-[11px]">
                          {person.name}
                        </td>
                        {activeSchedule.dates.map((dateIso) => {
                          const code = normalizeShiftCode(
                            person.shifts[dateIso] ?? ""
                          );
                          const meta = getShiftDisplayMeta(code);
                          const isToday = dateIso === todayIso;
                          return (
                            <td
                              key={`fs_c_${person.name}_${dateIso}`}
                              onClick={() =>
                                setEditingCell({
                                  staffName: person.name,
                                  dateIso,
                                  currentCode: code,
                                })
                              }
                              className={`border-r border-[var(--border-default)] px-0 py-2 font-mono text-[8px] font-bold tracking-tighter cursor-pointer hover:opacity-80 sm:text-[10px] ${
                                code
                                  ? shiftBadgeClass(meta.kind)
                                  : "text-[var(--text-muted)]/40"
                              } ${isToday ? "ring-1 ring-inset ring-[var(--accent)]" : ""}`}
                            >
                              {code || "·"}
                            </td>
                          );
                        })}
                        <td className="bg-[var(--bg-page)] px-1 py-2 font-mono text-[9px] font-bold text-[var(--text-primary)] sm:text-[11px]">
                          {sum?.totalHoursWithLeave ?? 0}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Alt Kontrol Satırları: Gündüz / Gece / Toplam */}
                  <tr className="border-t-2 border-[var(--border-strong)] bg-[var(--bg-page)] text-[8px] font-semibold text-[var(--text-secondary)] sm:text-[10px]">
                    <td className="truncate border-r border-[var(--border-default)] px-1.5 py-1.5 text-left">
                      GÜNDÜZ GELEN
                    </td>
                    {dailyHeadcounts.map((c) => (
                      <td
                        key={`fs_d_${c.dateIso}`}
                        className="border-r border-[var(--border-default)] py-1.5 font-mono"
                      >
                        {c.dayCnt}
                      </td>
                    ))}
                    <td className="py-1.5">–</td>
                  </tr>
                  <tr className="bg-[var(--bg-page)] text-[8px] font-semibold text-[var(--text-secondary)] sm:text-[10px]">
                    <td className="truncate border-r border-[var(--border-default)] px-1.5 py-1.5 text-left">
                      GECE GELEN
                    </td>
                    {dailyHeadcounts.map((c) => (
                      <td
                        key={`fs_n_${c.dateIso}`}
                        className="border-r border-[var(--border-default)] py-1.5 font-mono"
                      >
                        {c.nightCnt}
                      </td>
                    ))}
                    <td className="py-1.5">–</td>
                  </tr>
                  <tr className="bg-[var(--bg-subtle)] text-[8px] font-bold text-[var(--text-primary)] sm:text-[10px]">
                    <td className="truncate border-r border-[var(--border-default)] px-1.5 py-1.5 text-left">
                      TOPLAM GELEN
                    </td>
                    {dailyHeadcounts.map((c) => (
                      <td
                        key={`fs_t_${c.dateIso}`}
                        className="border-r border-[var(--border-default)] py-1.5 font-mono"
                      >
                        {c.total}
                      </td>
                    ))}
                    <td className="py-1.5">–</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>
                Kısaltmalar: 8-20 Gündüz (12s) · 20-8 Gece (12s) · 8-17 Mesai (
                {shiftSettings.hours8to17}s) · Yİ Yıllık İzin · R+ Rapor · Mİ
                Mazeret İzni
              </span>
              <span className="sm:hidden">
                Telefonunuzu yatay çevirirseniz daha geniş görünür.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* HÜCRE DÜZENLEME MODALI */}
      {editingCell && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {editingCell.staffName}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDayShortTr(editingCell.dateIso).full}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SHIFT_CODE_OPTIONS.map((opt) => {
                const active = editingCell.currentCode === opt.code;
                return (
                  <button
                    key={opt.code || "empty"}
                    type="button"
                    onClick={() => {
                      void updateShiftCell(
                        activeSchedule.id,
                        editingCell.staffName,
                        editingCell.dateIso,
                        opt.code
                      );
                      setEditingCell(null);
                    }}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold cursor-pointer ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                        : "border-[var(--border-default)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* YENİ NÖBET LİSTESİ YÜKLEME MODALI (FOTOĞRAF / EXCEL / BOŞ DÖNEM) */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Yeni Nöbet Çizelgesi Ekle
              </h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => {
                  setUploadMode("photo");
                  setUploadError("");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  uploadMode === "photo"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                Fotoğraf
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode("excel");
                  setUploadError("");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  uploadMode === "excel"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadMode("blank");
                  setUploadError("");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  uploadMode === "blank"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                Manuel
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Dönem Başlangıç Tarihi (ör. ayın 15&apos;i)
                </label>
                <input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Dönem Adı (İsteğe bağlı)
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Örn. 15 Aralık 2026 – 14 Ocak 2027"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </div>

              {uploadMode === "photo" && (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Yeni ayın nöbet çizelgesi fotoğrafını (PNG / JPG) seçin;
                    sistem personelleri, günleri ve saatleri otomatik okuyup
                    önizleme gösterecektir. Eski çizelgeleriniz arşivde saklanır.
                  </p>

                  {!previewSchedule ? (
                    <div className="relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-6 text-center hover:border-[var(--accent)]">
                      <input
                        ref={shiftPhotoInputRef}
                        type="file"
                        accept="image/*"
                        disabled={parsingPhoto}
                        onChange={handlePhotoUpload}
                        className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
                      />
                      {parsingPhoto ? (
                        <>
                          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            Fotoğraf okunuyor ve nöbetler ayrıştırılıyor...
                          </span>
                        </>
                      ) : (
                        <>
                          <Camera className="h-6 w-6 text-[var(--accent)]" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            Çizelge Fotoğrafı Seç (JPG / PNG)
                          </span>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-xl border border-emerald-500/40 bg-emerald-500/8 p-3.5">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        Fotoğraf Okundu — Önizleme ({previewSchedule.periodLabel})
                      </p>
                      <div className="divide-y divide-[var(--border-default)] rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs">
                        {calculateStaffSummaries(
                          previewSchedule,
                          shiftSettings
                        ).map((s) => (
                          <div
                            key={s.name}
                            className="flex items-center justify-between px-3 py-2"
                          >
                            <span className="font-semibold text-[var(--text-primary)]">
                              {s.name}
                            </span>
                            <span className="font-mono text-[var(--text-secondary)]">
                              {s.dayCount}G / {s.nightCount}N ·{" "}
                              <strong>{s.totalHoursWithLeave}s</strong>
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewSchedule(null)}
                          className="flex-1 rounded-xl border border-[var(--border-default)] py-2 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                        >
                          Vazgeç
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConfirmPreview()}
                          className="flex-1 rounded-xl bg-[var(--accent)] py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          Onayla ve Kaydet
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {uploadMode === "excel" && (
                <div className="space-y-2.5">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Kurumunuzun <strong>.xlsx, .xls veya .csv</strong> nöbet
                    listesini seçin; tüm personeller ve saatler otomatik aktarılır.
                  </p>
                  <label className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] p-6 text-center hover:border-[var(--accent)]">
                    <Upload className="h-6 w-6 text-[var(--accent)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Excel veya CSV Dosyası Seç
                    </span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {uploadMode === "blank" && (
                <form onSubmit={handleCreateBlank} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--text-muted)]">
                      Kaç Günlük Dönem? (28–31)
                    </label>
                    <input
                      type="number"
                      min={7}
                      max={31}
                      value={dayCountInput}
                      onChange={(e) => setDayCountInput(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Dönemi Oluştur
                  </button>
                </form>
              )}

              {uploadError && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                  {uploadError}
                </p>
              )}
              {uploadSuccess && (
                <p className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {uploadSuccess}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
