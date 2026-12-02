import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/panel";
  const safeNext = next.startsWith("/") ? next : "/panel";

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(
    `${origin}/giris?error=${encodeURIComponent("Bağlantı geçersiz veya süresi dolmuş. Lütfen tekrar deneyin.")}`
  );
}
