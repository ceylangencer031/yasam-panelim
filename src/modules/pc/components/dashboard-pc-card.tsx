"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BellRing, CheckCircle2, Cpu } from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import { defaultPcSystemForEmail } from "@/modules/pc/systems";
import type { PcSystemBundle } from "@/modules/pc/service";

function formatTry(val: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

export function DashboardPcCard() {
  const { user } = useAppData();
  const sysKey = useMemo(
    () => defaultPcSystemForEmail(user?.email),
    [user?.email]
  );

  const [bundle, setBundle] = useState<PcSystemBundle | null>(null);
  const [installedMap, setInstalledMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    const cacheKey = `yp_pc_bundle_v1_${sysKey}`;

    async function load() {
      await Promise.resolve();
      try {
        const instRaw = localStorage.getItem(`yp_pc_installed_${sysKey}`);
        if (instRaw && active) {
          setInstalledMap(JSON.parse(instRaw) as Record<string, string>);
        }
      } catch {
        // ignore
      }

      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: PcSystemBundle;
          };
          if (Date.now() - parsed.savedAt < 15 * 60 * 1000) {
            if (active) setBundle(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }

      try {
        const res = await fetch(`/api/pc?system=${sysKey}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as PcSystemBundle;
          if (active) setBundle(data);
          try {
            sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ savedAt: Date.now(), data })
            );
          } catch {
            // ignore
          }
        }
      } catch {
        // ignore
      }
    }

    const kick = setTimeout(() => {
      void load();
    }, 0);

    return () => {
      active = false;
      clearTimeout(kick);
    };
  }, [sysKey]);

  const pendingUpdates = useMemo(() => {
    if (!bundle) return [];
    return bundle.liveUpdates.filter((u) => installedMap[u.id] !== u.version);
  }, [bundle, installedMap]);

  return (
    <Link
      href="/bilgisayar"
      prefetch
      className="block rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Cpu className="h-4 w-4 text-[var(--accent)]" />
          Bilgisayarım
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
          Detaylar <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>

      {!bundle ? (
        <div className="mt-3 h-12 animate-pulse rounded-xl bg-[var(--bg-subtle)]" />
      ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">
              {bundle.ownerName} · Güncel Sistem Değeri
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {formatTry(bundle.totalValueTry)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {bundle.headline}
            </p>
          </div>

          <div className="text-right">
            {pendingUpdates.length > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <BellRing className="h-3.5 w-3.5" />
                {pendingUpdates[0].component.includes("RTX")
                  ? `NVIDIA ${pendingUpdates[0].version}`
                  : `${pendingUpdates.length} Yeni Güncelleme`}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Sürücüler Güncel
              </span>
            )}
          </div>
        </div>
      )}
    </Link>
  );
}
