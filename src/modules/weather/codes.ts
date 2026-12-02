export type WeatherIconKind =
  | "sun"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "rain"
  | "snow"
  | "storm";

export interface WeatherConditionMeta {
  label: string;
  icon: WeatherIconKind;
}

export function mapWmoCodeToTurkish(code: number): WeatherConditionMeta {
  if (code === 0) return { label: "Açık", icon: "sun" };
  if (code === 1) return { label: "Az Bulutlu", icon: "partly-cloudy" };
  if (code === 2) return { label: "Parçalı Bulutlu", icon: "partly-cloudy" };
  if (code === 3) return { label: "Çok Bulutlu", icon: "cloudy" };
  if (code === 45 || code === 48) return { label: "Sisli", icon: "fog" };
  if (code >= 51 && code <= 57) return { label: "Çiseleyen Yağmur", icon: "rain" };
  if (code >= 61 && code <= 65) return { label: "Yağmurlu", icon: "rain" };
  if (code === 66 || code === 67) return { label: "Dondurucu Yağmur", icon: "rain" };
  if (code >= 71 && code <= 77) return { label: "Kar Yağışlı", icon: "snow" };
  if (code >= 80 && code <= 82) return { label: "Sağanak Yağışlı", icon: "rain" };
  if (code === 85 || code === 86) return { label: "Kar Sağanağı", icon: "snow" };
  if (code >= 95 && code <= 99) return { label: "Gök Gürültülü Fırtına", icon: "storm" };
  return { label: "Değişken", icon: "partly-cloudy" };
}

export function mapVisualCrossingConditionToTurkish(
  raw: string | undefined
): WeatherConditionMeta {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("thunder") || lower.includes("storm")) {
    return { label: "Gök Gürültülü Fırtına", icon: "storm" };
  }
  if (lower.includes("snow") || lower.includes("ice") || lower.includes("sleet")) {
    return { label: "Kar Yağışlı", icon: "snow" };
  }
  if (lower.includes("rain") || lower.includes("drizzle") || lower.includes("shower")) {
    if (lower.includes("partially")) {
      return { label: "Parçalı Bulutlu ve Yağmurlu", icon: "rain" };
    }
    return { label: "Yağmurlu", icon: "rain" };
  }
  if (lower.includes("fog") || lower.includes("mist")) {
    return { label: "Sisli", icon: "fog" };
  }
  if (lower.includes("overcast")) {
    return { label: "Çok Bulutlu / Kapalı", icon: "cloudy" };
  }
  if (lower.includes("partially cloudy")) {
    return { label: "Parçalı Bulutlu", icon: "partly-cloudy" };
  }
  if (lower.includes("clear")) {
    return { label: "Açık", icon: "sun" };
  }
  return { label: raw || "Gözlemlendi", icon: "partly-cloudy" };
}

const COMPASS_DIRECTIONS = [
  { short: "K", full: "Kuzey" },
  { short: "KD", full: "Kuzeydoğu" },
  { short: "D", full: "Doğu" },
  { short: "GD", full: "Güneydoğu" },
  { short: "G", full: "Güney" },
  { short: "GB", full: "Güneybatı" },
  { short: "B", full: "Batı" },
  { short: "KB", full: "Kuzeybatı" },
] as const;

export function windDegreesToTurkish(degrees: number | null | undefined): {
  short: string;
  full: string;
  degrees: number;
} {
  const normalized = ((Number(degrees ?? 0) % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return {
    ...COMPASS_DIRECTIONS[idx],
    degrees: Math.round(normalized),
  };
}
