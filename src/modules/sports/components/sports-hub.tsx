"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Star,
  RefreshCw,
  Search,
  Shield,
  Plus,
  X,
  Radio,
  CalendarDays,
  Loader2,
  Trophy,
  Tv,
  Flame,
  Flag,
  MapPin,
  Clock,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  SUPPORTED_LEAGUES,
  type F1ScheduleBundle,
  type SportsDayBundle,
  type SportsMatch,
  type SportsTeamOption,
} from "@/modules/sports/types";

function getIstanbulDateOffset(daysOffset: number): {
  iso: string;
  title: string;
  sub: string;
} {
  const now = new Date();
  const shifted = new Date(now.getTime() + daysOffset * 86400000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(shifted);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  const iso = `${y}-${m}-${d}`;

  const shortDate = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "short",
  }).format(shifted);

  if (daysOffset === 0) return { iso, title: "Bugün", sub: shortDate };
  if (daysOffset === 1) return { iso, title: "Yarın", sub: shortDate };

  const weekday = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    weekday: "short",
  }).format(shifted);
  return {
    iso,
    title: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    sub: shortDate,
  };
}

function getCountdownLabel(isoDate: string): string {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return "Yarış Başladı / Tamamlandı";
  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `${days} gün ${hours} saat kaldı`;
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hours} saat ${mins} dk kaldı`;
}

function TeamLogo({
  src,
  alt,
  size = 22,
}: {
  src: string | null;
  alt: string;
  size?: number;
}) {
  if (!src) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)]"
        style={{ width: size, height: size }}
      >
        <Shield className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

function MatchRow({
  match,
  favIds,
  showChannel = false,
  onToggleFavorite,
}: {
  match: SportsMatch;
  favIds: Set<string>;
  showChannel?: boolean;
  onToggleFavorite: (team: {
    id: string;
    name: string;
    logo: string | null;
    leagueName: string;
  }) => void;
}) {
  const homeFav = favIds.has(match.homeTeam.id);
  const awayFav = favIds.has(match.awayTeam.id);
  const isFavMatch = homeFav || awayFav;

  const homeWon =
    match.state === "post" &&
    match.homeTeam.score !== null &&
    match.awayTeam.score !== null &&
    match.homeTeam.score > match.awayTeam.score;
  const awayWon =
    match.state === "post" &&
    match.homeTeam.score !== null &&
    match.awayTeam.score !== null &&
    match.awayTeam.score > match.homeTeam.score;

  return (
    <div
      className={`px-4 py-3 transition-colors ${
        isFavMatch ? "bg-[var(--accent-soft)]/40" : ""
      }`}
    >
      {showChannel && (
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>
            {match.leagueFlag} {match.leagueShortName}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--text-secondary)]">
            <Tv className="h-3 w-3 text-[var(--accent)]" />
            {match.tvChannelTr}
          </span>
        </div>
      )}

      <div className="flex items-center gap-3">
        {/* Sol: Durum / Saat */}
        <div className="w-16 shrink-0 text-center">
          {match.isLive ? (
            <div className="inline-flex flex-col items-center">
              <span className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                CANLI
              </span>
              <span className="mt-0.5 font-mono text-xs font-bold text-red-600 dark:text-red-400 tabular-nums">
                {match.statusText}
              </span>
            </div>
          ) : match.state === "post" ? (
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
              {match.statusText}
            </span>
          ) : match.isPostponed ? (
            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              {match.statusText}
            </span>
          ) : (
            <span className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
              {match.kickoffTimeTr}
            </span>
          )}
        </div>

        {/* Orta: Ev Sahibi & Deplasman */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TeamLogo src={match.homeTeam.logo} alt={match.homeTeam.name} />
              <span
                className={`truncate text-sm ${
                  homeFav || homeWon
                    ? "font-semibold text-[var(--text-primary)]"
                    : "font-medium text-[var(--text-primary)]"
                }`}
              >
                {match.homeTeam.name}
              </span>
              <button
                type="button"
                onClick={() =>
                  onToggleFavorite({
                    id: match.homeTeam.id,
                    name: match.homeTeam.name,
                    logo: match.homeTeam.logo,
                    leagueName: match.leagueName,
                  })
                }
                title={
                  homeFav
                    ? `${match.homeTeam.name} favorilerden çıkar`
                    : `${match.homeTeam.name} favorilere ekle`
                }
                className="shrink-0 rounded p-0.5 text-[var(--text-muted)] hover:text-amber-500 cursor-pointer"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    homeFav ? "fill-amber-400 text-amber-400" : ""
                  }`}
                />
              </button>
            </div>
            <span
              className={`w-6 shrink-0 text-right font-mono text-sm tabular-nums ${
                match.isLive
                  ? "font-bold text-red-600 dark:text-red-400"
                  : homeWon
                    ? "font-bold text-[var(--text-primary)]"
                    : "font-semibold text-[var(--text-secondary)]"
              }`}
            >
              {match.homeTeam.score !== null ? match.homeTeam.score : "–"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <TeamLogo src={match.awayTeam.logo} alt={match.awayTeam.name} />
              <span
                className={`truncate text-sm ${
                  awayFav || awayWon
                    ? "font-semibold text-[var(--text-primary)]"
                    : "font-medium text-[var(--text-primary)]"
                }`}
              >
                {match.awayTeam.name}
              </span>
              <button
                type="button"
                onClick={() =>
                  onToggleFavorite({
                    id: match.awayTeam.id,
                    name: match.awayTeam.name,
                    logo: match.awayTeam.logo,
                    leagueName: match.leagueName,
                  })
                }
                title={
                  awayFav
                    ? `${match.awayTeam.name} favorilerden çıkar`
                    : `${match.awayTeam.name} favorilere ekle`
                }
                className="shrink-0 rounded p-0.5 text-[var(--text-muted)] hover:text-amber-500 cursor-pointer"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    awayFav ? "fill-amber-400 text-amber-400" : ""
                  }`}
                />
              </button>
            </div>
            <span
              className={`w-6 shrink-0 text-right font-mono text-sm tabular-nums ${
                match.isLive
                  ? "font-bold text-red-600 dark:text-red-400"
                  : awayWon
                    ? "font-bold text-[var(--text-primary)]"
                    : "font-semibold text-[var(--text-secondary)]"
              }`}
            >
              {match.awayTeam.score !== null ? match.awayTeam.score : "–"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SportsHub() {
  const { favoriteTeams, toggleFavoriteTeam } = useAppData();

  const [sportTab, setSportTab] = useState<"football" | "f1">("football");

  // Bugün + önümüzdeki 5 gün (toplam 6 gün)
  const dayOptions = useMemo(
    () => Array.from({ length: 6 }, (_, i) => getIstanbulDateOffset(i)),
    []
  );

  const [selectedDate, setSelectedDate] = useState<string>(dayOptions[0].iso);
  const [bundle, setBundle] = useState<SportsDayBundle | null>(null);
  const [loading, setLoading] = useState(false);

  // Formula 1 takvimi
  const [f1Bundle, setF1Bundle] = useState<F1ScheduleBundle | null>(null);
  const [loadingF1, setLoadingF1] = useState(false);

  // Futbol filtreleri
  const [viewMode, setViewMode] = useState<
    "all" | "important" | "live" | "favorites"
  >("all");
  const [leagueFilter, setLeagueFilter] = useState<string>("all");

  // Favori takım seçici modalı
  const [pickerOpen, setPickerOpen] = useState(false);
  const [allTeams, setAllTeams] = useState<SportsTeamOption[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [teamQuery, setTeamQuery] = useState("");
  const [pickerLeague, setPickerLeague] = useState<string>("tur.1");

  const favIds = useMemo(
    () => new Set(favoriteTeams.map((t) => t.external_team_id)),
    [favoriteTeams]
  );

  const isToday = selectedDate === dayOptions[0].iso;

  const fetchDay = useCallback(
    async (dateIso: string, bypassCache = false) => {
      await Promise.resolve();
      const cacheKey = `yp_sports_v2_${dateIso}`;
      const ttlMs = dateIso === dayOptions[0].iso ? 60 * 1000 : 15 * 60 * 1000;

      if (!bypassCache) {
        try {
          const raw = sessionStorage.getItem(cacheKey);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              savedAt: number;
              data: SportsDayBundle;
            };
            if (Date.now() - parsed.savedAt < ttlMs) {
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
        const res = await fetch(`/api/sports/matches?date=${dateIso}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as SportsDayBundle;
          setBundle(data);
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
        setLoading(false);
      }
    },
    [dayOptions]
  );

  const fetchF1 = useCallback(async (bypassCache = false) => {
    await Promise.resolve();
    const cacheKey = "yp_f1_schedule_v1";
    if (!bypassCache) {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: F1ScheduleBundle;
          };
          if (Date.now() - parsed.savedAt < 30 * 60 * 1000) {
            setF1Bundle(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }
    }

    setLoadingF1(true);
    try {
      const res = await fetch("/api/sports/f1", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as F1ScheduleBundle;
        setF1Bundle(data);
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
      setLoadingF1(false);
    }
  }, []);

  useEffect(() => {
    const kick = setTimeout(() => {
      void fetchDay(selectedDate, false);
    }, 0);

    const timer =
      selectedDate === dayOptions[0].iso
        ? setInterval(() => {
            void fetchDay(selectedDate, true);
          }, 60 * 1000)
        : null;

    return () => {
      clearTimeout(kick);
      if (timer) clearInterval(timer);
    };
  }, [selectedDate, dayOptions, fetchDay]);

  useEffect(() => {
    if (sportTab !== "f1" || f1Bundle) return;
    const kick = setTimeout(() => {
      void fetchF1(false);
    }, 0);
    return () => clearTimeout(kick);
  }, [sportTab, f1Bundle, fetchF1]);

  async function openTeamPicker() {
    setPickerOpen(true);
    if (allTeams.length > 0) return;

    try {
      const cachedRaw = sessionStorage.getItem("yp_sports_teams_v1");
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as {
          savedAt: number;
          teams: SportsTeamOption[];
        };
        if (Date.now() - parsed.savedAt < 6 * 60 * 60 * 1000) {
          setAllTeams(parsed.teams);
          return;
        }
      }
    } catch {
      // ignore
    }

    setLoadingTeams(true);
    try {
      const res = await fetch("/api/sports/teams");
      if (res.ok) {
        const data = (await res.json()) as { teams?: SportsTeamOption[] };
        const teams = data.teams ?? [];
        setAllTeams(teams);
        try {
          sessionStorage.setItem(
            "yp_sports_teams_v1",
            JSON.stringify({ savedAt: Date.now(), teams })
          );
        } catch {
          // ignore
        }
      }
    } finally {
      setLoadingTeams(false);
    }
  }

  const allMatches = useMemo(() => bundle?.matches ?? [], [bundle]);
  const importantMatches = useMemo(
    () => allMatches.filter((m) => m.isImportant),
    [allMatches]
  );
  const favMatches = useMemo(
    () =>
      allMatches.filter(
        (m) => favIds.has(m.homeTeam.id) || favIds.has(m.awayTeam.id)
      ),
    [allMatches, favIds]
  );
  const liveMatches = useMemo(
    () => allMatches.filter((m) => m.isLive),
    [allMatches]
  );

  const availableLeagues = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of allMatches) {
      counts.set(m.leagueSlug, (counts.get(m.leagueSlug) ?? 0) + 1);
    }
    return SUPPORTED_LEAGUES.filter((l) => (counts.get(l.slug) ?? 0) > 0).map(
      (l) => ({ ...l, count: counts.get(l.slug) ?? 0 })
    );
  }, [allMatches]);

  const filteredMatches = useMemo(() => {
    let list = allMatches;
    if (viewMode === "important") {
      list = list.filter((m) => m.isImportant);
    } else if (viewMode === "live") {
      list = list.filter((m) => m.isLive);
    } else if (viewMode === "favorites") {
      list = list.filter(
        (m) => favIds.has(m.homeTeam.id) || favIds.has(m.awayTeam.id)
      );
    }
    if (leagueFilter !== "all") {
      list = list.filter((m) => m.leagueSlug === leagueFilter);
    }
    return list;
  }, [allMatches, viewMode, leagueFilter, favIds]);

  const groupedByLeague = useMemo(() => {
    const groups = new Map<
      string,
      {
        slug: string;
        name: string;
        flag: string;
        tvChannelTr: string;
        priority: number;
        matches: SportsMatch[];
      }
    >();
    for (const m of filteredMatches) {
      const existing = groups.get(m.leagueSlug);
      if (existing) {
        existing.matches.push(m);
      } else {
        groups.set(m.leagueSlug, {
          slug: m.leagueSlug,
          name: m.leagueName,
          flag: m.leagueFlag,
          tvChannelTr: m.tvChannelTr,
          priority: m.leaguePriority,
          matches: [m],
        });
      }
    }
    return Array.from(groups.values()).sort((a, b) => a.priority - b.priority);
  }, [filteredMatches]);

  const pickerTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return allTeams.filter((t) => {
      if (q) {
        return (
          t.name.toLowerCase().includes(q) ||
          t.leagueName.toLowerCase().includes(q)
        );
      }
      return pickerLeague === "all" || t.leagueSlug === pickerLeague;
    });
  }, [allTeams, teamQuery, pickerLeague]);

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Futbol / Formula 1 Sekme Geçişi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Maçlar ve Formula 1
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Canlı skorlar, önemli maç saatleri, Türkiye yayın kanalları ve F1
            yarış takvimi
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setSportTab("football")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                sportTab === "football"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              ⚽ Futbol
            </button>
            <button
              type="button"
              onClick={() => setSportTab("f1")}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                sportTab === "f1"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              Formula 1
            </button>
          </div>

          {sportTab === "football" && (
            <button
              id="btn-pick-favorite-team"
              type="button"
              onClick={() => void openTeamPicker()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Favori Takım
            </button>
          )}
        </div>
      </div>

      {/* ================== FORMULA 1 SEKMESİ ================== */}
      {sportTab === "f1" && (
        <div className="space-y-5">
          {loadingF1 && !f1Bundle ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-64 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
            </div>
          ) : !f1Bundle || f1Bundle.races.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
              <Flag className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
              <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                Formula 1 takvimi şu an yüklenemedi.
              </p>
              <button
                type="button"
                onClick={() => void fetchF1(true)}
                className="mt-3 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Tekrar Dene
              </button>
            </section>
          ) : (
            <>
              {/* Sıradaki F1 Yarışı Hero Kartı */}
              {f1Bundle.nextRace ? (
                <section className="rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg-surface)] p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                          Sıradaki Yarış · {f1Bundle.nextRace.round}. Ayak
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          <Tv className="h-3 w-3 text-[var(--accent)]" />
                          {f1Bundle.nextRace.tvChannelTr}
                        </span>
                      </div>
                      <h2 className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                        {f1Bundle.nextRace.raceName}
                      </h2>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                        <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                        {f1Bundle.nextRace.circuitName} —{" "}
                        {f1Bundle.nextRace.locality},{" "}
                        {f1Bundle.nextRace.country}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3.5 py-2.5 text-right">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Yarış Zamanı (TSİ)
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)]">
                        {f1Bundle.nextRace.raceDateLabelTr} ·{" "}
                        {f1Bundle.nextRace.raceTimeTr}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)]">
                        <Clock className="h-3 w-3" />
                        {getCountdownLabel(f1Bundle.nextRace.raceDateIso)}
                      </p>
                    </div>
                  </div>

                  {/* Hafta Sonu Programı (Antrenman, Sıralama, Sprint, Yarış) */}
                  {f1Bundle.nextRace.sessions.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {f1Bundle.nextRace.sessions.map((s) => (
                        <div
                          key={s.label}
                          className={`rounded-xl border px-3.5 py-2.5 ${
                            s.label === "Büyük Yarış"
                              ? "border-[var(--accent)]/50 bg-[var(--accent-soft)]/50"
                              : "border-[var(--border-default)] bg-[var(--bg-page)]"
                          }`}
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {s.label}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                            {s.dateLabelTr} ·{" "}
                            <strong className="font-mono text-[var(--text-primary)] tabular-nums">
                              {s.timeTr}
                            </strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              ) : (
                <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
                  {f1Bundle.season} Formula 1 sezonu tamamlandı. Yeni sezon
                  takvimi açıklandığında burada otomatik görünecektir.
                </section>
              )}

              {/* Tüm Sezon Yarış Takvimi */}
              <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {f1Bundle.season} Formula 1 Sezon Takvimi (
                    {f1Bundle.races.length} Yarış)
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <Tv className="h-3.5 w-3.5 text-[var(--accent)]" />
                    beIN SPORTS
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-default)]">
                  {f1Bundle.races.map((r) => {
                    const isNext = f1Bundle.nextRace?.round === r.round;
                    return (
                      <div
                        key={r.round}
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm ${
                          isNext
                            ? "bg-[var(--accent-soft)]/40"
                            : r.isPast
                              ? "opacity-60"
                              : ""
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)] font-mono text-xs font-bold text-[var(--text-primary)]">
                            {r.round}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {r.raceName}
                              {isNext && (
                                <span className="ml-2 rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                  Sıradaki
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {r.circuitName} · {r.locality}, {r.country}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right text-xs">
                          <p className="font-medium text-[var(--text-primary)]">
                            {r.raceDateLabelTr}
                          </p>
                          <p className="font-mono text-[var(--text-muted)] tabular-nums">
                            {r.raceTimeTr} TSİ
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* ================== FUTBOL SEKMESİ ================== */}
      {sportTab === "football" && (
        <>
          {/* Favori Takımlarım Şeridi */}
          {favoriteTeams.length > 0 && (
            <section className="flex flex-wrap items-center gap-2">
              {favoriteTeams.map((team) => (
                <span
                  key={team.external_team_id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] py-1 pl-2.5 pr-2 text-xs font-medium text-[var(--text-primary)]"
                >
                  <TeamLogo
                    src={team.team_logo_url}
                    alt={team.team_name}
                    size={16}
                  />
                  <span>{team.team_name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void toggleFavoriteTeam({
                        id: team.external_team_id,
                        name: team.team_name,
                        logo: team.team_logo_url,
                        leagueName: team.league_name,
                      })
                    }
                    aria-label={`${team.team_name} kaldır`}
                    className="ml-0.5 rounded-full p-0.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </section>
          )}

          {/* Bugün + Önümüzdeki 5 Gün Seçici */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {dayOptions.map((day) => {
              const active = selectedDate === day.iso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(day.iso);
                    setLeagueFilter("all");
                  }}
                  className={`min-w-22 shrink-0 rounded-xl border px-3.5 py-2 text-center transition-colors cursor-pointer ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <p className="text-xs font-semibold">{day.title}</p>
                  <p
                    className={`mt-0.5 text-[11px] ${
                      active ? "text-white/85" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {day.sub}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Görünüm Filtreleri: Tümü / Önemli / Canlı / Favorilerim + Yenile */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => setViewMode("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "all"
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                Tümü ({allMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("important")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "important"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Önemli ({importantMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("live")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "live"
                    ? "bg-red-500/15 text-red-600 dark:text-red-400"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Radio
                  className={`h-3.5 w-3.5 ${
                    liveMatches.length > 0 ? "text-red-500 animate-pulse" : ""
                  }`}
                />
                Canlı ({liveMatches.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("favorites")}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "favorites"
                    ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Star className="h-3.5 w-3.5" />
                Favorilerim ({favMatches.length})
              </button>
            </div>

            <button
              id="btn-refresh-matches"
              type="button"
              onClick={() => void fetchDay(selectedDate, true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              {bundle && isToday
                ? new Date(bundle.fetchedAt).toLocaleTimeString("tr-TR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Yenile"}
            </button>
          </div>

          {/* Lig Filtre Şeridi */}
          {availableLeagues.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setLeagueFilter("all")}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                  leagueFilter === "all"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                Tüm Ligler
              </button>
              {availableLeagues.map((lg) => (
                <button
                  key={lg.slug}
                  type="button"
                  onClick={() => setLeagueFilter(lg.slug)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                    leagueFilter === lg.slug
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {lg.flag} {lg.shortName} ({lg.count})
                </button>
              ))}
            </div>
          )}

          {/* Favori Takımların Maçları */}
          {viewMode === "all" &&
            leagueFilter === "all" &&
            favMatches.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-[var(--accent)]/40 bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--accent-soft)]/50 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-ink)]">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    Favori Takımlarımın Maçları
                  </span>
                  <span className="text-[11px] font-medium text-[var(--accent-ink)]">
                    {favMatches.length} maç
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-default)]">
                  {favMatches.map((m) => (
                    <MatchRow
                      key={`fav_${m.id}`}
                      match={m}
                      favIds={favIds}
                      showChannel
                      onToggleFavorite={(t) => void toggleFavoriteTeam(t)}
                    />
                  ))}
                </div>
              </section>
            )}

          {/* Günün Önemli Maçları (Saat & Kanal Özeti) */}
          {viewMode === "all" &&
            leagueFilter === "all" &&
            importantMatches.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-amber-500/35 bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-amber-500/10 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <Flame className="h-3.5 w-3.5" />
                    Günün Önemli Maçları (Saat ve Yayın Kanalı)
                  </span>
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    {importantMatches.length} maç
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-default)]">
                  {importantMatches.slice(0, 8).map((m) => (
                    <MatchRow
                      key={`imp_${m.id}`}
                      match={m}
                      favIds={favIds}
                      showChannel
                      onToggleFavorite={(t) => void toggleFavoriteTeam(t)}
                    />
                  ))}
                </div>
              </section>
            )}

          {/* Yükleniyor İskeleti */}
          {loading && !bundle && (
            <div className="space-y-3 animate-pulse">
              <div className="h-32 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
              <div className="h-32 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
            </div>
          )}

          {/* Liglere Göre Maç Listesi */}
          {bundle && groupedByLeague.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
              <CalendarDays className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {viewMode === "live"
                  ? "Şu anda oynanan canlı maç yok"
                  : viewMode === "favorites"
                    ? favoriteTeams.length === 0
                      ? "Henüz favori takım seçmediniz"
                      : "Bu gün favori takımlarınızın maçı yok"
                    : "Bu tarihte takip edilen liglerde maç bulunmuyor"}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Üstteki tarih çubuğundan önümüzdeki günlerin fikstürüne göz
                atabilirsiniz.
              </p>
            </section>
          ) : (
            <div className="space-y-4">
              {groupedByLeague.map((group) => (
                <section
                  key={group.slug}
                  className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-default)] bg-[var(--bg-page)]/60 px-4 py-2.5">
                    <h2 className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                      <span>{group.flag}</span>
                      <span>{group.name}</span>
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      <Tv className="h-3 w-3 text-[var(--accent)]" />
                      {group.tvChannelTr}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--border-default)]">
                    {group.matches.map((m) => (
                      <MatchRow
                        key={m.id}
                        match={m}
                        favIds={favIds}
                        onToggleFavorite={(t) => void toggleFavoriteTeam(t)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {/* Favori Takım Seçme Modalı */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[var(--accent)]" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Favori Takım Seç
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={teamQuery}
                onChange={(e) => setTeamQuery(e.target.value)}
                placeholder="Takım ara (ör. Galatasaray, Fenerbahçe, Beşiktaş)"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)]"
              />
            </div>

            {!teamQuery.trim() && (
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                {SUPPORTED_LEAGUES.filter((l) => l.includeInTeamPicker).map(
                  (lg) => (
                    <button
                      key={lg.slug}
                      type="button"
                      onClick={() => setPickerLeague(lg.slug)}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        pickerLeague === lg.slug
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                          : "border-[var(--border-default)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {lg.flag} {lg.shortName}
                    </button>
                  )
                )}
              </div>
            )}

            <div className="mt-3 flex-1 overflow-y-auto divide-y divide-[var(--border-default)] rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]">
              {loadingTeams ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-[var(--text-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Takımlar yükleniyor...
                </div>
              ) : pickerTeams.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  Eşleşen takım bulunamadı.
                </p>
              ) : (
                pickerTeams.map((team) => {
                  const isFav = favIds.has(team.id);
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() =>
                        void toggleFavoriteTeam({
                          id: team.id,
                          name: team.name,
                          logo: team.logo,
                          leagueName: team.leagueName,
                        })
                      }
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamLogo src={team.logo} alt={team.name} size={22} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {team.name}
                          </p>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            {team.leagueFlag} {team.leagueName}
                          </p>
                        </div>
                      </div>
                      <Star
                        className={`h-4 w-4 shrink-0 ${
                          isFav
                            ? "fill-amber-400 text-amber-400"
                            : "text-[var(--text-muted)]"
                        }`}
                      />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
