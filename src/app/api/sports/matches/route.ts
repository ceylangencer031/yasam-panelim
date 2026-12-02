import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import {
  fetchMatchesForDate,
  getIstanbulTodayIso,
} from "@/modules/sports/service";

export async function GET(request: NextRequest) {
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

  const dateParam = request.nextUrl.searchParams.get("date");
  const date =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
      ? dateParam
      : getIstanbulTodayIso();

  const bundle = await fetchMatchesForDate(date);
  return NextResponse.json(bundle);
}
