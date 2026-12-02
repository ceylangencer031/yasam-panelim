import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { callGeminiVisionJson } from "@/core/ai/gemini";
import type {
  ChiefEntryValue,
  DutyChiefSchedule,
} from "@/modules/shifts/data";

interface ParsedChiefResponse {
  title?: string;
  entries?: {
    date?: string;
    dayChief?: string;
    nightChief?: string;
    chiefName?: string;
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
      yearMonth?: string;
      title?: string;
    };

    if (!body.imageBase64 || !body.mimeType) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir nöbetçi şef çizelgesi fotoğrafı seçin." },
        { status: 400 }
      );
    }

    const ymHint = body.yearMonth?.trim() || new Date().toISOString().slice(0, 7);

    const prompt = `Bu bir Türk özel güvenlik / kurum aylık "Nöbetçi Şef" veya "Vardiya Amiri" çizelgesi fotoğrafıdır (yatay veya dikey olabilir).
Her tarih için Gündüz vardiyası (08:00-20:00 / 8-20) ve Gece vardiyası (20:00-08:00 / 20-8) nöbetçi şeflerini AYRI AYRI oku.
- Eğer çizelgede her gün için gündüz (8-20) ve gece (20-8) farklı şefler varsa "dayChief" ve "nightChief" alanlarına yaz.
- Eğer çizelgede her gün için tek bir nöbetçi şef yazıyorsa "chiefName" alanına yaz.
- Yıl belirtilmemişse dönem olarak ${ymHint} (YYYY-MM) esas al.
- Tarihleri mutlaka YYYY-MM-DD formatında yaz.

YALNIZCA şu JSON formatında yanıt ver:
{
  "title": "Dönem başlığı (ör. Aralık 2026 Nöbetçi Şef Listesi)",
  "entries": [
    { "date": "2026-12-01", "dayChief": "AD SOYAD", "nightChief": "AD SOYAD", "chiefName": "" }
  ]
}`;

    const ai = await callGeminiVisionJson<ParsedChiefResponse>({
      prompt,
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
    });

    if (!ai.ok) {
      return NextResponse.json({ error: ai.error }, { status: ai.status });
    }

    const entries: Record<string, ChiefEntryValue> = {};
    for (const item of ai.data.entries ?? []) {
      const dt = item.date?.trim() ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) continue;

      const day = item.dayChief?.trim().toLocaleUpperCase("tr-TR") || "";
      const night = item.nightChief?.trim().toLocaleUpperCase("tr-TR") || "";
      const allDay = item.chiefName?.trim().toLocaleUpperCase("tr-TR") || "";

      if (day || night) {
        entries[dt] = {
          day: day || undefined,
          night: night || undefined,
          allDay: !day && !night && allDay ? allDay : undefined,
        };
      } else if (allDay.length >= 2) {
        entries[dt] = allDay;
      }
    }

    const sortedDates = Object.keys(entries).sort();
    if (sortedDates.length === 0) {
      return NextResponse.json(
        { error: "Fotoğrafta tarih ve nöbetçi şef bilgisi bulunamadı." },
        { status: 422 }
      );
    }

    const first = sortedDates[0];
    const last = sortedDates[sortedDates.length - 1];
    const fmt = (iso: string) => {
      const [y, m, d] = iso.split("-").map(Number);
      return new Intl.DateTimeFormat("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(y, m - 1, d));
    };

    const schedule: DutyChiefSchedule = {
      id: `chief_${first}_${last}`,
      title:
        body.title?.trim() ||
        ai.data.title?.trim() ||
        `${fmt(first)} – ${fmt(last)}`,
      periodLabel: `${fmt(first)} – ${fmt(last)}`,
      entries,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ schedule });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Fotoğraf işlenemedi: ${err.message}`
            : "Nöbetçi şef listesi okunamadı.",
      },
      { status: 500 }
    );
  }
}
