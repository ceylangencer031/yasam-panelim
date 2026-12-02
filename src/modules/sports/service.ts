import {
  SUPPORTED_LEAGUES,
  type F1RaceItem,
  type F1ScheduleBundle,
  type F1SessionInfo,
  type LeagueDefinition,
  type MatchState,
  type SportsDayBundle,
  type SportsMatch,
  type SportsTeamOption,
} from "./types";

const ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const F1_JOLPICA_URL = "https://api.jolpi.ca/ergast/f1/current.json";

const BIG_CLUB_KEYWORDS = [
  "galatasaray",
  "fenerbahce",
  "fenerbahçe",
  "besiktas",
  "beşiktaş",
  "trabzonspor",
  "real madrid",
  "barcelona",
  "atletico madrid",
  "liverpool",
  "arsenal",
  "manchester city",
  "manchester united",
  "chelsea",
  "tottenham",
  "bayern munich",
  "borussia dortmund",
  "inter",
  "ac milan",
  "juventus",
  "napoli",
  "as roma",
  "paris saint-germain",
  "psg",
];

function isImportantMatch(
  leagueSlug: string,
  homeName: string,
  awayName: string
): boolean {
  if (
    leagueSlug === "uefa.champions" ||
    leagueSlug === "uefa.europa" ||
    leagueSlug === "uefa.europa.conf"
  ) {
    return true;
  }
  const h = homeName.toLowerCase();
  const a = awayName.toLowerCase();
  const homeBig = BIG_CLUB_KEYWORDS.some((k) => h.includes(k));
  const awayBig = BIG_CLUB_KEYWORDS.some((k) => a.includes(k));

  // Süper Lig büyüklerinin tüm maçları önemli; Avrupa liglerinde büyük takımlar veya derbiler
  if (leagueSlug === "tur.1") return homeBig || awayBig;
  return homeBig || awayBig;
}

export function getIstanbulTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function formatKickoffTimeTr(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(isoDate));
  } catch {
    return "--:--";
  }
}

export function formatDateLongTr(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("tr-TR", {
      timeZone: "Europe/Istanbul",
      day: "numeric",
      month: "long",
      weekday: "short",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

interface EspnCompetitor {
  homeAway?: "home" | "away";
  score?: string;
  team?: {
    id?: string;
    displayName?: string;
    shortDisplayName?: string;
    logo?: string;
    logos?: { href?: string }[];
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  status?: {
    displayClock?: string;
    type?: {
      name?: string;
      state?: string;
      shortDetail?: string;
      completed?: boolean;
    };
  };
  competitions?: {
    venue?: { fullName?: string };
    competitors?: EspnCompetitor[];
  }[];
}

function mapStatusText(
  state: MatchState,
  statusName: string,
  displayClock: string,
  kickoffTimeTr: string
): { text: string; isPostponed: boolean } {
  const upper = statusName.toUpperCase();
  if (upper.includes("POSTPONED")) {
    return { text: "Ertelendi", isPostponed: true };
  }
  if (upper.includes("CANCELED") || upper.includes("CANCELLED")) {
    return { text: "İptal", isPostponed: true };
  }
  if (state === "in") {
    if (upper.includes("HALFTIME")) {
      return { text: "Devre Arası", isPostponed: false };
    }
    if (upper.includes("PENALTY") || upper.includes("SHOOTOUT")) {
      return { text: "Penaltılar", isPostponed: false };
    }
    if (displayClock) {
      return { text: displayClock, isPostponed: false };
    }
    return { text: "Canlı", isPostponed: false };
  }
  if (state === "post") {
    if (upper.includes("PEN")) {
      return { text: "MS (Pen.)", isPostponed: false };
    }
    if (upper.includes("AET") || upper.includes("EXTRA")) {
      return { text: "MS (Uzt.)", isPostponed: false };
    }
    return { text: "MS", isPostponed: false };
  }
  return { text: kickoffTimeTr, isPostponed: false };
}

function parseScore(raw: string | undefined, state: MatchState): number | null {
  if (state === "pre") return null;
  if (raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

async function fetchLeagueMatchesForDate(
  league: LeagueDefinition,
  compactDate: string,
  revalidateSeconds: number
): Promise<SportsMatch[]> {
  const url = `${ESPN_BASE}/${league.slug}/scoreboard?dates=${compactDate}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: EspnEvent[] };
    const events = data.events ?? [];
    const out: SportsMatch[] = [];

    for (const ev of events) {
      const comp = ev.competitions?.[0];
      const competitors = comp?.competitors ?? [];
      const home = competitors.find((c) => c.homeAway === "home");
      const away = competitors.find((c) => c.homeAway === "away");
      if (!ev.id || !ev.date || !home?.team || !away?.team) continue;

      const rawState = ev.status?.type?.state;
      const state: MatchState =
        rawState === "in" ? "in" : rawState === "post" ? "post" : "pre";
      const kickoffTimeTr = formatKickoffTimeTr(ev.date);
      const statusMapped = mapStatusText(
        state,
        ev.status?.type?.name ?? "",
        ev.status?.displayClock ?? "",
        kickoffTimeTr
      );

      const homeName = home.team.displayName ?? "Ev Sahibi";
      const awayName = away.team.displayName ?? "Deplasman";

      out.push({
        id: `${league.slug}_${ev.id}`,
        leagueSlug: league.slug,
        leagueName: league.name,
        leagueShortName: league.shortName,
        leagueFlag: league.flag,
        tvChannelTr: league.tvChannelTr,
        leaguePriority: league.priority,
        dateIso: ev.date,
        kickoffTimeTr,
        state,
        statusText: statusMapped.text,
        isLive: state === "in",
        isPostponed: statusMapped.isPostponed,
        isImportant: isImportantMatch(league.slug, homeName, awayName),
        homeTeam: {
          id: String(home.team.id ?? ""),
          name: homeName,
          shortName: home.team.shortDisplayName ?? homeName,
          logo: home.team.logo ?? home.team.logos?.[0]?.href ?? null,
          score: parseScore(home.score, state),
        },
        awayTeam: {
          id: String(away.team.id ?? ""),
          name: awayName,
          shortName: away.team.shortDisplayName ?? awayName,
          logo: away.team.logo ?? away.team.logos?.[0]?.href ?? null,
          score: parseScore(away.score, state),
        },
        venue: comp?.venue?.fullName ?? null,
      });
    }

    return out;
  } catch {
    return [];
  }
}

export async function fetchMatchesForDate(
  dateIso: string
): Promise<SportsDayBundle> {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
    ? dateIso
    : getIstanbulTodayIso();
  const compactDate = validDate.replace(/-/g, "");
  const isToday = validDate === getIstanbulTodayIso();
  const revalidateSeconds = isToday ? 45 : 900;

  const perLeague = await Promise.all(
    SUPPORTED_LEAGUES.map((league) =>
      fetchLeagueMatchesForDate(league, compactDate, revalidateSeconds)
    )
  );

  const matches = perLeague.flat().sort((a, b) => {
    if (a.leaguePriority !== b.leaguePriority) {
      return a.leaguePriority - b.leaguePriority;
    }
    return a.dateIso.localeCompare(b.dateIso);
  });

  const liveCount = matches.filter((m) => m.isLive).length;

  return {
    date: validDate,
    fetchedAt: new Date().toISOString(),
    liveCount,
    matches,
  };
}

interface EspnTeamsResponse {
  sports?: {
    leagues?: {
      teams?: {
        team?: {
          id?: string;
          displayName?: string;
          shortDisplayName?: string;
          logos?: { href?: string }[];
        };
      }[];
    }[];
  }[];
}

export async function fetchAllPickableTeams(): Promise<SportsTeamOption[]> {
  const pickerLeagues = SUPPORTED_LEAGUES.filter((l) => l.includeInTeamPicker);

  const results = await Promise.all(
    pickerLeagues.map(async (league): Promise<SportsTeamOption[]> => {
      try {
        const res = await fetch(`${ESPN_BASE}/${league.slug}/teams`, {
          next: { revalidate: 86400 },
        });
        if (!res.ok) return [];
        const data = (await res.json()) as EspnTeamsResponse;
        const rawTeams = data.sports?.[0]?.leagues?.[0]?.teams ?? [];
        const list: SportsTeamOption[] = [];
        for (const item of rawTeams) {
          const t = item.team;
          if (!t?.id || !t.displayName) continue;
          list.push({
            id: String(t.id),
            name: t.displayName,
            shortName: t.shortDisplayName ?? t.displayName,
            logo: t.logos?.[0]?.href ?? null,
            leagueSlug: league.slug,
            leagueName: league.name,
            leagueFlag: league.flag,
            leaguePriority: league.priority,
          });
        }
        return list;
      } catch {
        return [];
      }
    })
  );

  const byId = new Map<string, SportsTeamOption>();
  for (const t of results.flat()) {
    if (!byId.has(t.id)) {
      byId.set(t.id, t);
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.leaguePriority !== b.leaguePriority) {
      return a.leaguePriority - b.leaguePriority;
    }
    return a.name.localeCompare(b.name, "tr");
  });
}

interface JolpicaSession {
  date?: string;
  time?: string;
}

interface JolpicaRace {
  season?: string;
  round?: string;
  raceName?: string;
  date?: string;
  time?: string;
  Circuit?: {
    circuitName?: string;
    Location?: {
      locality?: string;
      country?: string;
    };
  };
  FirstPractice?: JolpicaSession;
  SecondPractice?: JolpicaSession;
  ThirdPractice?: JolpicaSession;
  SprintQualifying?: JolpicaSession;
  Sprint?: JolpicaSession;
  Qualifying?: JolpicaSession;
}

function buildF1Session(
  label: string,
  sess?: JolpicaSession
): F1SessionInfo | null {
  if (!sess?.date) return null;
  const iso = `${sess.date}T${sess.time ?? "12:00:00Z"}`;
  return {
    label,
    dateIso: iso,
    dateLabelTr: formatDateLongTr(iso),
    timeTr: sess.time ? formatKickoffTimeTr(iso) : "--:--",
  };
}

export async function fetchF1Schedule(): Promise<F1ScheduleBundle> {
  try {
    const res = await fetch(F1_JOLPICA_URL, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) {
      return {
        season: String(new Date().getFullYear()),
        fetchedAt: new Date().toISOString(),
        nextRace: null,
        races: [],
      };
    }

    const data = (await res.json()) as {
      MRData?: { RaceTable?: { season?: string; Races?: JolpicaRace[] } };
    };
    const season =
      data.MRData?.RaceTable?.season ?? String(new Date().getFullYear());
    const rawRaces = data.MRData?.RaceTable?.Races ?? [];
    const nowMs = Date.now();

    const races: F1RaceItem[] = rawRaces.map((r) => {
      const raceIso = `${r.date ?? "2026-01-01"}T${r.time ?? "12:00:00Z"}`;
      const raceEndMs = new Date(raceIso).getTime() + 3 * 3600 * 1000;
      const sessions = [
        buildF1Session("1. Antrenman", r.FirstPractice),
        buildF1Session("Sprint Sıralama", r.SprintQualifying),
        buildF1Session("2. Antrenman", r.SecondPractice),
        buildF1Session("Sprint Yarışı", r.Sprint),
        buildF1Session("3. Antrenman", r.ThirdPractice),
        buildF1Session("Sıralama Turları", r.Qualifying),
        buildF1Session("Büyük Yarış", { date: r.date, time: r.time }),
      ].filter((s): s is F1SessionInfo => s !== null);

      return {
        round: Number(r.round ?? 0),
        season,
        raceName: r.raceName ?? "Grand Prix",
        circuitName: r.Circuit?.circuitName ?? "Pist",
        locality: r.Circuit?.Location?.locality ?? "",
        country: r.Circuit?.Location?.country ?? "",
        raceDateIso: raceIso,
        raceDateLabelTr: formatDateLongTr(raceIso),
        raceTimeTr: r.time ? formatKickoffTimeTr(raceIso) : "--:--",
        tvChannelTr: "beIN SPORTS",
        isPast: raceEndMs < nowMs,
        sessions,
      };
    });

    const nextRace = races.find((r) => !r.isPast) ?? null;

    return {
      season,
      fetchedAt: new Date().toISOString(),
      nextRace,
      races,
    };
  } catch {
    return {
      season: String(new Date().getFullYear()),
      fetchedAt: new Date().toISOString(),
      nextRace: null,
      races: [],
    };
  }
}
