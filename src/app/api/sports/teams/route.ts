import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { fetchAllPickableTeams } from "@/modules/sports/service";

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

  const teams = await fetchAllPickableTeams();
  return NextResponse.json({ teams });
}
