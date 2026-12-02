"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Download,
} from "lucide-react";
import type { PcSystemBundle } from "@/modules/pc/service";
import type { PcSystemKey } from "@/modules/pc/systems";

function formatTry(val: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

function readInstalled(sys: PcSystemKey): Record<string, string> {
  try {
    const raw = localStorage.getItem(`yp_pc_installed_${sys}`);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeInstalled(sys: PcSystemKey, map: Record<string, string>) {
  try {
    localStorage.setItem(`yp_pc_installed_${sys}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function PcUpdatesAlertCard() {
  const [ceylanBundle, setCeylanBundle] = useState<PcSystemBundle | null>(null);
  const [mustafaBundle, setMustafaBundle] = useState<PcSystemBundle | null>(
    null
  );
  const [ceylanInst, setCeylanInst] = useState<Record<string, string>>({});
  const [mustafaInst, setMustafaInst] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;

    async function loadOne(sys: PcSystemKey): Promise<PcSystemBundle | null> {
      const cacheKey = `yp_pc_bundle_v1_${sys}`;
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: PcSystemBundle;
          };
          if (Date.now() - parsed.savedAt < 15 * 60 * 1000) {
            return parsed.data;
          }
        }
      } catch {
        // ignore
      }

      try {
        const res = await fetch(`/api/pc?system=${sys}`, { cache: "no-store" });
        if (!res.ok) return null;
        const data = (await res.json()) as PcSystemBundle;
        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ savedAt: Date.now(), data })
          );
        } catch {
          // ignore
        }
        return data;
      } catch {
        return null;
      }
    }

    const kick = setTimeout(() => {
      void (async () => {
        if (active) {
          setCeylanInst(readInstalled("ceylan"));
          setMustafaInst(readInstalled("mustafa"));
        }
        const [c, m] = await Promise.all([
          loadOne("ceylan"),
          loadOne("mustafa"),
        ]);
        if (!active) return;
        setCeylanBundle(c);
        setMustafaBundle(m);
      })();
    }, 0);

    return () => {
      active = false;
      clearTimeout(kick);
    };
  }, []);

  function markInstalled(sys: PcSystemKey, updId: string, version: string) {
    if (sys === "ceylan") {
      const next = { ...ceylanInst, [updId]: version };
      setCeylanInst(next);
      writeInstalled("ceylan", next);
    } else {
      const next = { ...mustafaInst, [updId]: version };
      setMustafaInst(next);
      writeInstalled("mustafa", next);
    }
  }

  const liveUpdates =
    ceylanBundle?.liveUpdates ?? mustafaBundle?.liveUpdates ?? [];

  const ceylanPending = liveUpdates.filter(
    (u) => ceylanInst[u.id] !== u.version
  );
  const mustafaPending = liveUpdates.filter(
    (u) => mustafaInst[u.id] !== u.version
  );
  const hasAnyPending = ceylanPending.length > 0 || mustafaPending.length > 0;

  return (
    <section
      className={`w-full min-w-0 overflow-hidden rounded-2xl border bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4 ${
        hasAnyPending
          ? "border-amber-500/45"
          : "border-[var(--border-default)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
        <div className="flex items-center gap-2">
          {hasAnyPending ? (
            <BellRing className="h-4 w-4 text-amber-500" />
          ) : (
            <Cpu className="h-4 w-4 text-[var(--accent)]" />
          )}
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Ceylan &amp; Mustafa PC Sistem Güncellemeleri
          </h2>
          {hasAnyPending ? (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Yeni Güncelleme Mevcut
            </span>
          ) : (
            liveUpdates.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                <CheckCircle2 className="h-3 w-3" />
                İki Sistem de Güncel
              </span>
            )
          )}
        </div>
        <Link
          href="/bilgisayar"
          prefetch
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
        >
          Tüm Parçalar &amp; BIOS <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {!ceylanBundle && !mustafaBundle ? (
        <div className="grid gap-3 md:grid-cols-2 animate-pulse">
          <div className="h-24 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-24 rounded-xl bg-[var(--bg-subtle)]" />
        </div>
      ) : (
        <>
          {/* İki Sistemin Canlı Değer Özeti */}
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                key: "ceylan" as const,
                bundle: ceylanBundle,
                pending: ceylanPending,
                label: "Ceylan Gencer PC",
                spec: "Ryzen 7 9850X3D · RTX 5080 · MSI X870E",
              },
              {
                key: "mustafa" as const,
                bundle: mustafaBundle,
                pending: mustafaPending,
                label: "Mustafa Gencer PC",
                spec: "Ryzen 7 7800X3D · RTX 5080 · ASUS X870",
              },
            ].map((sys) => (
              <div
                key={sys.key}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {sys.label}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {sys.spec}
                    </p>
                  </div>
                  {sys.bundle && (
                    <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                      {formatTry(sys.bundle.totalValueTry)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {sys.pending.length === 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--success)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Güncel
                    </span>
                  ) : (
                    sys.pending.map((u) => (
                      <div
                        key={`${sys.key}_${u.id}`}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          <strong>{u.component.split("·")[1]?.trim() || u.component}:</strong>{" "}
                          {u.version}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={u.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent)] hover:underline"
                          >
                            <Download className="h-3 w-3" />
                            İndir
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              markInstalled(sys.key, u.id, u.version)
                            }
                            className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                          >
                            Kurdum
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
