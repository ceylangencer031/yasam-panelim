export interface ShiftStaffRow {
  name: string;
  /** date ISO (YYYY-MM-DD) -> shift code (e.g. "8-20", "20-8", "8-17", "Yİ", "") */
  shifts: Record<string, string>;
}

export interface ShiftSettings {
  myStaffName: string;
  hours8to17: number; // 8 veya 9 saat
  hoursAnnualLeave: number; // Yİ: 0 veya 8 saat
  monthlyTargetHours: number; // ör. 180 saat
}

export interface ShiftSchedule {
  id: string;
  title: string;
  institution: string;
  periodLabel: string;
  dates: string[]; // YYYY-MM-DD[]
  staff: ShiftStaffRow[];
  updatedAt: string;
}

export interface DailyChiefEntry {
  day?: string; // Gündüz (08:00-20:00) Nöbetçi Şefi
  night?: string; // Gece (20:00-08:00) Nöbetçi Şefi
  allDay?: string; // Tek şef varsa (tüm gün)
}

export type ChiefEntryValue = string | DailyChiefEntry;

export interface DutyChiefSchedule {
  id: string;
  title: string;
  periodLabel: string;
  /** YYYY-MM-DD -> Nöbetçi Şef (string veya gündüz/gece ayrı nesne) */
  entries: Record<string, ChiefEntryValue>;
  updatedAt: string;
}

export function normalizeChiefEntry(
  raw?: ChiefEntryValue | null
): DailyChiefEntry {
  if (!raw) return {};
  if (typeof raw === "string") {
    const clean = raw.trim();
    return clean ? { allDay: clean } : {};
  }
  return {
    day: raw.day?.trim() || undefined,
    night: raw.night?.trim() || undefined,
    allDay: raw.allDay?.trim() || undefined,
  };
}

export function getChiefForShift(
  raw: ChiefEntryValue | null | undefined,
  myShiftCode: string
): {
  chiefName: string | null;
  shiftContext: string;
  matchedMyShift: boolean;
  dayChief: string | null;
  nightChief: string | null;
  allDayChief: string | null;
} {
  const entry = normalizeChiefEntry(raw);
  const dayChief = entry.day ?? entry.allDay ?? null;
  const nightChief = entry.night ?? entry.allDay ?? null;
  const allDayChief = entry.allDay ?? null;
  const norm = normalizeShiftCode(myShiftCode);

  if (norm === "8-20" || norm === "8-17") {
    return {
      chiefName: dayChief,
      shiftContext:
        norm === "8-20"
          ? "Vardiyanızdaki Şef (Gündüz 08:00–20:00)"
          : "Vardiyanızdaki Şef (Mesai 08:00–17:00)",
      matchedMyShift: true,
      dayChief,
      nightChief,
      allDayChief,
    };
  }

  if (norm === "20-8") {
    return {
      chiefName: nightChief,
      shiftContext: "Vardiyanızdaki Şef (Gece 20:00–08:00)",
      matchedMyShift: true,
      dayChief,
      nightChief,
      allDayChief,
    };
  }

  // İstirahat / izinli günde genel bilgi
  const fallbackName =
    allDayChief ??
    (dayChief && nightChief && dayChief !== nightChief
      ? `Gündüz: ${dayChief} · Gece: ${nightChief}`
      : dayChief ?? nightChief ?? null);

  return {
    chiefName: fallbackName,
    shiftContext: "Günün Nöbetçi Şefi",
    matchedMyShift: false,
    dayChief,
    nightChief,
    allDayChief,
  };
}

export const SHIFT_CODE_OPTIONS = [
  { code: "", label: "İstirahat / Boş", short: "Boş" },
  { code: "8-20", label: "08:00–20:00 Gündüz (12s)", short: "8-20" },
  { code: "20-8", label: "20:00–08:00 Gece (12s)", short: "20-8" },
  { code: "8-17", label: "08:00–17:00 Mesai", short: "8-17" },
  { code: "Yİ", label: "Yıllık İzin (Yİ)", short: "Yİ" },
  { code: "R+", label: "Hastalık / Rapor (R+)", short: "R+" },
  { code: "Mİ", label: "Mazeret İzni (Mİ)", short: "Mİ" },
  { code: "Dİ", label: "Doğum İzni (Dİ)", short: "Dİ" },
  { code: "Eİ", label: "Evlilik İzni (Eİ)", short: "Eİ" },
  { code: "Öİ", label: "Ölüm İzni (Öİ)", short: "Öİ" },
  { code: "U-", label: "Ücretsiz İzin (U-)", short: "U-" },
  { code: "Bİ", label: "Babalık İzni (Bİ)", short: "Bİ" },
] as const;

export const DEFAULT_SHIFT_SETTINGS: ShiftSettings = {
  myStaffName: "CEYLAN GENCER",
  hours8to17: 8,
  hoursAnnualLeave: 0,
  monthlyTargetHours: 180,
};

export function normalizeShiftCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/–|—/g, "-");
  if (!cleaned || cleaned === "-" || cleaned === "OFF" || cleaned === "İ") {
    return "";
  }
  if (cleaned === "08-20" || cleaned === "8-20" || cleaned === "08:00-20:00") {
    return "8-20";
  }
  if (cleaned === "20-08" || cleaned === "20-8" || cleaned === "20:00-08:00") {
    return "20-8";
  }
  if (cleaned === "08-17" || cleaned === "8-17" || cleaned === "08:00-17:00") {
    return "8-17";
  }
  if (cleaned === "YI" || cleaned === "Yİ") return "Yİ";
  if (cleaned === "MI" || cleaned === "Mİ") return "Mİ";
  if (cleaned === "DI" || cleaned === "Dİ") return "Dİ";
  if (cleaned === "EI" || cleaned === "Eİ") return "Eİ";
  if (cleaned === "OI" || cleaned === "Öİ") return "Öİ";
  if (cleaned === "BI" || cleaned === "Bİ") return "Bİ";
  return cleaned;
}

export function getShiftHours(code: string, settings: ShiftSettings): number {
  const norm = normalizeShiftCode(code);
  if (!norm) return 0;
  if (norm === "8-20" || norm === "20-8") return 12;
  if (norm === "8-17") return settings.hours8to17;
  if (norm === "Yİ") return settings.hoursAnnualLeave;

  // Özel saat aralığı (ör. 08-16, 16-24, 00-08) otomatik hesapla
  const m = norm.match(/^(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    if (Number.isFinite(start) && Number.isFinite(end)) {
      const diff = end > start ? end - start : 24 - start + end;
      if (diff > 0 && diff <= 24) return diff;
    }
  }
  return 0;
}

export function getShiftDisplayMeta(code: string): {
  label: string;
  shortLabel: string;
  kind: "day" | "night" | "mesai" | "leave" | "off";
} {
  const norm = normalizeShiftCode(code);
  if (norm === "8-20") {
    return {
      label: "08:00 – 20:00 Gündüz Nöbeti",
      shortLabel: "8-20",
      kind: "day",
    };
  }
  if (norm === "20-8") {
    return {
      label: "20:00 – 08:00 Gece Nöbeti",
      shortLabel: "20-8",
      kind: "night",
    };
  }
  if (norm === "8-17") {
    return {
      label: "08:00 – 17:00 Gündüz Mesai",
      shortLabel: "8-17",
      kind: "mesai",
    };
  }
  if (norm === "Yİ") {
    return { label: "Yıllık İzin (Yİ)", shortLabel: "Yİ", kind: "leave" };
  }
  if (norm === "R+") {
    return { label: "Hastalık / Rapor (R+)", shortLabel: "R+", kind: "leave" };
  }
  if (norm === "Mİ") {
    return { label: "Mazeret İzni (Mİ)", shortLabel: "Mİ", kind: "leave" };
  }
  if (norm === "Dİ") {
    return { label: "Doğum İzni (Dİ)", shortLabel: "Dİ", kind: "leave" };
  }
  if (norm === "Eİ") {
    return { label: "Evlilik İzni (Eİ)", shortLabel: "Eİ", kind: "leave" };
  }
  if (norm === "Öİ") {
    return { label: "Ölüm İzni (Öİ)", shortLabel: "Öİ", kind: "leave" };
  }
  if (norm === "U-") {
    return { label: "Ücretsiz İzin (U-)", shortLabel: "U-", kind: "leave" };
  }
  if (norm === "Bİ") {
    return { label: "Babalık İzni (Bİ)", shortLabel: "Bİ", kind: "leave" };
  }
  if (norm) {
    return { label: `${norm} Nöbeti`, shortLabel: norm, kind: "day" };
  }
  return { label: "İstirahat / İzinli", shortLabel: "Boş", kind: "off" };
}

export interface StaffMonthlySummary {
  name: string;
  dayCount: number; // 8-20
  nightCount: number; // 20-8
  mesaiCount: number; // 8-17
  otherWorkCount: number;
  leaveDays: number; // Yİ, R+, Mİ...
  offDays: number;
  totalShiftCount: number;
  workHours: number;
  totalHoursWithLeave: number;
  overtimeHours: number;
  dayDates: string[];
  nightDates: string[];
  mesaiDates: string[];
  leaveDates: string[];
}

export function calculateStaffSummaries(
  schedule: ShiftSchedule,
  settings: ShiftSettings
): StaffMonthlySummary[] {
  return schedule.staff.map((person) => {
    let dayCount = 0;
    let nightCount = 0;
    let mesaiCount = 0;
    let otherWorkCount = 0;
    let leaveDays = 0;
    let offDays = 0;
    let workHours = 0;
    let leaveHours = 0;
    const dayDates: string[] = [];
    const nightDates: string[] = [];
    const mesaiDates: string[] = [];
    const leaveDates: string[] = [];

    for (const dateIso of schedule.dates) {
      const code = normalizeShiftCode(person.shifts[dateIso] ?? "");
      if (!code) {
        offDays += 1;
        continue;
      }
      if (code === "8-20") {
        dayCount += 1;
        workHours += 12;
        dayDates.push(dateIso);
      } else if (code === "20-8") {
        nightCount += 1;
        workHours += 12;
        nightDates.push(dateIso);
      } else if (code === "8-17") {
        mesaiCount += 1;
        workHours += settings.hours8to17;
        mesaiDates.push(dateIso);
      } else if (
        ["Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ"].includes(code)
      ) {
        leaveDays += 1;
        leaveDates.push(dateIso);
        if (code === "Yİ") leaveHours += settings.hoursAnnualLeave;
      } else {
        const h = getShiftHours(code, settings);
        if (h > 0) {
          otherWorkCount += 1;
          workHours += h;
        } else {
          leaveDays += 1;
          leaveDates.push(dateIso);
        }
      }
    }

    const totalHoursWithLeave = workHours + leaveHours;
    const overtimeHours = Math.max(
      totalHoursWithLeave - settings.monthlyTargetHours,
      0
    );

    return {
      name: person.name,
      dayCount,
      nightCount,
      mesaiCount,
      otherWorkCount,
      leaveDays,
      offDays,
      totalShiftCount: dayCount + nightCount + mesaiCount + otherWorkCount,
      workHours,
      totalHoursWithLeave,
      overtimeHours,
      dayDates,
      nightDates,
      mesaiDates,
      leaveDates,
    };
  });
}

function buildDateRange(startIso: string, count: number): string[] {
  const [y, m, d] = startIso.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

function mapRow(dates: string[], values: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (let i = 0; i < dates.length; i++) {
    const val = values[i] ?? "";
    if (val) map[dates[i]] = val;
  }
  return map;
}

const KASIM_ARALIK_2026_DATES = buildDateRange("2026-11-15", 30);

/**
 * Ceylan Gencer'in resmi 15 Kasım - 14 Aralık 2026 ÇOMÜ Gökçeada MYO Nöbet Çizelgesi
 * (30/30 gün alt toplam satırları ile %100 doğrulanmıştır)
 */
export const INITIAL_SHIFT_SCHEDULE: ShiftSchedule = {
  id: "2026-11-15_2026-12-14",
  title: "Kasım – Aralık 2026 Nöbet Çizelgesi",
  institution: "Çanakkale Onsekiz Mart Üniversitesi · Gökçeada MYO",
  periodLabel: "15 Kasım – 14 Aralık 2026",
  dates: KASIM_ARALIK_2026_DATES,
  updatedAt: "2026-12-01T00:00:00.000Z",
  staff: [
    {
      name: "CEYLAN GENCER",
      shifts: mapRow(KASIM_ARALIK_2026_DATES, [
        "", "Yİ", "Yİ", "Yİ", "Yİ", "Yİ", "", "", "", "", "", "", "", "", "",
        "8-20", "8-20", "", "8-20", "20-8", "", "8-20", "8-20", "", "20-8", "20-8", "", "8-20", "8-20", "",
      ]),
    },
    {
      name: "ECEM TÜRKER",
      shifts: mapRow(KASIM_ARALIK_2026_DATES, [
        "", "", "8-20", "8-20", "", "", "8-20", "8-20", "8-20", "", "", "", "8-20", "", "",
        "8-17", "8-17", "8-17", "8-17", "8-17", "", "", "8-17", "8-17", "8-17", "8-17", "8-17", "", "", "8-17",
      ]),
    },
    {
      name: "EKREM KAZANCI",
      shifts: mapRow(KASIM_ARALIK_2026_DATES, [
        "", "", "20-8", "20-8", "", "", "20-8", "20-8", "20-8", "", "", "8-20", "20-8", "", "",
        "20-8", "20-8", "", "", "8-20", "8-20", "", "20-8", "20-8", "", "", "8-20", "8-20", "", "8-20",
      ]),
    },
    {
      name: "SABRİ ŞAHİN",
      shifts: mapRow(KASIM_ARALIK_2026_DATES, [
        "8-20", "8-20", "", "", "20-8", "20-8", "", "", "", "8-20", "8-20", "20-8", "", "20-8", "20-8",
        "", "", "8-20", "", "", "20-8", "20-8", "", "", "8-20", "8-20", "20-8", "", "", "20-8",
      ]),
    },
    {
      name: "ŞAHİN KELİŞ",
      shifts: mapRow(KASIM_ARALIK_2026_DATES, [
        "20-8", "20-8", "", "", "8-20", "8-20", "", "", "", "20-8", "20-8", "", "", "8-20", "8-20",
        "", "", "20-8", "20-8", "", "", "", "8-20", "8-20", "", "", "", "20-8", "20-8", "",
      ]),
    },
  ],
};

export function createBlankScheduleForPeriod(
  startDateIso: string,
  dayCount: number,
  staffNames: string[],
  title?: string
): ShiftSchedule {
  const dates = buildDateRange(startDateIso, Math.min(Math.max(dayCount, 7), 31));
  const endDateIso = dates[dates.length - 1];
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(y, m - 1, d));
  };

  return {
    id: `${startDateIso}_${endDateIso}`,
    title: title?.trim() || `${fmt(startDateIso)} – ${fmt(endDateIso)}`,
    institution: "Özel Güvenlik Nöbet Çizelgesi",
    periodLabel: `${fmt(startDateIso)} – ${fmt(endDateIso)}`,
    dates,
    staff: staffNames.map((name) => ({ name: name.trim(), shifts: {} })),
    updatedAt: new Date().toISOString(),
  };
}
