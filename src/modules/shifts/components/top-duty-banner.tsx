"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import {
  ChevronRight,
  Coffee,
  Moon,
  Palmtree,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  getChiefForShift,
  getShiftDisplayMeta,
  normalizeShiftCode,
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

function formatDayShortTr(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    weekday: "short",
  }).format(new Date(y, m - 1, d));
}

export function TopDutyBanner() {
  const pathname = usePathname();
  const { visibleModules, shiftSchedules, shiftSettings, chiefSchedules } =
    useAppData();

  const isAllowedPage =
    pathname === "/panel" ||
    pathname === "/nobet" ||
    pathname.startsWith("/nobet/");

  const todayIso = useMemo(() => getTodayIstanbulIso(), []);

  const todayChiefRaw = useMemo(() => {
    for (const c of chiefSchedules) {
      if (c.entries[todayIso] !== undefined) return c.entries[todayIso];
    }
    return null;
  }, [chiefSchedules, todayIso]);

  const dutyInfo = useMemo(() => {
    if (!isAllowedPage || !visibleModules.shifts || shiftSchedules.length === 0)
      return null;

    const schedule =
      shiftSchedules.find((s) => s.dates.includes(todayIso)) ??
      shiftSchedules[0];
    if (!schedule) return null;

    const targetName = shiftSettings.myStaffName.toLocaleUpperCase("tr-TR");
    const myRow =
      schedule.staff.find(
        (p) => p.name.toLocaleUpperCase("tr-TR") === targetName
      ) ?? schedule.staff[0];
    if (!myRow) return null;

    const todayCode = normalizeShiftCode(myRow.shifts[todayIso] ?? "");
    const todayMeta = getShiftDisplayMeta(todayCode);
    const isWorkingToday =
      todayCode !== "" &&
      !["Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ"].includes(todayCode);

    const nextDate =
      schedule.dates.find((d) => {
        if (d <= todayIso) return false;
        const c = normalizeShiftCode(myRow.shifts[d] ?? "");
        return (
          c !== "" &&
          !["Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ"].includes(c)
        );
      }) ?? null;

    const nextCode = nextDate
      ? normalizeShiftCode(myRow.shifts[nextDate] ?? "")
      : "";

    const chiefMatch = getChiefForShift(todayChiefRaw, todayCode);

    return {
      todayCode,
      todayMeta,
      isWorkingToday,
      nextDate,
      nextCode,
      nextMeta: nextCode ? getShiftDisplayMeta(nextCode) : null,
      chiefMatch,
    };
  }, [
    isAllowedPage,
    visibleModules.shifts,
    shiftSchedules,
    shiftSettings.myStaffName,
    todayIso,
    todayChiefRaw,
  ]);

  if (!dutyInfo) return null;

  const toneClass =
    dutyInfo.todayMeta.kind === "day"
      ? "border-sky-500/30 bg-sky-500/12 text-sky-900 dark:text-sky-100"
      : dutyInfo.todayMeta.kind === "night"
        ? "border-indigo-500/35 bg-indigo-500/15 text-indigo-900 dark:text-indigo-100"
        : dutyInfo.todayMeta.kind === "leave"
          ? "border-amber-500/35 bg-amber-500/12 text-amber-900 dark:text-amber-100"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100";

  return (
    <div className={`border-b ${toneClass}`}>
      <Link
        href="/nobet"
        prefetch
        className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="inline-flex items-center gap-1.5 font-bold">
            {dutyInfo.todayMeta.kind === "day" ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
            ) : dutyInfo.todayMeta.kind === "night" ? (
              <Moon className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" />
            ) : dutyInfo.todayMeta.kind === "leave" ? (
              <Palmtree className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
            ) : (
              <Coffee className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
            )}
            {dutyInfo.isWorkingToday
              ? `Bugünkü Nöbetiniz: ${dutyInfo.todayMeta.label}`
              : `Bugün: ${dutyInfo.todayMeta.label}`}
          </span>

          {dutyInfo.chiefMatch.chiefName && (
            <span className="inline-flex items-center gap-1 rounded-md bg-black/10 px-1.5 py-0.5 font-semibold dark:bg-white/10">
              <UserCheck className="h-3 w-3" />
              {dutyInfo.chiefMatch.matchedMyShift
                ? "Vardiyanızdaki Şef:"
                : "Nöbetçi Şef:"}{" "}
              {dutyInfo.chiefMatch.chiefName}
            </span>
          )}

          {dutyInfo.nextDate && dutyInfo.nextMeta && (
            <span className="opacity-85">
              · Sıradaki:{" "}
              <strong>
                {formatDayShortTr(dutyInfo.nextDate)} ({dutyInfo.nextCode})
              </strong>
            </span>
          )}
        </div>

        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold opacity-80">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Nöbetler</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </Link>
    </div>
  );
}
