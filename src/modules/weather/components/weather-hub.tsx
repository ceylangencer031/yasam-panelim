"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudRain,
  Snowflake,
  CloudLightning,
  Thermometer,
  Droplets,
  Wind,
  Umbrella,
  RefreshCw,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
  AlertTriangle,
  History,
  CalendarClock,
  Loader2,
  X,
  Navigation,
  Gauge,
  Compass,
  Sunrise,
  Sunset,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { SavedLocationRow } from "@/core/types/database";
import type { WeatherIconKind } from "@/modules/weather/codes";
import type { WeatherBundle } from "@/modules/weather/service";
import {
  deleteLocationAction,
  saveLocationAction,
  setDefaultLocationAction,
  type ActionState,
} from "@/modules/auth/actions";
import { useAppData } from "@/core/store/app-data-provider";

interface LocationSearchItem {
  id: number;
  name: string;
  label: string;
  district: string | null;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

function WeatherIcon({
  kind,
  className = "h-5 w-5",
}: {
  kind: WeatherIconKind;
  className?: string;
}) {
  switch (kind) {
    case "sun":
      return <Sun className={`${className} text-amber-500`} />;
    case "partly-cloudy":
      return <CloudSun className={`${className} text-amber-500`} />;
    case "cloudy":
      return <Cloud className={`${className} text-slate-400`} />;
    case "fog":
      return <CloudFog className={`${className} text-slate-400`} />;
    case "rain":
      return <CloudRain className={`${className} text-sky-500`} />;
    case "snow":
      return <Snowflake className={`${className} text-cyan-400`} />;
    case "storm":
      return <CloudLightning className={`${className} text-amber-400`} />;
  }
}

function formatDayTr(isoDate: string): { weekday: string; shortDate: string } {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const weekday = new Intl.DateTimeFormat("tr-TR", { weekday: "long" }).format(
    date
  );
  const shortDate = new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
  }).format(date);
  return {
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    shortDate,
  };
}

export function WeatherHub({
  locations,
  initialLocationId,
  initialBundle,
}: {
  locations: SavedLocationRow[];
  initialLocationId: string | null;
  initialBundle: WeatherBundle | null;
}) {
  const { refreshAll } = useAppData();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialLocationId ?? locations[0]?.id ?? null
  );
  const [bundle, setBundle] = useState<WeatherBundle | null>(initialBundle);
  const [loadingWeather, setLoadingWeather] = useState(false);

  // Yeni konum ekleme paneli
  const [showAddLocation, setShowAddLocation] = useState(
    locations.length === 0
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<LocationSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<ActionState>({
    status: "idle",
    message: "",
  });
  const [isMutating, startMutation] = useTransition();

  const activeLocation =
    locations.find((loc) => loc.id === selectedId) ?? locations[0] ?? null;

  const fetchWeatherForLocation = useCallback(
    async (loc: SavedLocationRow, bypassCache = false) => {
      await Promise.resolve();
      const cacheKey = `yp_weather_v2_${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;

      if (!bypassCache) {
        try {
          const cachedRaw = sessionStorage.getItem(cacheKey);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw) as {
              savedAt: number;
              data: WeatherBundle;
            };
            if (Date.now() - parsed.savedAt < 15 * 60 * 1000) {
              setBundle(parsed.data);
              return;
            }
          }
        } catch {
          // ignore storage errors
        }
      }

      setLoadingWeather(true);
      try {
        const res = await fetch(
          `/api/weather?lat=${encodeURIComponent(String(loc.latitude))}&lon=${encodeURIComponent(String(loc.longitude))}&tz=${encodeURIComponent(loc.timezone)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const data = (await res.json()) as WeatherBundle;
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
        setLoadingWeather(false);
      }
    },
    []
  );

  // Sayfa ilk açıldığında anında yükle + 15 dk'da bir otomatik güncelle
  useEffect(() => {
    if (!activeLocation) return;
    const loc = activeLocation;
    const kick = setTimeout(() => {
      void fetchWeatherForLocation(loc, false);
    }, 0);
    const timer = setInterval(() => {
      void fetchWeatherForLocation(loc, true);
    }, 15 * 60 * 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [activeLocation, fetchWeatherForLocation]);

  function handleSelectLocation(loc: SavedLocationRow) {
    setSelectedId(loc.id);
    void fetchWeatherForLocation(loc, false);
  }

  async function handleLocationSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLocationFeedback({
        status: "error",
        message: "En az 2 karakter girin (ör. Beşiktaş, İzmir, Antalya).",
      });
      return;
    }

    setSearching(true);
    setLocationFeedback({ status: "idle", message: "" });
    try {
      const res = await fetch(
        `/api/locations/search?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as {
        results?: LocationSearchItem[];
        error?: string;
      };
      if (!res.ok) {
        setLocationFeedback({
          status: "error",
          message: data.error ?? "Konum araması başarısız oldu.",
        });
        setSearchResults([]);
      } else {
        setSearchResults(data.results ?? []);
        if ((data.results ?? []).length === 0) {
          setLocationFeedback({
            status: "error",
            message: `"${trimmed}" için eşleşen konum bulunamadı.`,
          });
        }
      }
    } catch {
      setLocationFeedback({
        status: "error",
        message: "Konum servisine şu an ulaşılamıyor.",
      });
    } finally {
      setSearching(false);
    }
  }

  function handleAddLocation(item: LocationSearchItem) {
    startMutation(async () => {
      const res = await saveLocationAction({
        name: item.name,
        district: item.district,
        city: item.city,
        country: item.country,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
        isDefault: locations.length === 0,
      });
      setLocationFeedback(res);
      if (res.status === "success") {
        setSearchResults([]);
        setSearchQuery("");
        setShowAddLocation(false);
        await refreshAll();
        // Yeni eklenen konumun hava durumunu hemen yükle
        await fetchWeatherForLocation({
          id: "temp",
          user_id: "",
          name: item.name,
          district: item.district,
          city: item.city,
          country: item.country,
          latitude: item.latitude,
          longitude: item.longitude,
          timezone: item.timezone,
          is_default: locations.length === 0,
          sort_order: 0,
          created_at: "",
          updated_at: "",
        });
      }
    });
  }

  const current = bundle?.forecast.current ?? null;

  return (
    <div className="space-y-6">
      {/* Üst Başlık ve Konum Yönetimi */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Hava Durumu Merkezi
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Anlık hava, saatlik akış, 5 günlük tahmin ve ayrı gerçekleşmiş son 5
            gün verileri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLocation && (
            <button
              id="btn-refresh-weather"
              type="button"
              onClick={() => void fetchWeatherForLocation(activeLocation, true)}
              disabled={loadingWeather}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingWeather ? "animate-spin" : ""}`}
              />
              Yenile
            </button>
          )}
          <button
            id="btn-toggle-add-location"
            type="button"
            onClick={() => setShowAddLocation((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            {showAddLocation ? (
              <>
                <X className="h-3.5 w-3.5" />
                Kapat
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Konum Ekle
              </>
            )}
          </button>
        </div>
      </div>

      {/* Kayıtlı Konumlar Arası Geçiş Çubuğu */}
      {locations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {locations.map((loc) => {
            const isSelected = activeLocation?.id === loc.id;
            return (
              <div
                key={loc.id}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-sm transition-colors ${
                  isSelected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectLocation(loc)}
                  className="inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>{loc.name}</span>
                  {loc.is_default && (
                    <Star className="h-3 w-3 fill-current opacity-80" />
                  )}
                </button>

                {isSelected && !loc.is_default && (
                  <button
                    type="button"
                    disabled={isMutating}
                    title="Varsayılan konum yap"
                    onClick={() =>
                      startMutation(async () => {
                        const res = await setDefaultLocationAction(loc.id);
                        setLocationFeedback(res);
                        if (res.status === "success") {
                          await refreshAll();
                        }
                      })
                    }
                    className="ml-1 rounded p-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}

                {locations.length > 1 && (
                  <button
                    type="button"
                    disabled={isMutating}
                    title={`${loc.name} konumunu kaldır`}
                    onClick={() =>
                      startMutation(async () => {
                        const res = await deleteLocationAction(loc.id);
                        setLocationFeedback(res);
                        if (res.status === "success") {
                          await refreshAll();
                        }
                        if (selectedId === loc.id) {
                          const nextLoc = locations.find((l) => l.id !== loc.id);
                          if (nextLoc) {
                            handleSelectLocation(nextLoc);
                          }
                        }
                      })
                    }
                    className="ml-0.5 rounded p-0.5 opacity-60 hover:text-[var(--danger)] hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Konum Ekleme Paneli */}
      {showAddLocation && (
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Şehir veya İlçe Ara ve Kaydet
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Birden fazla konum kaydedip aralarında tek tıkla geçiş
            yapabilirsiniz.
          </p>

          <form onSubmit={handleLocationSearch} className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Örn. Kadıköy, Çankaya, Konak, Bursa"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Ara"}
            </button>
          </form>

          {locationFeedback.status !== "idle" && locationFeedback.message && (
            <p
              className={`mt-2.5 text-xs font-medium ${
                locationFeedback.status === "error"
                  ? "text-[var(--danger)]"
                  : "text-[var(--success)]"
              }`}
            >
              {locationFeedback.message}
            </p>
          )}

          {searchResults.length > 0 && (
            <div className="mt-3 divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
              {searchResults.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.label}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleAddLocation(item)}
                    className="rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
                  >
                    Kaydet
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Konum yoksa boş durum */}
      {!activeLocation && (
        <section className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
          <MapPin className="mx-auto h-8 w-8 text-[var(--accent)]" />
          <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
            Henüz Kayıtlı Konumunuz Yok
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Yukarıdaki arama kutusundan şehrinizi veya ilçenizi eklediğinizde
            anlık, saatlik, 5 günlük tahmin ve geçmiş 5 gün gerçekleşmiş veriler
            otomatik yüklenecektir.
          </p>
        </section>
      )}

      {/* Hava Durumu Yükleniyor İskeleti */}
      {activeLocation && !bundle && (
        <div className="space-y-4 animate-pulse">
          <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-64 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
            <div className="h-64 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          </div>
        </div>
      )}

      {/* Hava Durumu İçeriği */}
      {activeLocation && bundle && (
        <>
          {/* Önemli Hava Uyarıları (Yalnızca gerçek eşik aşılırsa gösterilir) */}
          {bundle.forecast.alerts.length > 0 && (
            <section className="space-y-2">
              {bundle.forecast.alerts.map((alert) => (
                <div
                  key={alert.title}
                  className={`flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                    alert.severity === "warning"
                      ? "border-amber-500/40 bg-amber-500/10 text-[var(--text-primary)]"
                      : "border-sky-500/30 bg-sky-500/10 text-[var(--text-primary)]"
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-semibold">{alert.title}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      {alert.description}
                    </p>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* Anlık Hava Durumu Kartı */}
          {current ? (
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--bg-page)] border border-[var(--border-default)]">
                    <WeatherIcon kind={current.icon} className="h-9 w-9" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      {activeLocation.name} · Anlık Hava Durumu
                    </p>
                    <div className="mt-1 flex items-baseline gap-3">
                      <span className="font-mono text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                        {current.temperature.toFixed(1)}°C
                      </span>
                      <span className="text-sm font-medium text-[var(--text-secondary)]">
                        {current.conditionLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right text-xs text-[var(--text-muted)]">
                  <p>15 dk&apos;da bir otomatik güncellenir</p>
                  <p className="mt-0.5 font-mono tabular-nums">
                    Güncelleme:{" "}
                    {new Date(bundle.fetchedAt).toLocaleTimeString("tr-TR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Thermometer className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Hissedilen
                  </div>
                  <p className="mt-1.5 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {current.feelsLike.toFixed(1)}°C
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Droplets className="h-3.5 w-3.5 text-sky-500" />
                    Nem
                  </div>
                  <p className="mt-1.5 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    %{current.humidity}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Wind className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Rüzgâr
                  </div>
                  <p className="mt-1.5 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {Math.round(current.windSpeed)} km/sa
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Hamle: {Math.round(current.windGusts)} km/sa
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Umbrella className="h-3.5 w-3.5 text-sky-500" />
                    Yağış İhtimali
                  </div>
                  <p className="mt-1.5 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    %{current.precipitationProbability}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Gauge className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Basınç
                  </div>
                  <p className="mt-1.5 font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {current.pressureHpa} hPa
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Bulut: %{current.cloudCover}
                  </p>
                </div>

                <div className="rounded-xl bg-[var(--bg-page)] p-3.5">
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Sunrise className="h-3.5 w-3.5 text-amber-500" />
                    Gün / UV
                  </div>
                  <p className="mt-1.5 font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums">
                    {bundle.forecast.todaySummary?.sunrise ?? "--:--"} /{" "}
                    {bundle.forecast.todaySummary?.sunset ?? "--:--"}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                    <Sunset className="h-3 w-3 text-orange-500" />
                    UV: {bundle.forecast.todaySummary?.uvIndexMax ?? 0}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-700 dark:text-red-300">
              {bundle.forecast.errorMessage ??
                "Anlık hava durumu verisi alınamadı."}
            </section>
          )}

          {/* DETAYLI RÜZGÂR TAKİBİ: ANLIK PUSULA + 24 SAAT İLERİYE DÖNÜK + 5 GÜNLÜK */}
          {current && bundle.forecast.hourly24.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
                <div className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      Detaylı Rüzgâr Takibi (Anlık &amp; İleriye Dönük)
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Anlık rüzgâr yönü, ani rüzgâr hamlesi (sağanak) ve
                      önümüzdeki 24 saatlik rüzgâr gidişatı
                    </p>
                  </div>
                </div>
                <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                  {current.windLevelLabel}
                </span>
              </div>

              {/* Anlık Rüzgâr Pusulası + Hız & Hamle Kartları */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                    <Navigation
                      className="h-5 w-5 text-[var(--accent)]"
                      style={{
                        transform: `rotate(${current.windDirectionDegrees}deg)`,
                      }}
                    />
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Anlık Rüzgâr Yönü
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                      {current.windDirectionFull} ({current.windDirectionShort})
                    </p>
                    <p className="font-mono text-[11px] text-[var(--text-muted)]">
                      {Math.round(current.windDirectionDegrees)}° pusula açısı
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Sürekli Rüzgâr Hızı
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                    {Math.round(current.windSpeed)}{" "}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      km/sa
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Şiddet: {current.windLevelLabel}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Ani Rüzgâr Hamlesi (Gust)
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {Math.round(current.windGusts)}{" "}
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      km/sa
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    24 saat en yüksek:{" "}
                    {Math.round(
                      Math.max(
                        ...bundle.forecast.hourly24.map((h) => h.windGusts)
                      )
                    )}{" "}
                    km/sa
                  </p>
                </div>
              </div>

              {/* 24 Saatlik İleriye Dönük Rüzgâr Hızı & Hamle Grafiği */}
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={bundle.forecast.hourly24}
                    margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="windGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gustGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="hourLabel"
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      interval={2}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `${v}`}
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-default)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(val, name) => [
                        `${Math.round(Number(val))} km/sa`,
                        name === "windGusts" ? "Ani Hamle" : "Rüzgâr Hızı",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="windGusts"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fill="url(#gustGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="windSpeed"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fill="url(#windGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Saatlik Yön Okları + Hız/Hamle Şeridi */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {bundle.forecast.hourly24.map((h) => (
                  <div
                    key={`wind_${h.time}`}
                    className="flex min-w-20 shrink-0 flex-col items-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-2.5 py-2.5 text-center"
                  >
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {h.hourLabel}
                    </span>
                    <Navigation
                      className="my-1.5 h-4 w-4 text-[var(--accent)]"
                      style={{
                        transform: `rotate(${h.windDirectionDegrees}deg)`,
                      }}
                    />
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums">
                      {Math.round(h.windSpeed)} km/sa
                    </span>
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 tabular-nums">
                      ↑{Math.round(h.windGusts)} · {h.windDirectionShort}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Saatlik Hava Durumu (24 Saat) */}
          {bundle.forecast.hourly24.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Saatlik Sıcaklık Akışı (24 Saat)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Sıcaklık değişimi, yağış ihtimali ve hava durumu
                  </p>
                </div>
                <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                  Open-Meteo Tahmin
                </span>
              </div>

              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={bundle.forecast.hourly24}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d9488" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="hourLabel"
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      interval={2}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `${v}°`}
                      tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-default)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                      formatter={(val) => [`${Number(val).toFixed(1)}°C`, "Sıcaklık"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="temperature"
                      stroke="#0d9488"
                      strokeWidth={2}
                      fill="url(#tempGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex gap-2.5 overflow-x-auto pb-2">
                {bundle.forecast.hourly24.map((h) => (
                  <div
                    key={h.time}
                    className="flex min-w-20 shrink-0 flex-col items-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2.5 text-center"
                  >
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {h.hourLabel}
                    </span>
                    <WeatherIcon kind={h.icon} className="my-2 h-5 w-5" />
                    <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                      {Math.round(h.temperature)}°
                    </span>
                    <span className="mt-1 text-[11px] text-sky-500 tabular-nums">
                      %{h.precipitationProbability}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* İKİ AYRI BÖLÜM: GELECEK 5 GÜN TAHMİN vs GEÇMİŞ 5 GÜN GERÇEKLEŞMİŞ */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* BÖLÜM A: ÖNÜMÜZDEKİ 5 GÜN TAHMİN */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      Önümüzdeki 5 Gün (Tahmin &amp; Rüzgâr)
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Kaynak: {bundle.forecast.sourceName}
                    </p>
                  </div>
                </div>
                <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                  Gelecek Tahmin
                </span>
              </div>

              {bundle.forecast.next5Days.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--text-muted)]">
                  Tahmin verisi yüklenemedi.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--border-default)]">
                  {bundle.forecast.next5Days.map((day) => {
                    const { weekday, shortDate } = formatDayTr(day.date);
                    return (
                      <div
                        key={day.date}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <WeatherIcon
                            kind={day.icon}
                            className="h-6 w-6 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--text-primary)]">
                              {weekday}{" "}
                              <span className="font-normal text-xs text-[var(--text-muted)]">
                                · {shortDate}
                              </span>
                            </p>
                            <p className="truncate text-xs text-[var(--text-secondary)]">
                              {day.conditionLabel} · Yağış %
                              {day.precipitationProbabilityMax}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                              <Navigation
                                className="h-3 w-3 text-[var(--accent)]"
                                style={{
                                  transform: `rotate(${day.windDirectionDegrees}deg)`,
                                }}
                              />
                              <span>
                                {Math.round(day.windSpeedMax)} km/sa (Hamle{" "}
                                {Math.round(day.windGustsMax)}) ·{" "}
                                {day.windDirectionShort} · {day.windLevelLabel}
                              </span>
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right font-mono text-sm tabular-nums">
                          <span className="font-bold text-[var(--text-primary)]">
                            {Math.round(day.tempMax)}°
                          </span>
                          <span className="mx-1 text-[var(--text-muted)]">/</span>
                          <span className="text-[var(--text-muted)]">
                            {Math.round(day.tempMin)}°
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* BÖLÜM B: SON 5 GÜN GERÇEKLEŞMİŞ HAVA DURUMU */}
            <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-amber-500" />
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      Son 5 Gün (Gerçekleşmiş)
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Kaynak: {bundle.history.sourceName}
                    </p>
                  </div>
                </div>
                <span className="rounded-md bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Gerçek Gözlem
                </span>
              </div>

              {!bundle.history.available ||
              bundle.history.past5Days.length === 0 ? (
                <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-[var(--text-primary)]">
                  {bundle.history.errorMessage ??
                    "Gerçekleşmiş geçmiş hava verisi alınamadı."}
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[var(--border-default)]">
                  {bundle.history.past5Days.map((day) => {
                    const { weekday, shortDate } = formatDayTr(day.date);
                    return (
                      <div
                        key={day.date}
                        className="flex items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <WeatherIcon
                            kind={day.icon}
                            className="h-6 w-6 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--text-primary)]">
                              {weekday}{" "}
                              <span className="font-normal text-xs text-[var(--text-muted)]">
                                · {shortDate}
                              </span>
                            </p>
                            <p className="truncate text-xs text-[var(--text-secondary)]">
                              {day.conditionLabel} · Nem %{day.humidity} ·
                              Yağış {day.precipitationMm} mm · Rüzgâr{" "}
                              {Math.round(day.windSpeed)} km/sa (
                              {day.windDirectionShort})
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right font-mono text-sm tabular-nums">
                          <span className="font-bold text-[var(--text-primary)]">
                            {day.tempMax.toFixed(1)}°
                          </span>
                          <span className="mx-1 text-[var(--text-muted)]">/</span>
                          <span className="text-[var(--text-muted)]">
                            {day.tempMin.toFixed(1)}°
                          </span>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Ort. {day.tempAvg.toFixed(1)}°
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
