import { NextResponse } from "next/server";
import { z } from "zod";

const SubscriptionSchema = z.object({
  endpoint: z.string().url(),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(6),
  }),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = SubscriptionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Geçersiz push aboneliği." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      endpoint: parsed.data.endpoint,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Abonelik isteği işlenemedi." },
      { status: 400 }
    );
  }
}
