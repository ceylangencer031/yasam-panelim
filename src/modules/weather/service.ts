import { logEvent } from "@/core/logging/logger";
import {
  mapVisualCrossingConditionToTurkish,
  mapWmoCodeToTurkish,
  windDegreesToTurkish,
  type WeatherIconKind,
} from "./codes";

export interface CurrentWeatherData {
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windGusts: number;
  windLevelLabel: string;
  windDirectionShort: string;
  windDirectionFull: string;
  windDirectionDegrees: number;
  pressureHpa: number;
  cloudCover: number;
  precipitationProbability: number;
  conditionLabel: string;
  icon: WeatherIconKind;
  observedAt: string;
}

export interface HourlyForecastPoint {
  time: string;
  hourLabel: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  precipitationProbability: number;
  windSpeed: number;
  windGusts: number;
  windDirectionShort: string;
  windDirectionDegrees: number;
  conditionLabel: string;
  icon: WeatherIconKind;
}

export interface DailyForecastPoint {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
  windGustsMax: number;
  windLevelLabel: string;
  windDirectionShort: string;
  windDirectionFull: string;
  windDirectionDegrees: number;
  uvIndexMax: number;
  sunrise: string | null;
  sunset: string | null;
  conditionLabel: string;
  icon: WeatherIconKind;
  dataType: "forecast";
}

export interface HistoricalWeatherDay {
  date: string;
  tempMax: number;
  tempMin: number;
  tempAvg: number;
  feelsLikeAvg: number;
  humidity: number;
  windSpeed: number;
  windDirectionShort: string;
  windDirectionFull: string;
  precipitationMm: number;
  conditionLabel: string;
  icon: WeatherIconKind;
  sourceType: "observed" | "mixed";
  dataType: "historical";
}

export interface WeatherAlertItem {
  severity: "warning" | "info";
  title: string;
  description: string;
}

export interface WeatherBundle {
  forecast: {
    available: boolean;
    sourceName: string;
    errorMessage?: string;
    current: CurrentWeatherData | null;
    hourly24: HourlyForecastPoint[];
    todaySummary: DailyForecastPoint | null;
    next5Days: DailyForecastPoint[];
    alerts: WeatherAlertItem[];
  };
  history: {
    available: boolean;
    sourceName: string;
    errorMessage?: string;
    past5Days: HistoricalWeatherDay[];
  };
  fetchedAt: string;
}

export function windSpeedToBeaufortTr(kmh: number): string {
  if (kmh < 6) return "Sakin";
  if (kmh < 12) return "Hafif Esinti";
  if (kmh < 20) return "Tatlı Esinti";
  if (kmh < 29) return "Orta Rüzgâr";
  if (kmh < 39) return "Sertçe Rüzgâr";
  if (kmh < 50) return "Kuvvetli Rüzgâr";
  if (kmh < 62) return "Fırtınamsı Rüzgâr";
  return "Fırtına";
}

function formatDateOffsetUtc(daysOffset: number): string {
  const now = new Date();
  const target = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysOffset)
  );
  return target.toISOString().slice(0, 10);
}

function buildWeatherAlerts(
  current: CurrentWeatherData,
  next5Days: DailyForecastPoint[]
): WeatherAlertItem[] {
  const alerts: WeatherAlertItem[] = [];

  if (current.windSpeed >= 40 || current.windGusts >= 55) {
    alerts.push({
      severity: "warning",
      title: "Kuvvetli Rüzgâr Uyarısı",
      description: `Anlık rüzgâr ${Math.round(current.windSpeed)} km/sa, ani hamle ${Math.round(current.windGusts)} km/sa (${current.windDirectionFull}). Açık alanlarda dikkatli olun.`,
    });
  }

  if (current.temperature <= 0) {
    alerts.push({
      severity: "warning",
      title: "Don ve Buzlanma Riski",
      description: `Sıcaklık ${current.temperature.toFixed(1)}°C seviyesinde. Buzlanmaya karşı tedbirli olun.`,
    });
  } else if (current.temperature >= 38) {
    alerts.push({
      severity: "warning",
      title: "Aşırı Sıcaklık Uyarısı",
      description: `Sıcaklık ${current.temperature.toFixed(1)}°C. Öğle saatlerinde güneşten korunmaya dikkat edin.`,
    });
  }

  const heavyRainDay = next5Days.find(
    (d) => d.precipitationProbabilityMax >= 80
  );
  if (heavyRainDay) {
    alerts.push({
      severity: "info",
      title: "Yüksek Yağış İhtimali",
      description: `${heavyRainDay.date} tarihinde yağış ihtimali %${heavyRainDay.precipitationProbabilityMax} olarak öngörülüyor.`,
    });
  }

  return alerts;
}

interface OpenMeteoResponse {
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_gusts_10m?: number;
    wind_direction_10m: number;
    surface_pressure?: number;
    cloud_cover?: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
    wind_speed_10m: number[];
    wind_gusts_10m?: number[];
    wind_direction_10m?: number[];
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max?: number[];
    wind_direction_10m_dominant: number[];
    uv_index_max?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

export async function fetchForecastFromOpenMeteo(
  latitude: number,
  longitude: number,
  timezone = "Europe/Istanbul"
): Promise<WeatherBundle["forecast"]> {
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", latitude.toFixed(4));
    url.searchParams.set("longitude", longitude.toFixed(4));
    url.searchParams.set("timezone", timezone);
    url.searchParams.set("forecast_days", "6");
    url.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,surface_pressure,cloud_cover"
    );
    url.searchParams.set(
      "hourly",
      "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m"
    );
    url.searchParams.set(
      "daily",
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,uv_index_max,sunrise,sunset"
    );

    const response = await fetch(url.toString(), {
      next: { revalidate: 1800 }, // 30 dakika sunucu önbelleği
    });

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const raw = (await response.json()) as OpenMeteoResponse;
    if (!raw.current || !raw.hourly || !raw.daily) {
      throw new Error("Eksik tahmin yanıtı alındı.");
    }

    const currentHourPrefix = raw.current.time.slice(0, 13);
    const startIdx = Math.max(
      raw.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix)),
      0
    );

    const currentPrecipProb =
      raw.hourly.precipitation_probability[startIdx] ?? 0;
    const currentMeta = mapWmoCodeToTurkish(raw.current.weather_code);
    const currentWind = windDegreesToTurkish(raw.current.wind_direction_10m);
    const curWindSpeed = Number(raw.current.wind_speed_10m);
    const curWindGusts = Number(raw.current.wind_gusts_10m ?? curWindSpeed);

    const current: CurrentWeatherData = {
      temperature: Number(raw.current.temperature_2m),
      feelsLike: Number(raw.current.apparent_temperature),
      humidity: Math.round(Number(raw.current.relative_humidity_2m)),
      windSpeed: curWindSpeed,
      windGusts: curWindGusts,
      windLevelLabel: windSpeedToBeaufortTr(curWindSpeed),
      windDirectionShort: currentWind.short,
      windDirectionFull: currentWind.full,
      windDirectionDegrees: currentWind.degrees,
      pressureHpa: Math.round(Number(raw.current.surface_pressure ?? 1013)),
      cloudCover: Math.round(Number(raw.current.cloud_cover ?? 0)),
      precipitationProbability: Math.round(Number(currentPrecipProb)),
      conditionLabel: currentMeta.label,
      icon: currentMeta.icon,
      observedAt: raw.current.time,
    };

    const hourly24: HourlyForecastPoint[] = raw.hourly.time
      .slice(startIdx, startIdx + 24)
      .map((timeStr, i) => {
        const idx = startIdx + i;
        const meta = mapWmoCodeToTurkish(raw.hourly!.weather_code[idx] ?? 0);
        const wSpeed = Number(raw.hourly!.wind_speed_10m[idx] ?? 0);
        const wGusts = Number(raw.hourly!.wind_gusts_10m?.[idx] ?? wSpeed);
        const wDir = windDegreesToTurkish(
          raw.hourly!.wind_direction_10m?.[idx] ?? 0
        );
        return {
          time: timeStr,
          hourLabel: timeStr.slice(11, 16),
          temperature: Number(raw.hourly!.temperature_2m[idx] ?? 0),
          feelsLike: Number(raw.hourly!.apparent_temperature[idx] ?? 0),
          humidity: Math.round(Number(raw.hourly!.relative_humidity_2m[idx] ?? 0)),
          precipitationProbability: Math.round(
            Number(raw.hourly!.precipitation_probability[idx] ?? 0)
          ),
          windSpeed: wSpeed,
          windGusts: wGusts,
          windDirectionShort: wDir.short,
          windDirectionDegrees: wDir.degrees,
          conditionLabel: meta.label,
          icon: meta.icon,
        };
      });

    const dailyAll: DailyForecastPoint[] = raw.daily.time.map((dateStr, i) => {
      const meta = mapWmoCodeToTurkish(raw.daily!.weather_code[i] ?? 0);
      const wind = windDegreesToTurkish(
        raw.daily!.wind_direction_10m_dominant[i] ?? 0
      );
      const maxWind = Number(raw.daily!.wind_speed_10m_max[i] ?? 0);
      const maxGust = Number(raw.daily!.wind_gusts_10m_max?.[i] ?? maxWind);
      return {
        date: dateStr,
        tempMax: Number(raw.daily!.temperature_2m_max[i] ?? 0),
        tempMin: Number(raw.daily!.temperature_2m_min[i] ?? 0),
        precipitationProbabilityMax: Math.round(
          Number(raw.daily!.precipitation_probability_max[i] ?? 0)
        ),
        windSpeedMax: maxWind,
        windGustsMax: maxGust,
        windLevelLabel: windSpeedToBeaufortTr(maxWind),
        windDirectionShort: wind.short,
        windDirectionFull: wind.full,
        windDirectionDegrees: wind.degrees,
        uvIndexMax: Math.round(Number(raw.daily!.uv_index_max?.[i] ?? 0) * 10) / 10,
        sunrise: raw.daily!.sunrise?.[i]?.slice(11, 16) ?? null,
        sunset: raw.daily!.sunset?.[i]?.slice(11, 16) ?? null,
        conditionLabel: meta.label,
        icon: meta.icon,
        dataType: "forecast",
      };
    });

    const todaySummary = dailyAll[0] ?? null;
    // Önümüzdeki 5 gün (yarından itibaren 5 gün)
    const next5Days = dailyAll.slice(1, 6);
    const alerts = buildWeatherAlerts(current, next5Days);

    return {
      available: true,
      sourceName: "Open-Meteo Tahmin API",
      current,
      hourly24,
      todaySummary,
      next5Days,
      alerts,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent({
      level: "error",
      module: "weather",
      message: "Open-Meteo tahmin verisi alınamadı",
      metadata: { latitude, longitude, error: message },
    });
    return {
      available: false,
      sourceName: "Open-Meteo Tahmin API",
      errorMessage: "Tahmin servisine şu an ulaşılamıyor. Lütfen tekrar deneyin.",
      current: null,
      hourly24: [],
      todaySummary: null,
      next5Days: [],
      alerts: [],
    };
  }
}

interface VisualCrossingDay {
  datetime: string;
  tempmax?: number;
  tempmin?: number;
  temp?: number;
  feelslike?: number;
  humidity?: number;
  windspeed?: number;
  winddir?: number;
  precip?: number;
  conditions?: string;
  source?: string;
}

export async function fetchObservedHistoryFromVisualCrossing(
  latitude: number,
  longitude: number
): Promise<WeatherBundle["history"]> {
  const apiKey = process.env.VISUAL_CROSSING_API_KEY?.trim();

  if (!apiKey) {
    return {
      available: false,
      sourceName: "Visual Crossing Geçmiş Gözlem API",
      errorMessage:
        "Geçmiş hava durumu API anahtarı (VISUAL_CROSSING_API_KEY) sunucuda tanımlı değil.",
      past5Days: [],
    };
  }

  try {
    // Son 5 günün GERÇEKLEŞMİŞ tarih aralığı (5 gün önce -> dün)
    const startDate = formatDateOffsetUtc(-5);
    const endDate = formatDateOffsetUtc(-1);
    const latRound = latitude.toFixed(2);
    const lonRound = longitude.toFixed(2);

    const url = new URL(
      `https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline/${latRound},${lonRound}/${startDate}/${endDate}`
    );
    url.searchParams.set("unitGroup", "metric");
    url.searchParams.set("include", "days");
    url.searchParams.set("contentType", "json");
    url.searchParams.set("key", apiKey);

    // Geçmiş günün havası değişmediği için 24 saat sunucu önbelleği (ücretsiz kotayı korur)
    const response = await fetch(url.toString(), {
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      throw new Error(`Visual Crossing HTTP ${response.status}`);
    }

    const raw = (await response.json()) as { days?: VisualCrossingDay[] };
    const days = raw.days ?? [];

    const past5Days: HistoricalWeatherDay[] = days
      .filter((d) => d.source !== "fcst")
      .map((d): HistoricalWeatherDay => {
        const meta = mapVisualCrossingConditionToTurkish(d.conditions);
        const wind = windDegreesToTurkish(d.winddir ?? 0);
        return {
          date: d.datetime,
          tempMax: Number(d.tempmax ?? 0),
          tempMin: Number(d.tempmin ?? 0),
          tempAvg: Number(d.temp ?? 0),
          feelsLikeAvg: Number(d.feelslike ?? d.temp ?? 0),
          humidity: Math.round(Number(d.humidity ?? 0)),
          windSpeed: Number(d.windspeed ?? 0),
          windDirectionShort: wind.short,
          windDirectionFull: wind.full,
          precipitationMm: Math.round(Number(d.precip ?? 0) * 10) / 10,
          conditionLabel: meta.label,
          icon: meta.icon,
          sourceType: d.source === "obs" ? "observed" : "mixed",
          dataType: "historical",
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      available: true,
      sourceName: "Visual Crossing Geçmiş Gözlem API",
      past5Days,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent({
      level: "error",
      module: "weather",
      message: "Visual Crossing geçmiş hava verisi alınamadı",
      metadata: { latitude, longitude, error: message },
    });
    return {
      available: false,
      sourceName: "Visual Crossing Geçmiş Gözlem API",
      errorMessage:
        "Gerçekleşmiş geçmiş hava verisi şu an alınamadı. Tahmin verileriyle karıştırılmaması için boş bırakıldı.",
      past5Days: [],
    };
  }
}

export async function getWeatherBundle(
  latitude: number,
  longitude: number,
  timezone = "Europe/Istanbul"
): Promise<WeatherBundle> {
  const [forecast, history] = await Promise.all([
    fetchForecastFromOpenMeteo(latitude, longitude, timezone),
    fetchObservedHistoryFromVisualCrossing(latitude, longitude),
  ]);

  return {
    forecast,
    history,
    fetchedAt: new Date().toISOString(),
  };
}
