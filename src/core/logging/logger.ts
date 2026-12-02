export type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  level: LogLevel;
  module: string;
  message: string;
  metadata?: Record<string, unknown>;
}

/**
 * Yapılandırılmış sunucu/istemci hata ve olay kaydı.
 * Faz 1 sonrasında kritik hatalar ayrıca app_error_logs tablosuna da yazılır.
 */
export function logEvent(entry: LogEntry) {
  const payload = {
    timestamp: new Date().toISOString(),
    ...entry,
  };

  if (entry.level === "error") {
    console.error("[YaşamPanelim]", JSON.stringify(payload));
  } else if (entry.level === "warn") {
    console.warn("[YaşamPanelim]", JSON.stringify(payload));
  } else {
    console.info("[YaşamPanelim]", JSON.stringify(payload));
  }
}
