"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Shield, Trophy } from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import type { SportsDayBundle } from "@/modules/sports/types";

function getTodayIstanbulIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function DashboardMatchesCard() {
  const { favoriteTeams } = useAppData();
  const [bundle, setBundle] = useState<SportsDayBundle | null>(null);
  const [loaded, setLoaded] = useState(false);

  const todayIso = useMemo(() => getTodayIstanbulIso(), []);

  useEffect(() => {
    let active = true;
    const cacheKey = `yp_sports_v1_${todayIso}`;

    async function load() {
      await Promise.resolve();
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: SportsDayBundle;
          };
          if (Date.now() - parsed.savedAt < 60 * 1000) {
            if (active) {
              setBundle(parsed.data);
              setLoaded(true);
            }
            return;
          }
        }
      } catch {
        // ignore
      }

      try {
        const res = await fetch(`/api/sports/matches?date=${todayIso}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as SportsDayBundle;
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
      } finally {
        if (active) setLoaded(true);
      }
    }

    const kick = setTimeout(() => {
      void load();
    }, 0);

    return () => {
      active = false;
      clearTimeout(kick);
    };
  }, [todayIso]);

  const favIds = useMemo(
    () => new Set(favoriteTeams.map((t) => t.external_team_id)),
    [favoriteTeams]
  );

  const displayMatches = useMemo(() => {
    const list = bundle?.matches ?? [];
    if (list.length === 0) return [];
    const favs = list.filter(
      (m) => favIds.has(m.homeTeam.id) || favIds.has(m.awayTeam.id)
    );
    if (favs.length > 0) return favs.slice(0, 4);
    const live = list.filter((m) => m.isLive);
    if (live.length > 0) return live.slice(0, 4);
    return list.slice(0, 4);
  }, [bundle, favIds]);

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Trophy className="h-4 w-4 text-[var(--accent)]" />
          Bugünün Maçları
          {bundle && bundle.liveCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
              {bundle.liveCount} Canlı
            </span>
          )}
        </span>
        <Link
          href="/spor"
          prefetch
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
        >
          Fikstür <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {!loaded ? (
        <div className="mt-3 space-y-2 animate-pulse">
          <div className="h-9 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-9 rounded-lg bg-[var(--bg-subtle)]" />
        </div>
      ) : displayMatches.length === 0 ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--text-muted)]">
            Bugün takip edilen liglerde maç yok.
          </p>
          <Link
            href="/spor"
            prefetch
            className="text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            5 Günlük Fikstür →
          </Link>
        </div>
      ) : (
        <div className="mt-2 divide-y divide-[var(--border-default)]">
          {displayMatches.map((m) => (
            <Link
              key={m.id}
              href="/spor"
              prefetch
              className="flex items-center justify-between gap-3 py-2.5 text-sm hover:opacity-85"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[11px] text-[var(--text-muted)]">
                  {m.leagueFlag} {m.leagueShortName}
                </p>
                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  {m.homeTeam.logo ? (
                    <Image
                      src={m.homeTeam.logo}
                      alt={m.homeTeam.shortName}
                      width={16}
                      height={16}
                      unoptimized
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  ) : (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  )}
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {m.homeTeam.shortName}
                  </span>
                  <span className="text-[var(--text-muted)]">-</span>
                  {m.awayTeam.logo ? (
                    <Image
                      src={m.awayTeam.logo}
                      alt={m.awayTeam.shortName}
                      width={16}
                      height={16}
                      unoptimized
                      className="h-4 w-4 shrink-0 object-contain"
                    />
                  ) : (
                    <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  )}
                  <span className="truncate font-medium text-[var(--text-primary)]">
                    {m.awayTeam.shortName}
                  </span>
                </div>
              </div>

              <div className="shrink-0 text-right font-mono text-xs tabular-nums">
                {m.state === "pre" ? (
                  <span className="font-semibold text-[var(--text-primary)]">
                    {m.kickoffTimeTr}
                  </span>
                ) : (
                  <div>
                    <p
                      className={`font-bold ${
                        m.isLive
                          ? "text-red-600 dark:text-red-400"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      {m.homeTeam.score ?? 0} - {m.awayTeam.score ?? 0}
                    </p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {m.statusText}
                    </p>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
