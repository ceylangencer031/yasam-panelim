"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CloudSun, MapPin, Droplets, Wind, ArrowRight } from "lucide-react";
import type { SavedLocationRow } from "@/core/types/database";
import type { WeatherBundle } from "@/modules/weather/service";

const CACHE_TTL_MS = 15 * 60 * 1000;

function getWeatherCacheKey(loc: SavedLocationRow) {
  return `yp_weather_v2_${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;
}

export function DashboardWeatherStrip({
  location,
}: {
  location: SavedLocationRow | null;
}) {
  const [bundle, setBundle] = useState<WeatherBundle | null>(null);
  const [loading, setLoading] = useState(Boolean(location));

  useEffect(() => {
    if (!location) return;
    const loc = location;
    let cancelled = false;
    const cacheKey = getWeatherCacheKey(loc);

    async function load() {
      await Promise.resolve();
      if (cancelled) return;

      try {
        const cachedRaw = sessionStorage.getItem(cacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as {
            savedAt: number;
            data: WeatherBundle;
          };
          if (Date.now() - parsed.savedAt < CACHE_TTL_MS) {
            if (!cancelled) {
              setBundle(parsed.data);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // ignore storage errors
      }

      try {
        const res = await fetch(
          `/api/weather?lat=${encodeURIComponent(String(loc.latitude))}&lon=${encodeURIComponent(String(loc.longitude))}&tz=${encodeURIComponent(loc.timezone)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as WeatherBundle;
        if (!cancelled) {
          setBundle(data);
          try {
            sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ savedAt: Date.now(), data })
            );
          } catch {
            // ignore quota errors
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [location]);

  if (!location) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4">
        <div className="flex items-center gap-3">
          <CloudSun className="h-5 w-5 text-[var(--accent)]" />
          <p className="text-sm text-[var(--text-secondary)]">
            Hava durumunu görmek için konumunuzu seçin.
          </p>
        </div>
        <Link
          href="/hava-durumu"
          className="text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Konum Ekle →
        </Link>
      </section>
    );
  }

  const current = bundle?.forecast.current ?? null;

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-5 py-4">
      {loading && !current ? (
        <div className="flex w-full items-center justify-between animate-pulse">
          <div className="h-5 w-44 rounded bg-[var(--bg-subtle)]" />
          <div className="h-4 w-28 rounded bg-[var(--bg-subtle)]" />
        </div>
      ) : current ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
              <MapPin className="h-4 w-4 text-[var(--accent)]" />
              {location.name}
            </span>
            <span className="text-lg font-semibold text-[var(--text-primary)] tabular-nums">
              {current.temperature.toFixed(1)}°C
            </span>
            <span className="text-sm text-[var(--text-secondary)]">
              {current.conditionLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Droplets className="h-3.5 w-3.5" />%{current.humidity}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Wind className="h-3.5 w-3.5 text-[var(--accent)]" />
              {Math.round(current.windSpeed)} km/sa
              {current.windGusts > current.windSpeed + 4
                ? ` (Hamle ${Math.round(current.windGusts)})`
                : ""}{" "}
              · {current.windDirectionShort}
            </span>
            <Link
              href="/hava-durumu"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              Detay <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </>
      ) : (
        <div className="flex w-full items-center justify-between text-sm text-[var(--text-muted)]">
          <span>{location.name} hava durumu yüklenemedi.</span>
          <Link
            href="/hava-durumu"
            className="text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Hava Durumuna Git →
          </Link>
        </div>
      )}
    </section>
  );
}
