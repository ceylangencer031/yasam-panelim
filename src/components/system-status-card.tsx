"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Database,
  ShieldCheck,
  KeyRound,
} from "lucide-react";

export interface HealthPayload {
  status: string;
  app: string;
  version: string;
  phase: string;
  supabase: {
    configured: boolean;
    serviceRoleConfigured: boolean;
    connected: boolean;
    schemaReady: boolean;
    message: string;
  };
  timestamp: string;
}

export function SystemStatusCard({
  initialHealth,
}: {
  initialHealth: HealthPayload;
}) {
  const [health, setHealth] = useState<HealthPayload>(initialHealth);
  const [checking, setChecking] = useState(false);

  async function refreshHealth() {
    setChecking(true);
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const data = (await response.json()) as HealthPayload;
      setHealth(data);
    } catch {
      setHealth((prev) => ({
        ...prev,
        status: "degraded",
        supabase: {
          ...prev.supabase,
          connected: false,
          message: "Sağlık kontrolü isteği sırasında ağ hatası oluştu.",
        },
        timestamp: new Date().toISOString(),
      }));
    } finally {
      setChecking(false);
    }
  }

  const checks = [
    {
      label: "Supabase Ortam Anahtarları (.env.local)",
      ok: health.supabase.configured,
      detail: health.supabase.configured
        ? "URL ve genel anahtar tanımlı"
        : "Henüz girilmedi",
      icon: KeyRound,
    },
    {
      label: "Veritabanı Bağlantısı",
      ok: health.supabase.connected,
      detail: health.supabase.connected
        ? "Supabase PostgreSQL erişilebilir"
        : "Bağlantı bekleniyor",
      icon: Database,
    },
    {
      label: "Tablolar ve RLS Güvenlik Şeması",
      ok: health.supabase.schemaReady,
      detail: health.supabase.schemaReady
        ? "0001_initial_schema.sql kurulu"
        : "SQL migration çalıştırılmayı bekliyor",
      icon: ShieldCheck,
    },
  ];

  const allReady =
    health.supabase.configured &&
    health.supabase.connected &&
    health.supabase.schemaReady;

  return (
    <section
      aria-label="Sistem Sağlık Durumu"
      className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-default)] pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Altyapı ve Veritabanı Durumu
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Gerçek zamanlı sunucu kontrolü (<code className="font-mono text-xs">/api/health</code>)
          </p>
        </div>

        <button
          id="btn-refresh-health"
          type="button"
          onClick={refreshHealth}
          disabled={checking}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
          {checking ? "Kontrol Ediliyor..." : "Bağlantıyı Şimdi Test Et"}
        </button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {checks.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="flex flex-col justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <Icon className="h-4 w-4 text-[var(--text-muted)]" />
                {item.ok ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--success)]">
                    <CheckCircle2 className="h-4 w-4" />
                    Hazır
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--warning)]">
                    <AlertTriangle className="h-4 w-4" />
                    Bekliyor
                  </span>
                )}
              </div>
              <div className="mt-3">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {item.label}
                </p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {item.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={`mt-4 rounded-xl border p-4 text-sm ${
          allReady
            ? "border-emerald-500/30 bg-emerald-500/5 text-[var(--text-primary)]"
            : "border-amber-500/30 bg-amber-500/5 text-[var(--text-primary)]"
        }`}
      >
        <p className="font-medium">
          {allReady
            ? "Supabase bağlantısı, veritabanı şeması ve güvenlik politikaları (RLS) aktif."
            : health.supabase.message}
        </p>
        <p className="mt-1 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          Son kontrol: {new Date(health.timestamp).toLocaleString("tr-TR")} · Sürüm{" "}
          {health.version}
        </p>
      </div>
    </section>
  );
}
