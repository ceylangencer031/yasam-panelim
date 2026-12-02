import { NextResponse } from "next/server";
import { z } from "zod";
import { sendWebPushNotification } from "@/modules/notifications/push-server";

const SendPushSchema = z.object({
  subscription: z.object({
    endpoint: z.string().url(),
    expirationTime: z.number().nullable().optional(),
    keys: z.object({
      p256dh: z.string().min(10),
      auth: z.string().min(6),
    }),
  }),
  title: z.string().min(1).max(160),
  body: z.string().max(400).default(""),
  url: z.string().max(300).optional(),
  tag: z.string().max(100).optional(),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = SendPushSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Geçersiz bildirim verisi." },
        { status: 400 }
      );
    }

    const result = await sendWebPushNotification(parsed.data.subscription, {
      title: parsed.data.title,
      body: parsed.data.body,
      url: parsed.data.url,
      tag: parsed.data.tag,
    });

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status && result.status >= 400 ? result.status : 503 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Bildirim gönderilemedi." },
      { status: 500 }
    );
  }
}
