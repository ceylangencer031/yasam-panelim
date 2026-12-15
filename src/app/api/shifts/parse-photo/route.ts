import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { callGeminiVisionJson } from "@/core/ai/gemini";
import {
  normalizeShiftCode,
  type ShiftSchedule,
  type ShiftStaffRow,
} from "@/modules/shifts/data";

function buildDates(startIso: string, count: number): string[] {
  const [y, m, d] = startIso.split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}

interface ParsedAiRoster {
  title?: string;
  institution?: string;
  startDate?: string;
  dayCount?: number;
  staff?: {
    name?: string;
    days?: string[];
  }[];
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return NextResponse.json(
      { error: "Bu işlem için giriş yapmanız gerekiyor." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      imageBase64?: string;
      mimeType?: string;
      startDate?: string;
      title?: string;
    };

    if (!body.imageBase64 || !body.mimeType) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir nöbet çizelgesi fotoğrafı seçin." },
        { status: 400 }
      );
    }

    const startHint =
      body.startDate && /^\d{4}-\d{2}-\d{2}$/.test(body.startDate)
        ? body.startDate
        : "";

    const prompt = `Bu bir Türk özel güvenlik görevlisi aylık nöbet çizelgesi fotoğrafıdır (yan dönmüş/yatay olabilir, önce zihninde dikey/okunabilir yöne çevirerek oku).
Tablodaki her personeli ve başlangıç tarihinden bitiş tarihine kadar TÜM gün sütunlarını EKSİKSİZ oku.
KURALLAR:
- Boş/istirahat hücreleri KESİNLİKLE "" (boş string) olarak bırak. ASLA gün kaydırma veya alt/üst satırdaki bir personelin nöbetini (ör. alt satırdaki 8-17 mesaisini) üst satırdaki boş hücreye yazma!
- Her satırı kendi yatay çizgileri içinde tek tek, soldan sağa takip et.
- Nöbet kodlarını standart yaz: "8-20", "20-8", "8-17", "Yİ", "R+", "Mİ", "Dİ", "Eİ", "Öİ", "U-", "Bİ".
- "GÜNDÜZ GELEN SAYISI", "GECE GELEN SAYISI", "TOPLAM GELEN SAYISI" alt toplam satırlarını personellere EKLEME; ama her sütundaki toplamları kendi okumanla çapraz kontrol et!
- Her personelin "days" dizisi TAM OLARAK "dayCount" uzunluğunda olmalıdır.
${startHint ? `- Kullanıcının seçtiği başlangıç tarihi: ${startHint}` : ""}

YALNIZCA aşağıdaki JSON formatında yanıt ver:
{
  "title": "Dönem başlığı",
  "institution": "Kurum adı",
  "startDate": "YYYY-MM-DD",
  "dayCount": 30,
  "staff": [
    { "name": "AD SOYAD", "days": ["8-20", "", "20-8"] }
  ]
}`;

    const ai = await callGeminiVisionJson<ParsedAiRoster>({
      prompt,
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
    });

    if (!ai.ok) {
      return NextResponse.json({ error: ai.error }, { status: ai.status });
    }

    const parsed = ai.data;
    const validStart =
      startHint ||
      (parsed.startDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.startDate)
        ? parsed.startDate
        : new Date().toISOString().slice(0, 10));

    const detectedLen = Math.max(
      Number(parsed.dayCount ?? 0),
      ...(parsed.staff ?? []).map((s) => s.days?.length ?? 0),
      28
    );
    const dayCount = Math.min(Math.max(detectedLen, 7), 31);
    const dates = buildDates(validStart, dayCount);

    const staff: ShiftStaffRow[] = (parsed.staff ?? [])
      .filter((s) => s.name && s.name.trim().length >= 2)
      .map((s) => {
        const shifts: Record<string, string> = {};
        const arr = s.days ?? [];
        for (let i = 0; i < dates.length; i++) {
          const code = normalizeShiftCode(String(arr[i] ?? ""));
          if (code) shifts[dates[i]] = code;
        }
        return {
          name: s.name!.trim().toLocaleUpperCase("tr-TR"),
          shifts,
        };
      });

    if (staff.length === 0) {
      return NextResponse.json(
        { error: "Fotoğrafta personel satırı bulunamadı." },
        { status: 422 }
      );
    }

    const endIso = dates[dates.length - 1];
    const fmt = (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Intl.DateTimeFormat("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(y, m - 1, d));
    };

    const schedule: ShiftSchedule = {
      id: `${validStart}_${endIso}`,
      title:
        body.title?.trim() ||
        parsed.title?.trim() ||
        `${fmt(validStart)} – ${fmt(endIso)}`,
      institution:
        parsed.institution?.trim() || "Özel Güvenlik Nöbet Çizelgesi",
      periodLabel: `${fmt(validStart)} – ${fmt(endIso)}`,
      dates,
      staff,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ schedule });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Fotoğraf işlenemedi: ${err.message}`
            : "Fotoğraf işlenirken beklenmeyen bir hata oluştu.",
      },
      { status: 500 }
    );
  }
}
