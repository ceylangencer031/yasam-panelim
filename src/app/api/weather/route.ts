import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/core/supabase/server";
import { getWeatherBundle } from "@/modules/weather/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Bu veriye erişmek için giriş yapmalısınız." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  const tz = searchParams.get("tz") || "Europe/Istanbul";

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return NextResponse.json(
      { error: "Geçerli enlem ve boylam koordinatları gereklidir." },
      { status: 400 }
    );
  }

  const bundle = await getWeatherBundle(lat, lon, tz);
  return NextResponse.json(bundle);
}
