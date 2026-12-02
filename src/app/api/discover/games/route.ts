import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { fetchGamesHub } from "@/modules/discover/service";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return NextResponse.json(
      { error: "Bu veriyi görmek için giriş yapmanız gerekiyor." },
      { status: 401 }
    );
  }

  const bundle = await fetchGamesHub();
  return NextResponse.json(bundle);
}
