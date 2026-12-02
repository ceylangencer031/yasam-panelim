"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  Coffee,
  Moon,
  Palmtree,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  calculateStaffSummaries,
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

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function formatShortTr(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    weekday: "short",
  }).format(new Date(y, m - 1, d));
}

function ShiftKindIcon({
  kind,
}: {
  kind: ReturnType<typeof getShiftDisplayMeta>["kind"];
}) {
  if (kind === "day")
    return <Sun className="h-4 w-4 shrink-0 text-sky-500" />;
  if (kind === "night")
    return <Moon className="h-4 w-4 shrink-0 text-indigo-400" />;
  if (kind === "leave")
    return <Palmtree className="h-4 w-4 shrink-0 text-amber-500" />;
  return <Coffee className="h-4 w-4 shrink-0 text-emerald-500" />;
}

export function DashboardShiftCard() {
  const { shiftSchedules, shiftSettings, chiefSchedules } = useAppData();

  const todayIso = useMemo(() => getTodayIstanbulIso(), []);
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const schedule =
    shiftSchedules.find((s) => s.dates.includes(todayIso)) ?? shiftSchedules[0];

  const data = useMemo(() => {
    if (!schedule) return null;
    const target = shiftSettings.myStaffName.toLocaleUpperCase("tr-TR");
    const myRow =
      schedule.staff.find((p) => p.name.toLocaleUpperCase("tr-TR") === target) ??
      schedule.staff[0];
    if (!myRow) return null;

    const summaries = calculateStaffSummaries(schedule, shiftSettings);
    const mySum = summaries.find((s) => s.name === myRow.name);

    const todayCode = normalizeShiftCode(myRow.shifts[todayIso] ?? "");
    const tomorrowCode = normalizeShiftCode(myRow.shifts[tomorrowIso] ?? "");
    const nextDutyDate =
      schedule.dates.find((d) => {
        if (d <= todayIso) return false;
        const c = normalizeShiftCode(myRow.shifts[d] ?? "");
        return (
          c !== "" &&
          !["Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ"].includes(c)
        );
      }) ?? null;

    let rawTodayChief = null;
    let rawTomorrowChief = null;
    for (const c of chiefSchedules) {
      if (rawTodayChief === null && c.entries[todayIso] !== undefined) {
        rawTodayChief = c.entries[todayIso];
      }
      if (rawTomorrowChief === null && c.entries[tomorrowIso] !== undefined) {
        rawTomorrowChief = c.entries[tomorrowIso];
      }
    }

    return {
      name: myRow.name,
      todayMeta: getShiftDisplayMeta(todayCode),
      tomorrowMeta: getShiftDisplayMeta(tomorrowCode),
      todayChiefMatch: getChiefForShift(rawTodayChief, todayCode),
      tomorrowChiefMatch: getChiefForShift(rawTomorrowChief, tomorrowCode),
      nextDutyDate,
      nextDutyCode: nextDutyDate
        ? normalizeShiftCode(myRow.shifts[nextDutyDate] ?? "")
        : "",
      totalHours: mySum?.totalHoursWithLeave ?? 0,
    };
  }, [schedule, shiftSettings, chiefSchedules, todayIso, tomorrowIso]);

  if (!data) return null;

  return (
    <Link
      href="/nobet"
      prefetch
      className="block w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 transition-colors hover:border-[var(--border-strong)] space-y-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
        <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span className="truncate">Nöbetim ({data.name})</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)]">
          Takvim &amp; Saatler <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>

      {/* iPhone'da alt alta tam genişlikte, büyük ekranda 2 sütun -> isimler asla taşmaz veya kesilmez */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 text-xs">
        {/* BUGÜN */}
        <div className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Bugün · {formatShortTr(todayIso)}
            </span>
            <ShiftKindIcon kind={data.todayMeta.kind} />
          </div>
          <p className="text-sm font-bold text-[var(--text-primary)] break-words">
            {data.todayMeta.label}
          </p>
          {data.todayChiefMatch.chiefName && (
            <div className="flex items-start gap-1.5 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-[var(--accent-ink)]">
              <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="min-w-0 break-words">
                {data.todayChiefMatch.matchedMyShift
                  ? "Vardiya Şefi:"
                  : "Nöbetçi Şef:"}{" "}
                {data.todayChiefMatch.chiefName}
              </span>
            </div>
          )}
        </div>

        {/* YARIN */}
        <div className="min-w-0 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Yarın · {formatShortTr(tomorrowIso)}
            </span>
            <ShiftKindIcon kind={data.tomorrowMeta.kind} />
          </div>
          <p className="text-sm font-bold text-[var(--text-primary)] break-words">
            {data.tomorrowMeta.label}
          </p>
          {data.tomorrowChiefMatch.chiefName && (
            <div className="flex items-start gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-[var(--text-secondary)]">
              <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span className="min-w-0 break-words">
                {data.tomorrowChiefMatch.matchedMyShift
                  ? "Yarınki Vardiya Şefi:"
                  : "Yarınki Şef:"}{" "}
                {data.tomorrowChiefMatch.chiefName}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-[var(--text-secondary)]">
        <span>
          Dönem Toplamı:{" "}
          <strong className="font-mono text-[var(--text-primary)]">
            {data.totalHours} saat
          </strong>
        </span>
        {data.nextDutyDate && (
          <span>
            Sıradaki:{" "}
            <strong className="text-[var(--text-primary)]">
              {formatShortTr(data.nextDutyDate)} ({data.nextDutyCode})
            </strong>
          </span>
        )}
      </div>
    </Link>
  );
}
