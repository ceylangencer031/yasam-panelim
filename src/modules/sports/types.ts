export interface LeagueDefinition {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  flag: string;
  tvChannelTr: string;
  priority: number;
  includeInTeamPicker: boolean;
}

export const SUPPORTED_LEAGUES: LeagueDefinition[] = [
  {
    slug: "tur.1",
    name: "Trendyol Süper Lig",
    shortName: "Süper Lig",
    country: "Türkiye",
    flag: "🇹🇷",
    tvChannelTr: "beIN SPORTS",
    priority: 1,
    includeInTeamPicker: true,
  },
  {
    slug: "tur.2",
    name: "Trendyol 1. Lig",
    shortName: "1. Lig",
    country: "Türkiye",
    flag: "🇹🇷",
    tvChannelTr: "beIN SPORTS / TRT Spor",
    priority: 2,
    includeInTeamPicker: true,
  },
  {
    slug: "uefa.champions",
    name: "UEFA Şampiyonlar Ligi",
    shortName: "Şampiyonlar Ligi",
    country: "Avrupa",
    flag: "🏆",
    tvChannelTr: "TRT 1 / Tabii Spor",
    priority: 3,
    includeInTeamPicker: false,
  },
  {
    slug: "uefa.europa",
    name: "UEFA Avrupa Ligi",
    shortName: "Avrupa Ligi",
    country: "Avrupa",
    flag: "🏆",
    tvChannelTr: "TRT 1 / Tabii Spor",
    priority: 4,
    includeInTeamPicker: false,
  },
  {
    slug: "uefa.europa.conf",
    name: "UEFA Konferans Ligi",
    shortName: "Konferans Ligi",
    country: "Avrupa",
    flag: "🏆",
    tvChannelTr: "TRT 1 / Tabii Spor",
    priority: 5,
    includeInTeamPicker: false,
  },
  {
    slug: "eng.1",
    name: "İngiltere Premier Lig",
    shortName: "Premier Lig",
    country: "İngiltere",
    flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
    tvChannelTr: "beIN SPORTS",
    priority: 6,
    includeInTeamPicker: true,
  },
  {
    slug: "esp.1",
    name: "İspanya La Liga",
    shortName: "La Liga",
    country: "İspanya",
    flag: "🇪🇸",
    tvChannelTr: "S Sport / S Sport+",
    priority: 7,
    includeInTeamPicker: true,
  },
  {
    slug: "ita.1",
    name: "İtalya Serie A",
    shortName: "Serie A",
    country: "İtalya",
    flag: "🇮🇹",
    tvChannelTr: "S Sport / S Sport+",
    priority: 8,
    includeInTeamPicker: true,
  },
  {
    slug: "ger.1",
    name: "Almanya Bundesliga",
    shortName: "Bundesliga",
    country: "Almanya",
    flag: "🇩🇪",
    tvChannelTr: "beIN SPORTS / Tivibu Spor",
    priority: 9,
    includeInTeamPicker: true,
  },
  {
    slug: "fra.1",
    name: "Fransa Ligue 1",
    shortName: "Ligue 1",
    country: "Fransa",
    flag: "🇫🇷",
    tvChannelTr: "beIN SPORTS",
    priority: 10,
    includeInTeamPicker: true,
  },
];

export type MatchState = "pre" | "in" | "post";

export interface SportsTeamSide {
  id: string;
  name: string;
  shortName: string;
  logo: string | null;
  score: number | null;
}

export interface SportsMatch {
  id: string;
  leagueSlug: string;
  leagueName: string;
  leagueShortName: string;
  leagueFlag: string;
  tvChannelTr: string;
  leaguePriority: number;
  dateIso: string;
  kickoffTimeTr: string;
  state: MatchState;
  statusText: string;
  isLive: boolean;
  isPostponed: boolean;
  isImportant: boolean;
  homeTeam: SportsTeamSide;
  awayTeam: SportsTeamSide;
  venue: string | null;
}

export interface SportsDayBundle {
  date: string; // YYYY-MM-DD
  fetchedAt: string;
  liveCount: number;
  matches: SportsMatch[];
  errorMessage?: string;
}

export interface SportsTeamOption {
  id: string;
  name: string;
  shortName: string;
  logo: string | null;
  leagueSlug: string;
  leagueName: string;
  leagueFlag: string;
  leaguePriority: number;
}

export interface F1SessionInfo {
  label: string;
  dateIso: string;
  dateLabelTr: string;
  timeTr: string;
}

export interface F1RaceItem {
  round: number;
  season: string;
  raceName: string;
  circuitName: string;
  locality: string;
  country: string;
  raceDateIso: string;
  raceDateLabelTr: string;
  raceTimeTr: string;
  tvChannelTr: string;
  isPast: boolean;
  sessions: F1SessionInfo[];
}

export interface F1ScheduleBundle {
  season: string;
  fetchedAt: string;
  nextRace: F1RaceItem | null;
  races: F1RaceItem[];
}
