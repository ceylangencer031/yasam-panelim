import * as XLSX from "xlsx";
import {
  normalizeShiftCode,
  type ShiftSchedule,
  type ShiftStaffRow,
} from "./data";

function buildDatesFromStart(startDateIso: string, count: number): string[] {
  const [y, m, d] = startDateIso.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

const IGNORED_ROW_KEYWORDS = [
  "gündüz gelen",
  "gunduz gelen",
  "gece gelen",
  "toplam gelen",
  "kısaltmalar",
  "kisaltmalar",
  "açıklamalar",
  "aciklamalar",
  "adı ve soyadı",
  "adi ve soyadi",
  "s.no",
  "sıra no",
  "dönem",
  "donem",
  "imza",
  "müdür",
  "başkan",
];

/**
 * Excel (.xlsx / .xls) veya CSV nöbet çizelgesini otomatik ayrıştırır.
 * ÇOMÜ / kamu kurumları formatındaki 15-14 veya 1-31 arası satır/sütun tablolarını tanır.
 */
export async function parseShiftExcelFile(
  file: File,
  startDateIso: string,
  customTitle?: string
): Promise<{ ok: true; schedule: ShiftSchedule } | { ok: false; error: string }> {
  try {
    const buf = await file.arrayBuffer();
    const workbook = XLSX.read(buf, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { ok: false, error: "Dosyada okunabilir çalışma sayfası bulunamadı." };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    if (rows.length < 2) {
      return { ok: false, error: "Dosyada yeterli satır bulunamadı." };
    }

    // 1. Gün numaralarının (1..31) bulunduğu başlık satırını bul
    let headerRowIdx = -1;
    let dayCols: number[] = [];

    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] ?? [];
      const foundCols: number[] = [];
      for (let c = 0; c < row.length; c++) {
        const cell = String(row[c] ?? "").trim();
        const numMatch = cell.match(/^(\d{1,2})(?:\b|\s|$)/);
        if (numMatch) {
          const n = Number(numMatch[1]);
          if (n >= 1 && n <= 31) {
            foundCols.push(c);
          }
        }
      }
      if (foundCols.length >= 14) {
        headerRowIdx = r;
        dayCols = foundCols;
        break;
      }
    }

    if (headerRowIdx === -1 || dayCols.length < 7) {
      return {
        ok: false,
        error:
          "Tabloda gün sütunları (1–31) algılanamadı. Excel dosyanızda her sütunun bir günü, her satırın bir personeli temsil ettiğinden emin olun.",
      };
    }

    // 2. İsim sütununu tespit et (ilk gün sütunundan önceki metin sütunu)
    const firstDayCol = dayCols[0];
    let nameColIdx = Math.max(firstDayCol - 1, 0);
    const headerRow = rows[headerRowIdx] ?? [];
    for (let c = 0; c < firstDayCol; c++) {
      const h = String(headerRow[c] ?? "").toLowerCase();
      if (h.includes("ad") || h.includes("personel") || h.includes("isim")) {
        nameColIdx = c;
        break;
      }
    }

    const dates = buildDatesFromStart(startDateIso, dayCols.length);
    const staff: ShiftStaffRow[] = [];

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r] ?? [];
      const rawName = String(row[nameColIdx] ?? "").trim();
      if (rawName.length < 3) continue;
      const lower = rawName.toLocaleLowerCase("tr-TR");
      if (IGNORED_ROW_KEYWORDS.some((kw) => lower.includes(kw))) continue;
      // Yalnızca sayıdan oluşan satırları atla
      if (/^\d+$/.test(rawName)) continue;

      const shifts: Record<string, string> = {};
      for (let i = 0; i < dayCols.length; i++) {
        const rawCell = String(row[dayCols[i]] ?? "");
        const norm = normalizeShiftCode(rawCell);
        if (norm) {
          shifts[dates[i]] = norm;
        }
      }

      staff.push({
        name: rawName.toLocaleUpperCase("tr-TR"),
        shifts,
      });
    }

    if (staff.length === 0) {
      return {
        ok: false,
        error:
          "Dosyada personel satırı bulunamadı. Lütfen isim sütununun dolu olduğundan emin olun.",
      };
    }

    const endDateIso = dates[dates.length - 1];
    const fmt = (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Intl.DateTimeFormat("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(y, m - 1, d));
    };

    const schedule: ShiftSchedule = {
      id: `${startDateIso}_${endDateIso}`,
      title:
        customTitle?.trim() ||
        file.name.replace(/\.(xlsx|xls|csv)$/i, "") ||
        `${fmt(startDateIso)} – ${fmt(endDateIso)}`,
      institution: "Yüklenen Nöbet Çizelgesi",
      periodLabel: `${fmt(startDateIso)} – ${fmt(endDateIso)}`,
      dates,
      staff,
      updatedAt: new Date().toISOString(),
    };

    return { ok: true, schedule };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Dosya okunamadı: ${err.message}`
          : "Excel/CSV dosyası ayrıştırılamadı.",
    };
  }
}
