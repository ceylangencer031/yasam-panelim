import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { fetchPcSystemBundle } from "@/modules/pc/service";
import { defaultPcSystemForEmail, type PcSystemKey } from "@/modules/pc/systems";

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

  const rawSys = request.nextUrl.searchParams.get("system");
  const systemKey: PcSystemKey =
    rawSys === "ceylan" || rawSys === "mustafa"
      ? rawSys
      : defaultPcSystemForEmail(session.user.email);

  const bundle = await fetchPcSystemBundle(systemKey);
  return NextResponse.json(bundle);
}
