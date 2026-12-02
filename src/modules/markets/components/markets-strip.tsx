"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import type { MarketQuote, MarketsBundle } from "@/modules/markets/service";

function formatMarketPrice(q: MarketQuote): string {
  if (q.currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(q.price);
  }
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(q.price);
}

function formatTryWhole(val: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(val);
}

const QUOTE_ICONS: Record<MarketQuote["id"], string> = {
  usd: "$",
  gram_gold: "Au",
  btc: "₿",
  eur: "€",
};

const QUOTE_BADGE_COLORS: Record<MarketQuote["id"], string> = {
  usd: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  gram_gold: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  btc: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  eur: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
};

export function MarketsStrip() {
  const [bundle, setBundle] = useState<MarketsBundle | null>(null);
  const [loading, setLoading] = useState(false);

  const loadMarkets = useCallback(async (bypass = false) => {
    await Promise.resolve();
    const key = "yp_markets_v2";
    if (!bypass) {
      try {
        const raw = sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: MarketsBundle;
          };
          if (
            Array.isArray(parsed.data?.quotes) &&
            parsed.data.quotes.length >= 3 &&
            Date.now() - parsed.savedAt < 2 * 60 * 1000
          ) {
            setBundle(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setLoading(true);
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as MarketsBundle;
        setBundle(data);
        if (Array.isArray(data.quotes) && data.quotes.length > 0) {
          try {
            sessionStorage.setItem(
              key,
              JSON.stringify({ savedAt: Date.now(), data })
            );
          } catch {
            // ignore
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kick = setTimeout(() => {
      void loadMarkets(false);
    }, 0);
    const timer = setInterval(() => {
      void loadMarkets(true);
    }, 2 * 60 * 1000);
    return () => {
      clearTimeout(kick);
      clearInterval(timer);
    };
  }, [loadMarkets]);

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Canlı Piyasalar (Dolar · Gram Altın · BTC · Euro)
        </h2>
        <button
          type="button"
          onClick={() => void loadMarkets(true)}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <RefreshCw
            className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
          />
          {bundle
            ? new Date(bundle.fetchedAt).toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "Yenile"}
        </button>
      </div>

      {!bundle ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 animate-pulse">
          <div className="h-24 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="h-24 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="h-24 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="h-24 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {bundle.quotes.map((q) => {
            const up = q.changePercent >= 0;
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-xs font-bold ${QUOTE_BADGE_COLORS[q.id]}`}
                    >
                      {QUOTE_ICONS[q.id]}
                    </span>
                    <span className="truncate">{q.label}</span>
                  </span>
                </div>

                <div>
                  <p className="font-mono text-lg font-bold tracking-tight text-[var(--text-primary)] tabular-nums sm:text-xl">
                    {formatMarketPrice(q)}
                  </p>
                  {q.secondaryPrice && (
                    <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                      ≈ {formatTryWhole(q.secondaryPrice)}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">{q.subLabel}</span>
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono font-semibold tabular-nums ${
                      up ? "text-[var(--success)]" : "text-[var(--danger)]"
                    }`}
                  >
                    {up ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {up ? "+" : ""}
                    {q.changePercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
