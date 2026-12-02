"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  Gamepad2,
  Film,
  Gift,
  Tag,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Tv,
  Star,
} from "lucide-react";
import type {
  GamesHubBundle,
  MediaHubBundle,
} from "@/modules/discover/service";

function formatShortDateTr(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function DiscoverHub() {
  const [tab, setTab] = useState<"games" | "media">("games");
  const [games, setGames] = useState<GamesHubBundle | null>(null);
  const [media, setMedia] = useState<MediaHubBundle | null>(null);
  const [loadingGames, setLoadingGames] = useState(false);
  const [loadingMedia, setLoadingMedia] = useState(false);

  const loadGames = useCallback(async (bypass = false) => {
    await Promise.resolve();
    const key = "yp_discover_games_v1";
    if (!bypass) {
      try {
        const raw = sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: GamesHubBundle;
          };
          if (Date.now() - parsed.savedAt < 30 * 60 * 1000) {
            setGames(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setLoadingGames(true);
    try {
      const res = await fetch("/api/discover/games", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as GamesHubBundle;
        setGames(data);
        try {
          sessionStorage.setItem(
            key,
            JSON.stringify({ savedAt: Date.now(), data })
          );
        } catch {
          // ignore
        }
      }
    } finally {
      setLoadingGames(false);
    }
  }, []);

  const loadMedia = useCallback(async (bypass = false) => {
    await Promise.resolve();
    const key = "yp_discover_media_v1";
    if (!bypass) {
      try {
        const raw = sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: MediaHubBundle;
          };
          if (Date.now() - parsed.savedAt < 30 * 60 * 1000) {
            setMedia(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setLoadingMedia(true);
    try {
      const res = await fetch("/api/discover/media", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as MediaHubBundle;
        setMedia(data);
        try {
          sessionStorage.setItem(
            key,
            JSON.stringify({ savedAt: Date.now(), data })
          );
        } catch {
          // ignore
        }
      }
    } finally {
      setLoadingMedia(false);
    }
  }, []);

  useEffect(() => {
    const kick = setTimeout(() => {
      if (tab === "games" && !games) void loadGames(false);
      if (tab === "media" && !media) void loadMedia(false);
    }, 0);
    return () => clearTimeout(kick);
  }, [tab, games, media, loadGames, loadMedia]);

  const isLoading = tab === "games" ? loadingGames : loadingMedia;

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Sekmeler */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Oyun, Film ve Dizi
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Ücretsiz oyunlar, Steam &amp; Epic indirimleri, yeni çıkacak oyunlar
            ve dijitale yeni düşen filmler / diziler
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setTab("games")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "games"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Oyunlar
            </button>
            <button
              type="button"
              onClick={() => setTab("media")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "media"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              Film &amp; Dizi
            </button>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={() =>
              tab === "games" ? void loadGames(true) : void loadMedia(true)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Yenile
          </button>
        </div>
      </div>

      {/* ================== OYUNLAR SEKMESİ ================== */}
      {tab === "games" && (
        <div className="space-y-6">
          {loadingGames && !games ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
              <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
            </div>
          ) : games ? (
            <>
              {/* 1. Epic Games Ücretsiz Oyunlar */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Gift className="h-4 w-4 text-emerald-500" />
                    Epic Games Ücretsiz Oyunlar
                  </h2>
                  <a
                    href="https://store.epicgames.com/tr/free-games"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    Epic Store <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                {games.epicFreeNow.length === 0 &&
                games.epicUpcomingFree.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-xs text-[var(--text-muted)]">
                    Şu an listelenen ücretsiz Epic Games oyunu bulunamadı.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {[...games.epicFreeNow, ...games.epicUpcomingFree].map(
                      (game) => (
                        <a
                          key={game.id}
                          href={game.storeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="group overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--accent)]"
                        >
                          <div className="relative h-36 w-full bg-[var(--bg-subtle)]">
                            {game.image && (
                              <Image
                                src={game.image}
                                alt={game.title}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            )}
                            <span
                              className={`absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[11px] font-bold text-white shadow ${
                                game.status === "free_now"
                                  ? "bg-emerald-600"
                                  : "bg-blue-600"
                              }`}
                            >
                              {game.status === "free_now"
                                ? "ŞU AN ÜCRETSİZ"
                                : "GELECEK HAFTA ÜCRETSİZ"}
                            </span>
                          </div>
                          <div className="p-3.5 space-y-1">
                            <p className="truncate text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                              {game.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {game.status === "free_now"
                                ? game.endDate
                                  ? `${formatShortDateTr(game.endDate)} tarihine kadar ücretsiz`
                                  : "Ücretsiz alabilirsiniz"
                                : game.startDate
                                  ? `${formatShortDateTr(game.startDate)} tarihinde ücretsiz`
                                  : "Yakında ücretsiz"}
                            </p>
                          </div>
                        </a>
                      )
                    )}
                  </div>
                )}
              </section>

              {/* 2. Steam & Epic İndirime Giren Önemli Oyunlar */}
              <section className="space-y-3">
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Tag className="h-4 w-4 text-[var(--accent)]" />
                  Fiyatı Düşen Önemli Oyunlar (Steam &amp; Epic)
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[...games.steamSpecials, ...games.topDeals]
                    .slice(0, 14)
                    .map((deal) => (
                      <a
                        key={deal.id}
                        href={deal.storeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--accent)]"
                      >
                        <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)]">
                          {deal.image && (
                            <Image
                              src={deal.image}
                              alt={deal.title}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {deal.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium">
                              {deal.store}
                            </span>
                            {deal.metacriticScore && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                                Metacritic {deal.metacriticScore}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="inline-block rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                            -%{deal.discountPercent}
                          </span>
                          <p className="mt-1 font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums">
                            {deal.salePriceText}
                          </p>
                          <p className="font-mono text-[10px] text-[var(--text-muted)] line-through tabular-nums">
                            {deal.normalPriceText}
                          </p>
                        </div>
                      </a>
                    ))}
                </div>
              </section>

              {/* 3. Yeni Çıkacak & Yeni Çıkan Oyunlar */}
              <div className="grid gap-5 lg:grid-cols-2">
                <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                    Yakında Çıkacak Oyunlar (Steam)
                  </h2>
                  <div className="divide-y divide-[var(--border-default)]">
                    {games.comingSoon.slice(0, 8).map((g) => (
                      <a
                        key={g.id}
                        href={g.storeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-3 py-2.5 hover:opacity-85"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative h-10 w-18 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-subtle)]">
                            {g.image && (
                              <Image
                                src={g.image}
                                alt={g.title}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            )}
                          </div>
                          <span className="truncate text-xs font-medium text-[var(--text-primary)] sm:text-sm">
                            {g.title}
                          </span>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
                          {g.priceText}
                        </span>
                      </a>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 space-y-3">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <Gamepad2 className="h-4 w-4 text-emerald-500" />
                    Yeni Çıkan Popüler Oyunlar (Steam)
                  </h2>
                  <div className="divide-y divide-[var(--border-default)]">
                    {games.newReleases.slice(0, 8).map((g) => (
                      <a
                        key={g.id}
                        href={g.storeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-3 py-2.5 hover:opacity-85"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative h-10 w-18 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-subtle)]">
                            {g.image && (
                              <Image
                                src={g.image}
                                alt={g.title}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            )}
                          </div>
                          <span className="truncate text-xs font-medium text-[var(--text-primary)] sm:text-sm">
                            {g.title}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                          {g.priceText}
                        </span>
                      </a>
                    ))}
                  </div>
                </section>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* ================== FİLM & DİZİ SEKMESİ ================== */}
      {tab === "media" && (
        <div className="space-y-6">
          <p className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs text-[var(--text-secondary)]">
            Dijital mağazalara ve resmi yayın platformlarına yeni düşen güncel
            filmler ile bugün yayınlanan yeni dizi bölümleri listelenir.
          </p>

          {loadingMedia && !media ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
              <div className="h-40 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-40 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-40 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
            </div>
          ) : media ? (
            <>
              {/* Dijitale Yeni Düşen Popüler Filmler */}
              <section className="space-y-3">
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Film className="h-4 w-4 text-[var(--accent)]" />
                  Dijitalde Öne Çıkan Yeni Filmler (Türkiye)
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {media.movies.map((m) => (
                    <a
                      key={m.id}
                      href={m.link}
                      target="_blank"
                      rel="noreferrer"
                      className="flex gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--accent)]"
                    >
                      <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)]">
                        {m.poster && (
                          <Image
                            src={m.poster}
                            alt={m.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 text-sm font-semibold text-[var(--text-primary)]">
                          {m.title}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--accent)]">
                          {m.genre}
                          {m.releaseDateLabel ? ` · ${m.releaseDateLabel}` : ""}
                        </p>
                        {m.summary && (
                          <p className="line-clamp-2 text-[11px] text-[var(--text-muted)]">
                            {m.summary}
                          </p>
                        )}
                      </div>
                    </a>
                  ))}
                </div>
              </section>

              {/* Bugün Dijital Platformlarda Yayınlanan Yeni Dizi Bölümleri */}
              <section className="space-y-3">
                <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Tv className="h-4 w-4 text-[var(--accent)]" />
                  Dijital Platformlarda Bugün Yayınlanan Diziler
                </h2>
                {media.seriesEpisodes.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-xs text-[var(--text-muted)]">
                    Bugün için öne çıkan yeni dijital dizi bölümü bulunamadı.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {media.seriesEpisodes.map((ep) => (
                      <a
                        key={ep.id}
                        href={ep.link}
                        target="_blank"
                        rel="noreferrer"
                        className="flex gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--accent)]"
                      >
                        <div className="relative h-22 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)]">
                          {ep.poster && (
                            <Image
                              src={ep.poster}
                              alt={ep.showName}
                              fill
                              unoptimized
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                            {ep.showName}
                          </p>
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            S{ep.season} B{ep.episode} · {ep.episodeTitle}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium">
                              {ep.network}
                            </span>
                            {ep.rating && (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                <Star className="h-3 w-3 fill-current" />
                                {ep.rating.toFixed(1)}
                              </span>
                            )}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
