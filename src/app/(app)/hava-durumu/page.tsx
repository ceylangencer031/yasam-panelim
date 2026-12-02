"use client";

import { useAppData } from "@/core/store/app-data-provider";
import { WeatherHub } from "@/modules/weather/components/weather-hub";

export default function WeatherPage() {
  const { locations, loading } = useAppData();
  const defaultLoc =
    locations.find((loc) => loc.is_default) ?? locations[0] ?? null;

  if (loading && locations.length === 0) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-7 w-44 rounded-lg bg-[var(--bg-subtle)]" />
        <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  return (
    <WeatherHub
      locations={locations}
      initialLocationId={defaultLoc?.id ?? null}
      initialBundle={null}
    />
  );
}
