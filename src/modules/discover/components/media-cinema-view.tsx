"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Bookmark,
  BookmarkCheck,
  Calendar,
  ExternalLink,
  Film,
  Info,
  Play,
  Search,
  Sparkles,
  Star,
  Trophy,
  Tv,
  X,
} from "lucide-react";
import type {
  MediaCardItem,
  MediaHubBundle,
} from "@/modules/discover/service";

type CinemaSubTab =
  | "upcoming_movies"
  | "upcoming_series"
  | "now_playing"
  | "series"
  | "awarded"
  | "watchlist";

const WATCHLIST_STORAGE_KEY = "yonetim_media_watchlist_v1";

function loadStoredWatchlist(): MediaCardItem[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is MediaCardItem =>
        Boolean(x) && typeof x === "object" && typeof (x as MediaCardItem).id === "string"
    );
  } catch {
    return [];
  }
}

export function MediaCinemaView({ media }: { media: MediaHubBundle }) {
  const [subTab, setSubTab] = useState<CinemaSubTab>("upcoming_movies");
  const [query, setQuery] = useState("");
  const [onlyAwarded, setOnlyAwarded] = useState(false);
  const [watchlist, setWatchlist] = useState<MediaCardItem[]>([]);
  const [activeTrailer, setActiveTrailer] = useState<MediaCardItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setWatchlist(loadStoredWatchlist());
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!activeTrailer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveTrailer(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTrailer]);

  const watchlistIds = useMemo(
    () => new Set(watchlist.map((item) => item.id)),
    [watchlist]
  );

  const toggleWatchlist = (item: MediaCardItem) => {
    setWatchlist((prev) => {
      const exists = prev.some((x) => x.id === item.id);
      const next = exists ? prev.filter((x) => x.id !== item.id) : [item, ...prev];
      try {
        localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const activeItems = useMemo(() => {
    let base: MediaCardItem[] = [];
    if (subTab === "upcoming_movies") base = media.upcomingMovies ?? [];
    else if (subTab === "upcoming_series") base = media.upcomingSeries ?? [];
    else if (subTab === "now_playing") base = media.nowPlayingMovies ?? [];
    else if (subTab === "series") base = media.series ?? [];
    else if (subTab === "awarded") base = media.awardedPicks ?? [];
    else base = watchlist;

    const q = query.trim().toLocaleLowerCase("tr-TR");
    return base.filter((item) => {
      if (onlyAwarded && !item.awards) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.originalTitle ?? ""} ${item.genre} ${item.awards ?? ""} ${item.network ?? ""}`.toLocaleLowerCase("tr-TR");
      return hay.includes(q);
    });
  }, [media, subTab, watchlist, query, onlyAwarded]);

  const tabs: { id: CinemaSubTab; label: string; count: number; icon: typeof Film }[] = [
    { id: "upcoming_movies", label: "Yakında Filmler", count: media.upcomingMovies?.length ?? 0, icon: Calendar },
    { id: "upcoming_series", label: "Yakında Diziler", count: media.upcomingSeries?.length ?? 0, icon: Tv },
    { id: "now_playing", label: "Vizyonda & Yeni", count: media.nowPlayingMovies?.length ?? 0, icon: Film },
    { id: "series", label: "Popüler Diziler", count: media.series?.length ?? 0, icon: Tv },
    { id: "awarded", label: "Ödüllü & Yüksek IMDb", count: media.awardedPicks?.length ?? 0, icon: Trophy },
    { id: "watchlist", label: "İzleme Listem", count: watchlist.length, icon: Bookmark },
  ];

  return (
    <div className="space-y-5">
      {/* Üst Bilgilendirme / API Zenginleştirme Notu */}
      {(!media.tmdbConfigured || !media.omdbConfigured) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
          <p className="leading-relaxed">
            Şu an ücretsiz açık kaynak verileri (iTunes fragmanları + TVMaze IMDb bağlantıları) gösteriliyor.
            Vercel ortam değişkenlerine ücretsiz <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[11px]">TMDB_API_KEY</code> ve{" "}
            <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 font-mono text-[11px]">OMDB_API_KEY</code> eklediğinizde
            Türkiye vizyon takvimi, YouTube gömülü fragmanlar, canlı IMDb puanları ve Oscar/Emmy ödülleri otomatik aktif olur.
          </p>
        </div>
      )}

      {/* Alt Sekmeler + Arama */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-sm"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Film, dizi, tür veya ödül ara..."
              className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyAwarded((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
              onlyAwarded
                ? "border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-amber-500/40"
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Sadece Ödüllüler
          </button>
        </div>
      </div>

      {/* Film & Dizi Kartları */}
      {activeItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            {subTab === "watchlist"
              ? "İzleme listeniz henüz boş"
              : "Bu filtreye uygun film veya dizi bulunamadı"}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {subTab === "watchlist"
              ? "Beğendiğiniz yapımların üzerindeki kaydet ikonuna tıklayarak listenize ekleyebilirsiniz."
              : "Arama metnini veya ödül filtresini temizleyip tekrar deneyin."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeItems.map((item) => {
            const isSaved = watchlistIds.has(item.id);
            const hasInlineTrailer = Boolean(item.youtubeTrailerKey || item.previewVideoUrl);
            const ratingLabel = item.imdbRating
              ? `IMDb ${item.imdbRating}`
              : item.tmdbRating
                ? `Puan ${item.tmdbRating.toFixed(1)}`
                : null;

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] transition-all hover:border-[var(--accent)] hover:shadow-md"
              >
                {/* Üst Kısım: Poster + Temel Bilgiler */}
                <div className="flex gap-3.5 p-3.5">
                  {/* Poster */}
                  <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)]">
                    {item.poster ? (
                      <Image
                        src={item.poster}
                        alt={item.title}
                        fill
                        unoptimized
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        {item.kind === "series" ? (
                          <Tv className="h-7 w-7 opacity-40" />
                        ) : (
                          <Film className="h-7 w-7 opacity-40" />
                        )}
                      </div>
                    )}

                    {/* Fragman Hızlı Oynat Overlay */}
                    {hasInlineTrailer && (
                      <button
                        type="button"
                        onClick={() => setActiveTrailer(item)}
                        aria-label={`${item.title} fragmanını oynat`}
                        className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </span>
                      </button>
                    )}

                    {/* Tür Etiketi */}
                    <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
                      {item.kind === "series" ? "Dizi" : "Film"}
                    </span>
                  </div>

                  {/* Sağ Bilgi Bloğu */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)]">
                          {item.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(item)}
                          title={isSaved ? "İzleme listesinden çıkar" : "İzleme listesine ekle"}
                          className={`shrink-0 rounded-lg p-1.5 transition-colors ${
                            isSaved
                              ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {isSaved ? (
                            <BookmarkCheck className="h-4 w-4" />
                          ) : (
                            <Bookmark className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      {/* IMDb Puanı & Tarih */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ratingLabel && (
                          <a
                            href={item.imdbUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-700 transition-colors hover:bg-amber-400/30 dark:text-amber-300"
                          >
                            <Star className="h-3 w-3 fill-current" />
                            {ratingLabel}
                          </a>
                        )}
                        {item.releaseDateLabel && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            <Calendar className="h-3 w-3" />
                            {item.releaseDateLabel}
                          </span>
                        )}
                      </div>

                      {/* Tür & Platform */}
                      <p className="truncate text-[11px] font-medium text-[var(--accent)]">
                        {item.genre}
                        {item.network ? ` · ${item.network}` : ""}
                      </p>

                      {/* Özet */}
                      {item.summary && (
                        <p className="line-clamp-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {item.summary}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Ödül Rozeti (Varsa) */}
                {item.awards && (
                  <div className="mx-3.5 mb-3 flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span className="line-clamp-2">{item.awards}</span>
                  </div>
                )}

                {/* Alt Aksiyon Çubuğu */}
                <div className="mt-auto flex items-center gap-2 border-t border-[var(--border-default)] bg-[var(--bg-subtle)]/40 px-3.5 py-2.5">
                  {hasInlineTrailer ? (
                    <button
                      type="button"
                      onClick={() => setActiveTrailer(item)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Fragman İzle
                    </button>
                  ) : (
                    <a
                      href={item.trailerSearchUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      YouTube Fragman
                    </a>
                  )}

                  <a
                    href={item.imdbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-400"
                  >
                    IMDb
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bugün Yayınlanan Yeni Dizi Bölümleri */}
      {media.seriesEpisodes && media.seriesEpisodes.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            Dijital Platformlarda Bugün Yayınlanan Yeni Bölümler
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {media.seriesEpisodes.map((ep) => (
              <a
                key={ep.id}
                href={ep.link}
                target="_blank"
                rel="noreferrer"
                className="flex gap-3 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 transition-colors hover:border-[var(--accent)]"
              >
                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--bg-subtle)]">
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
        </section>
      )}

      {/* Uygulama İçi Fragman Oynatıcı Modal */}
      {activeTrailer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setActiveTrailer(null)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-default)] px-4 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                  {activeTrailer.title} — Fragman
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>{activeTrailer.genre}</span>
                  {activeTrailer.imdbRating && (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                      <Star className="h-3 w-3 fill-current" />
                      IMDb {activeTrailer.imdbRating}
                    </span>
                  )}
                  {activeTrailer.awards && (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                      <Trophy className="h-3 w-3" />
                      {activeTrailer.awards}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTrailer(null)}
                aria-label="Kapat"
                className="rounded-xl p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              {activeTrailer.youtubeTrailerKey ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${activeTrailer.youtubeTrailerKey}?autoplay=1&rel=0`}
                  title={`${activeTrailer.title} Fragman`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              ) : activeTrailer.previewVideoUrl ? (
                <video
                  src={activeTrailer.previewVideoUrl}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <p className="text-sm">Doğrudan gömülü fragman bulunamadı.</p>
                  <a
                    href={activeTrailer.trailerSearchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white"
                  >
                    YouTube&apos;da Fragman Ara
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-default)] px-4 py-3 text-xs">
              <a
                href={activeTrailer.trailerSearchUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] hover:text-[var(--accent)]"
              >
                YouTube&apos;da Tüm Fragmanlar
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={activeTrailer.imdbUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 py-1.5 font-semibold text-amber-700 hover:bg-amber-400/30 dark:text-amber-300"
              >
                IMDb Sayfasına Git
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
