import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { callGeminiVisionJson } from "@/core/ai/gemini";

export interface ParsedFinanceTx {
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  type: "expense" | "income";
  note: string;
}

export interface ParsedFinanceInstallment {
  description: string;
  totalAmount: number;
  installmentCount: number;
  alreadyPaidCount: number;
  nextDueDate: string; // YYYY-MM-DD
}

interface ParsedScreenshotPayload {
  transactions?: {
    title?: string;
    amount?: number;
    date?: string;
    type?: string;
    note?: string;
  }[];
  installments?: {
    description?: string;
    totalAmount?: number;
    monthlyAmount?: number;
    installmentCount?: number;
    currentInstallment?: number;
    alreadyPaidCount?: number;
    nextDueDate?: string;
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
    };

    if (!body.imageBase64 || !body.mimeType) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir banka/kart ekran görüntüsü seçin." },
        { status: 400 }
      );
    }

    const todayIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const prompt = `Bu bir Türk bankası mobil uygulaması veya kredi kartı harcama / taksit ekran görüntüsüdür (Ziraat, Enpara, İş Bankası, Garanti, Yapı Kredi, Akbank, QNB vb.).
Ekrandaki TÜM tek çekim harcamaları/gelirleri VE varsa tüm taksitli işlemleri eksiksiz çıkar.
KURALLAR:
- Türk para formatını sayıya çevir (ör. "1.250,50 TL" -> 1250.5, "-420,00 TL" -> amount: 420, type: "expense").
- Tutarlar her zaman pozitif sayı olsun.
- Tarih yıl içermiyorsa bugünün yılına (${todayIso.slice(0, 4)}) göre YYYY-MM-DD yaz. Tarih hiç yoksa ${todayIso} kullan.
- Eğer bir satırda "2/6 Taksit", "3/9", "4. Taksit (12)" gibi taksit bilgisi varsa bunu "installments" dizisine koy:
  - totalAmount: toplam alışveriş tutarı (eğer ekranda sadece aylık taksit tutarı görünüyorsa monthlyAmount * installmentCount olarak hesapla).
  - installmentCount: toplam taksit sayısı (ör. 6).
  - alreadyPaidCount: ödenmiş taksit sayısı (ör. "2/6" güncel taksit ise alreadyPaidCount = 1).
  - nextDueDate: sıradaki taksit tarihi (YYYY-MM-DD, görünmüyorsa ${todayIso}).
- Normal harcamaları "transactions" dizisine koy (type: "expense" veya "income").

YALNIZCA şu JSON formatında yanıt ver:
{
  "transactions": [
    { "title": "Migros Market", "amount": 850.5, "date": "${todayIso}", "type": "expense", "note": "" }
  ],
  "installments": [
    { "description": "Hepsiburada Teknoloji", "totalAmount": 12000, "installmentCount": 6, "alreadyPaidCount": 1, "nextDueDate": "${todayIso}" }
  ]
}`;

    const ai = await callGeminiVisionJson<ParsedScreenshotPayload>({
      prompt,
      imageBase64: body.imageBase64,
      mimeType: body.mimeType,
    });

    if (!ai.ok) {
      return NextResponse.json({ error: ai.error }, { status: ai.status });
    }

    const transactions: ParsedFinanceTx[] = (ai.data.transactions ?? [])
      .filter((t) => t.title && Number(t.amount) > 0)
      .map((t) => ({
        title: String(t.title).trim(),
        amount: Math.round(Math.abs(Number(t.amount)) * 100) / 100,
        date:
          t.date && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : todayIso,
        type: t.type === "income" ? "income" : "expense",
        note: String(t.note ?? "").trim(),
      }));

    const installments: ParsedFinanceInstallment[] = (ai.data.installments ?? [])
      .filter((inst) => inst.description && Number(inst.installmentCount) >= 2)
      .map((inst) => {
        const count = Math.min(
          Math.max(Math.round(Number(inst.installmentCount)), 2),
          120
        );
        const rawTotal = Number(inst.totalAmount ?? 0);
        const rawMonthly = Number(inst.monthlyAmount ?? 0);
        const totalAmount =
          rawTotal > 0
            ? Math.round(rawTotal * 100) / 100
            : Math.round(rawMonthly * count * 100) / 100;
        const paid =
          inst.alreadyPaidCount !== undefined
            ? Number(inst.alreadyPaidCount)
            : Math.max(Number(inst.currentInstallment ?? 1) - 1, 0);

        return {
          description: String(inst.description).trim(),
          totalAmount,
          installmentCount: count,
          alreadyPaidCount: Math.min(Math.max(Math.round(paid), 0), count - 1),
          nextDueDate:
            inst.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(inst.nextDueDate)
              ? inst.nextDueDate
              : todayIso,
        };
      })
      .filter((i) => i.totalAmount > 0);

    if (transactions.length === 0 && installments.length === 0) {
      return NextResponse.json(
        {
          error:
            "Ekran görüntüsünde harcama veya taksit satırı algılanamadı. Lütfen tutarların net göründüğü bir ekran görüntüsü yükleyin.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ transactions, installments });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Ekran görüntüsü işlenemedi: ${err.message}`
            : "Ekran görüntüsü işlenirken hata oluştu.",
      },
      { status: 500 }
    );
  }
}
