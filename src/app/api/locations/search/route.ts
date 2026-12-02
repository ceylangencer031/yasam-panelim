import { NextResponse } from "next/server";
import { logEvent } from "@/core/logging/logger";

export const dynamic = "force-dynamic";

interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const endpoint = new URL("https://geocoding-api.open-meteo.com/v1/search");
    endpoint.searchParams.set("name", query);
    endpoint.searchParams.set("count", "8");
    endpoint.searchParams.set("language", "tr");
    endpoint.searchParams.set("format", "json");

    const res = await fetch(endpoint.toString(), {
      next: { revalidate: 86400 },
    });

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const data = (await res.json()) as { results?: OpenMeteoGeocodingResult[] };

    const results = (data.results ?? []).map((item) => {
      const city = item.admin1 ?? item.name;
      const district = item.admin1 && item.name !== item.admin1 ? item.name : null;
      const country = item.country ?? "Türkiye";
      const label = district
        ? `${district}, ${city}, ${country}`
        : `${city}, ${country}`;

      return {
        id: item.id,
        name: district ? `${district}, ${city}` : city,
        label,
        district,
        city,
        country,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone ?? "Europe/Istanbul",
      };
    });

    return NextResponse.json({ results });
  } catch (err) {
    logEvent({
      level: "error",
      module: "weather",
      message: "Konum arama servisine erişilemedi",
      metadata: {
        query,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    return NextResponse.json(
      { results: [], error: "Konum arama servisine şu an ulaşılamıyor." },
      { status: 502 }
    );
  }
}
