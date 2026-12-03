export interface FreeGameItem {
  id: string;
  title: string;
  description: string;
  image: string | null;
  store: "Epic Games";
  status: "free_now" | "upcoming_free";
  startDate: string | null;
  endDate: string | null;
  storeUrl: string;
}

export interface DiscountGameItem {
  id: string;
  title: string;
  image: string | null;
  store: "Steam" | "Epic Games";
  discountPercent: number;
  normalPriceText: string;
  salePriceText: string;
  metacriticScore: number | null;
  storeUrl: string;
}

export interface UpcomingGameItem {
  id: string;
  title: string;
  image: string | null;
  priceText: string;
  discountPercent: number;
  kind: "coming_soon" | "new_release";
  storeUrl: string;
}

export interface GamesHubBundle {
  fetchedAt: string;
  epicFreeNow: FreeGameItem[];
  epicUpcomingFree: FreeGameItem[];
  steamSpecials: DiscountGameItem[];
  topDeals: DiscountGameItem[];
  comingSoon: UpcomingGameItem[];
  newReleases: UpcomingGameItem[];
}

export interface DigitalMovieItem {
  id: string;
  title: string;
  genre: string;
  releaseDateLabel: string;
  summary: string;
  poster: string | null;
  priceText: string | null;
  link: string;
}

export interface NewEpisodeItem {
  id: string;
  showName: string;
  episodeTitle: string;
  season: number;
  episode: number;
  network: string;
  rating: number | null;
  poster: string | null;
  airDate: string;
  link: string;
}

export interface MediaCardItem {
  id: string;
  kind: "movie" | "series";
  title: string;
  originalTitle?: string;
  genre: string;
  releaseDateLabel: string;
  summary: string;
  poster: string | null;
  imdbRating: string | null;
  imdbId: string | null;
  tmdbRating: number | null;
  awards: string | null;
  youtubeTrailerKey: string | null;
  previewVideoUrl: string | null;
  trailerSearchUrl: string;
  imdbUrl: string;
  network?: string | null;
}

export interface MediaHubBundle {
  fetchedAt: string;
  tmdbConfigured: boolean;
  omdbConfigured: boolean;
  upcomingMovies: MediaCardItem[];
  upcomingSeries: MediaCardItem[];
  nowPlayingMovies: MediaCardItem[];
  series: MediaCardItem[];
  awardedPicks: MediaCardItem[];
  movies: DigitalMovieItem[];
  seriesEpisodes: NewEpisodeItem[];
}

function safeHttpsUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && u.hostname.includes(".")) {
      return u.toString();
    }
    if (u.protocol === "http:" && u.hostname.includes(".")) {
      u.protocol = "https:";
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

interface EpicElement {
  id?: string;
  title?: string;
  description?: string;
  productSlug?: string | null;
  urlSlug?: string | null;
  catalogNs?: { mappings?: { pageSlug?: string }[] };
  keyImages?: { type?: string; url?: string }[];
  price?: { totalPrice?: { discountPrice?: number; originalPrice?: number } };
  promotions?: {
    promotionalOffers?: {
      promotionalOffers?: {
        startDate?: string;
        endDate?: string;
        discountSetting?: { discountPercentage?: number };
      }[];
    }[];
    upcomingPromotionalOffers?: {
      promotionalOffers?: {
        startDate?: string;
        endDate?: string;
        discountSetting?: { discountPercentage?: number };
      }[];
    }[];
  } | null;
}

async function fetchEpicFreeGames(): Promise<{
  freeNow: FreeGameItem[];
  upcoming: FreeGameItem[];
}> {
  try {
    const res = await fetch(
      "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=tr&country=TR&allowCountries=TR",
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return { freeNow: [], upcoming: [] };
    const data = (await res.json()) as {
      data?: { Catalog?: { searchStore?: { elements?: EpicElement[] } } };
    };
    const elements = data.data?.Catalog?.searchStore?.elements ?? [];
    const freeNow: FreeGameItem[] = [];
    const upcoming: FreeGameItem[] = [];

    for (const el of elements) {
      if (!el.id || !el.title) continue;

      const activeOffer =
        el.promotions?.promotionalOffers?.[0]?.promotionalOffers?.find(
          (o) => o.discountSetting?.discountPercentage === 0
        );
      const nextOffer =
        el.promotions?.upcomingPromotionalOffers?.[0]?.promotionalOffers?.find(
          (o) => o.discountSetting?.discountPercentage === 0
        );

      const isCurrentlyFree =
        Boolean(activeOffer) &&
        (el.price?.totalPrice?.discountPrice ?? 1) === 0;

      if (!isCurrentlyFree && !nextOffer) continue;

      const preferredImg =
        el.keyImages?.find((k) => k.type === "OfferImageWide")?.url ??
        el.keyImages?.find((k) => k.type === "DieselStoreFrontWide")?.url ??
        el.keyImages?.find((k) => k.type === "Thumbnail")?.url ??
        el.keyImages?.[0]?.url ??
        null;

      const slug =
        el.catalogNs?.mappings?.[0]?.pageSlug ??
        el.productSlug ??
        el.urlSlug ??
        "";
      const cleanSlug = slug.replace(/\/home$/, "");
      const storeUrl = cleanSlug
        ? `https://store.epicgames.com/tr/p/${cleanSlug}`
        : "https://store.epicgames.com/tr/free-games";

      const item: FreeGameItem = {
        id: el.id,
        title: el.title,
        description: el.description ?? "",
        image: safeHttpsUrl(preferredImg),
        store: "Epic Games",
        status: isCurrentlyFree ? "free_now" : "upcoming_free",
        startDate: (isCurrentlyFree ? activeOffer : nextOffer)?.startDate ?? null,
        endDate: (isCurrentlyFree ? activeOffer : nextOffer)?.endDate ?? null,
        storeUrl,
      };

      if (isCurrentlyFree) {
        freeNow.push(item);
      } else {
        upcoming.push(item);
      }
    }

    return { freeNow, upcoming };
  } catch {
    return { freeNow: [], upcoming: [] };
  }
}

interface SteamCategoryItem {
  id?: number;
  name?: string;
  discounted?: boolean;
  discount_percent?: number;
  original_price?: number | null;
  final_price?: number | null;
  currency?: string;
  large_capsule_image?: string;
  header_image?: string;
}

function formatSteamPrice(
  cents: number | null | undefined,
  currency?: string
): string {
  if (!cents || cents <= 0) return "Ücretsiz / Duyurulacak";
  const val = cents / 100;
  const code = currency === "TRY" ? "TRY" : "USD";
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

async function fetchSteamFeatured(): Promise<{
  specials: DiscountGameItem[];
  comingSoon: UpcomingGameItem[];
  newReleases: UpcomingGameItem[];
}> {
  try {
    const res = await fetch(
      "https://store.steampowered.com/api/featuredcategories?cc=tr&l=turkish",
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return { specials: [], comingSoon: [], newReleases: [] };
    const data = (await res.json()) as {
      specials?: { items?: SteamCategoryItem[] };
      coming_soon?: { items?: SteamCategoryItem[] };
      new_releases?: { items?: SteamCategoryItem[] };
    };

    const specials: DiscountGameItem[] = (data.specials?.items ?? [])
      .filter((i) => i.id && i.name && (i.discount_percent ?? 0) > 0)
      .slice(0, 12)
      .map((i) => ({
        id: `steam_${i.id}`,
        title: i.name ?? "",
        image: safeHttpsUrl(i.header_image ?? i.large_capsule_image),
        store: "Steam",
        discountPercent: i.discount_percent ?? 0,
        normalPriceText: formatSteamPrice(i.original_price, i.currency),
        salePriceText: formatSteamPrice(i.final_price, i.currency),
        metacriticScore: null,
        storeUrl: `https://store.steampowered.com/app/${i.id}/`,
      }));

    const seenComing = new Set<number>();
    const comingSoon: UpcomingGameItem[] = (data.coming_soon?.items ?? [])
      .filter((i) => {
        if (!i.id || !i.name || seenComing.has(i.id)) return false;
        seenComing.add(i.id);
        return true;
      })
      .slice(0, 12)
      .map((i) => ({
        id: `steam_cs_${i.id}`,
        title: i.name ?? "",
        image: safeHttpsUrl(i.header_image ?? i.large_capsule_image),
        priceText: i.final_price
          ? formatSteamPrice(i.final_price, i.currency)
          : "Yakında Çıkacak",
        discountPercent: i.discount_percent ?? 0,
        kind: "coming_soon",
        storeUrl: `https://store.steampowered.com/app/${i.id}/`,
      }));

    const seenNew = new Set<number>();
    const newReleases: UpcomingGameItem[] = (data.new_releases?.items ?? [])
      .filter((i) => {
        if (!i.id || !i.name || seenNew.has(i.id)) return false;
        seenNew.add(i.id);
        return true;
      })
      .slice(0, 12)
      .map((i) => ({
        id: `steam_nr_${i.id}`,
        title: i.name ?? "",
        image: safeHttpsUrl(i.header_image ?? i.large_capsule_image),
        priceText: formatSteamPrice(i.final_price, i.currency),
        discountPercent: i.discount_percent ?? 0,
        kind: "new_release",
        storeUrl: `https://store.steampowered.com/app/${i.id}/`,
      }));

    return { specials, comingSoon, newReleases };
  } catch {
    return { specials: [], comingSoon: [], newReleases: [] };
  }
}

interface CheapSharkDeal {
  dealID?: string;
  title?: string;
  storeID?: string;
  salePrice?: string;
  normalPrice?: string;
  savings?: string;
  metacriticScore?: string;
  steamAppID?: string | null;
  thumb?: string;
}

async function fetchTopMetacriticDeals(): Promise<DiscountGameItem[]> {
  try {
    const res = await fetch(
      "https://www.cheapshark.com/api/1.0/deals?storeID=1,25&sortBy=Metacritic&onSale=1&lowerPrice=0&metacritic=75&pageSize=14",
      {
        headers: { "User-Agent": "YasamPanelim/1.0 (personal-dashboard)" },
        next: { revalidate: 1800 },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as CheapSharkDeal[];
    const seen = new Set<string>();
    const list: DiscountGameItem[] = [];

    for (const d of data) {
      if (!d.dealID || !d.title || seen.has(d.title.toLowerCase())) continue;
      seen.add(d.title.toLowerCase());
      const pct = Math.round(Number(d.savings ?? 0));
      if (pct < 20) continue;
      const meta = Number(d.metacriticScore ?? 0);

      list.push({
        id: `cs_${d.dealID}`,
        title: d.title,
        image: safeHttpsUrl(d.thumb),
        store: d.storeID === "25" ? "Epic Games" : "Steam",
        discountPercent: pct,
        normalPriceText: `$${d.normalPrice ?? "0"}`,
        salePriceText:
          Number(d.salePrice ?? 0) === 0 ? "Ücretsiz" : `$${d.salePrice}`,
        metacriticScore: meta > 0 ? meta : null,
        storeUrl: d.steamAppID
          ? `https://store.steampowered.com/app/${d.steamAppID}/`
          : `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
      });
    }

    return list.slice(0, 10);
  } catch {
    return [];
  }
}

export async function fetchGamesHub(): Promise<GamesHubBundle> {
  const [epic, steam, topDeals] = await Promise.all([
    fetchEpicFreeGames(),
    fetchSteamFeatured(),
    fetchTopMetacriticDeals(),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    epicFreeNow: epic.freeNow,
    epicUpcomingFree: epic.upcoming,
    steamSpecials: steam.specials,
    topDeals,
    comingSoon: steam.comingSoon,
    newReleases: steam.newReleases,
  };
}

interface ItunesEntry {
  id?: { attributes?: { "im:id"?: string } };
  "im:name"?: { label?: string };
  "im:image"?: { label?: string }[];
  "im:price"?: { label?: string };
  "im:releaseDate"?: { attributes?: { label?: string } };
  category?: { attributes?: { label?: string } };
  summary?: { label?: string };
  link?: { attributes?: { href?: string } }[];
}

async function fetchDigitalMoviesTr(): Promise<DigitalMovieItem[]> {
  try {
    const res = await fetch(
      "https://itunes.apple.com/tr/rss/topmovies/limit=20/json",
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { feed?: { entry?: ItunesEntry[] } };
    const entries = data.feed?.entry ?? [];

    return entries
      .filter((e) => e["im:name"]?.label)
      .map((e, idx) => {
        const imgs = e["im:image"] ?? [];
        const largestImg = imgs[imgs.length - 1]?.label ?? null;
        // Daha yüksek çözünürlüklü poster (170x170 -> 400x400)
        const hiResPoster = largestImg
          ? largestImg.replace(/\/\d+x\d+bb\./, "/400x400bb.")
          : null;
        return {
          id: e.id?.attributes?.["im:id"] ?? `mov_${idx}`,
          title: e["im:name"]?.label ?? "",
          genre: e.category?.attributes?.label ?? "Film",
          releaseDateLabel: e["im:releaseDate"]?.attributes?.label ?? "",
          summary: (e.summary?.label ?? "").slice(0, 220),
          poster: safeHttpsUrl(hiResPoster),
          priceText: e["im:price"]?.label ?? null,
          link:
            e.link?.[0]?.attributes?.href ??
            "https://tv.apple.com/tr",
        };
      });
  } catch {
    return [];
  }
}

interface TvMazeEpisode {
  id?: number;
  name?: string;
  season?: number;
  number?: number;
  airdate?: string;
  url?: string;
  _embedded?: {
    show?: {
      name?: string;
      rating?: { average?: number | null };
      image?: { medium?: string; original?: string } | null;
      webChannel?: { name?: string } | null;
      network?: { name?: string } | null;
    };
  };
}

async function fetchNewStreamingSeries(): Promise<NewEpisodeItem[]> {
  try {
    const todayIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Istanbul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const res = await fetch(
      `https://api.tvmaze.com/schedule/web?date=${todayIso}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const raw = (await res.json()) as TvMazeEpisode[];

    const popularPlatforms = [
      "netflix",
      "amazon",
      "prime",
      "apple tv",
      "disney",
      "hbo",
      "max",
      "hulu",
      "paramount",
      "peacock",
      "gain",
      "blutv",
      "tabii",
      "exxen",
    ];

    const seenShow = new Set<string>();
    const mapped: NewEpisodeItem[] = [];

    for (const ep of raw) {
      const show = ep._embedded?.show;
      if (!ep.id || !show?.name || !show.image?.medium) continue;
      const key = show.name.toLowerCase();
      if (seenShow.has(key)) continue;

      const network =
        show.webChannel?.name ?? show.network?.name ?? "Dijital Platform";
      const isMajor = popularPlatforms.some((p) =>
        network.toLowerCase().includes(p)
      );
      const rating = show.rating?.average ?? null;

      if (!isMajor && (rating ?? 0) < 6.5) continue;

      seenShow.add(key);
      mapped.push({
        id: String(ep.id),
        showName: show.name,
        episodeTitle: ep.name ?? "Yeni Bölüm",
        season: ep.season ?? 1,
        episode: ep.number ?? 1,
        network,
        rating,
        poster: safeHttpsUrl(show.image.medium),
        airDate: ep.airdate ?? todayIso,
        link: ep.url ?? "https://www.tvmaze.com",
      });
    }

    return mapped
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 18);
  } catch {
    return [];
  }
}

function buildYoutubeTrailerSearch(title: string, kind: "movie" | "series") {
  const q = `${title} ${kind === "series" ? "dizi" : "film"} resmi fragman official trailer`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

function buildImdbSearchUrl(title: string, imdbId?: string | null) {
  if (imdbId && /^tt\d+$/.test(imdbId)) {
    return `https://www.imdb.com/title/${imdbId}/`;
  }
  return `https://www.imdb.com/find/?q=${encodeURIComponent(title)}`;
}

function translateAwardsTr(raw?: string | null): string | null {
  if (!raw || raw === "N/A") return null;
  return raw
    .replace(/Won (\d+) Oscars?/gi, "$1 Oscar kazandı")
    .replace(/Nominated for (\d+) Oscars?/gi, "$1 Oscar adaylığı")
    .replace(/Won (\d+) Primetime Emmys?/gi, "$1 Emmy kazandı")
    .replace(/Nominated for (\d+) Primetime Emmys?/gi, "$1 Emmy adaylığı")
    .replace(/Won (\d+) Golden Globes?/gi, "$1 Altın Küre kazandı")
    .replace(/(\d+) wins? & (\d+) nominations? total/gi, "$1 ödül · $2 adaylık")
    .replace(/(\d+) wins? & (\d+) nominations?/gi, "$1 ödül · $2 adaylık")
    .replace(/(\d+) wins?/gi, "$1 ödül")
    .replace(/(\d+) nominations?/gi, "$1 adaylık");
}

function formatDateLabelTr(iso?: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

const TMDB_GENRE_TR: Record<number, string> = {
  28: "Aksiyon",
  12: "Macera",
  16: "Animasyon",
  35: "Komedi",
  80: "Suç",
  99: "Belgesel",
  18: "Dram",
  10751: "Aile",
  14: "Fantastik",
  36: "Tarih",
  27: "Korku",
  10402: "Müzik",
  9648: "Gizem",
  10749: "Romantik",
  878: "Bilim Kurgu",
  53: "Gerilim",
  10752: "Savaş",
  37: "Western",
  10759: "Aksiyon & Macera",
  10765: "Bilim Kurgu & Fantastik",
};

interface OmdbResponse {
  Response?: string;
  imdbRating?: string;
  imdbID?: string;
  Awards?: string;
}

async function fetchOmdbEnrichment(params: {
  imdbId?: string | null;
  title: string;
  kind: "movie" | "series";
}): Promise<{
  imdbRating: string | null;
  imdbId: string | null;
  awards: string | null;
} | null> {
  const apiKey = process.env.OMDB_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const query = params.imdbId
      ? `i=${encodeURIComponent(params.imdbId)}`
      : `t=${encodeURIComponent(params.title)}&type=${params.kind}`;
    const res = await fetch(`https://www.omdbapi.com/?apikey=${apiKey}&${query}`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as OmdbResponse;
    if (data.Response !== "True") return null;
    return {
      imdbRating:
        data.imdbRating && data.imdbRating !== "N/A" ? data.imdbRating : null,
      imdbId: data.imdbID && data.imdbID !== "N/A" ? data.imdbID : null,
      awards: translateAwardsTr(data.Awards),
    };
  } catch {
    return null;
  }
}

interface TmdbResultItem {
  id: number;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  genre_ids?: number[];
}

async function fetchTmdbList(
  path: string,
  kind: "movie" | "series",
  limit = 10
): Promise<MediaCardItem[]> {
  const tmdbKey = process.env.TMDB_API_KEY?.trim();
  if (!tmdbKey) return [];

  try {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(
      `https://api.themoviedb.org/3${path}${sep}api_key=${tmdbKey}&language=tr-TR`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: TmdbResultItem[] };
    const slice = (data.results ?? []).slice(0, limit);

    const enriched = await Promise.all(
      slice.map(async (item) => {
        const title = item.title || item.name || "";
        const originalTitle = item.original_title || item.original_name || title;
        const rawDate = item.release_date || item.first_air_date || "";
        const genres = (item.genre_ids ?? [])
          .slice(0, 2)
          .map((g) => TMDB_GENRE_TR[g])
          .filter(Boolean)
          .join(" · ");

        // Fragman + IMDb ID tek detay isteğinde
        let youtubeTrailerKey: string | null = null;
        let imdbId: string | null = null;
        try {
          const detailRes = await fetch(
            `https://api.themoviedb.org/3/${kind === "movie" ? "movie" : "tv"}/${item.id}?api_key=${tmdbKey}&append_to_response=videos,external_ids`,
            { next: { revalidate: 21600 } }
          );
          if (detailRes.ok) {
            const detail = (await detailRes.json()) as {
              imdb_id?: string | null;
              external_ids?: { imdb_id?: string | null };
              videos?: {
                results?: Array<{
                  site?: string;
                  type?: string;
                  key?: string;
                }>;
              };
            };
            imdbId = detail.imdb_id ?? detail.external_ids?.imdb_id ?? null;
            const vids = detail.videos?.results ?? [];
            const yt =
              vids.find(
                (v) => v.site === "YouTube" && v.type === "Trailer" && v.key
              ) ??
              vids.find((v) => v.site === "YouTube" && v.key);
            youtubeTrailerKey = yt?.key ?? null;
          }
        } catch {
          // ignore
        }

        const omdb = await fetchOmdbEnrichment({
          imdbId,
          title: originalTitle,
          kind,
        });
        const finalImdbId = omdb?.imdbId ?? imdbId;

        return {
          id: `tmdb_${kind}_${item.id}`,
          kind,
          title,
          originalTitle,
          genre: genres || (kind === "movie" ? "Film" : "Dizi"),
          releaseDateLabel: formatDateLabelTr(rawDate),
          summary: (item.overview || "").slice(0, 220),
          poster: item.poster_path
            ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
            : null,
          imdbRating: omdb?.imdbRating ?? null,
          imdbId: finalImdbId,
          tmdbRating:
            item.vote_average && item.vote_average > 0
              ? Math.round(item.vote_average * 10) / 10
              : null,
          awards: omdb?.awards ?? null,
          youtubeTrailerKey,
          previewVideoUrl: null,
          trailerSearchUrl: buildYoutubeTrailerSearch(title, kind),
          imdbUrl: buildImdbSearchUrl(originalTitle || title, finalImdbId),
        } satisfies MediaCardItem;
      })
    );

    return enriched;
  } catch {
    return [];
  }
}

interface ItunesSearchResult {
  trackId?: number;
  trackName?: string;
  primaryGenreName?: string;
  releaseDate?: string;
  longDescription?: string;
  shortDescription?: string;
  artworkUrl100?: string;
  previewUrl?: string;
}

async function lookupItunesPreview(
  title: string,
  country: "tr" | "us" = "tr"
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=movie&country=${country}&limit=1`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { results?: ItunesSearchResult[] };
    const url = safeHttpsUrl(data.results?.[0]?.previewUrl ?? null);
    if (url || country === "us") return url;
    return lookupItunesPreview(title, "us");
  } catch {
    return null;
  }
}

async function lookupImdbIdPublic(
  title: string
): Promise<{ imdbId: string | null }> {
  try {
    const cleaned = title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .trim();
    const firstChar = cleaned[0];
    if (!firstChar || !/[a-z0-9]/.test(firstChar)) return { imdbId: null };
    const slug = encodeURIComponent(cleaned.slice(0, 40).replace(/\s+/g, "_"));
    const res = await fetch(
      `https://v3.sg.media-imdb.com/suggestion/${firstChar}/${slug}.json`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return { imdbId: null };
    const data = (await res.json()) as {
      d?: Array<{ id?: string; l?: string; qid?: string }>;
    };
    const match = (data.d ?? []).find(
      (item) =>
        item.id &&
        /^tt\d+$/.test(item.id) &&
        (item.qid === "movie" ||
          item.qid === "tvSeries" ||
          item.qid === "tvMiniSeries")
    );
    return { imdbId: match?.id ?? null };
  } catch {
    return { imdbId: null };
  }
}

interface ItunesRssEntryFull extends ItunesEntry {
  "im:releaseDate"?: {
    label?: string;
    attributes?: { label?: string };
  };
}

async function fetchItunesRecentAndUpcomingMovies(): Promise<{
  upcoming: MediaCardItem[];
  nowPlaying: MediaCardItem[];
}> {
  try {
    const [trRes, usRes] = await Promise.all([
      fetch("https://itunes.apple.com/tr/rss/topmovies/limit=50/json", {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
      fetch("https://itunes.apple.com/us/rss/topmovies/limit=50/json", {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
    ]);

    const entries: Array<{ entry: ItunesRssEntryFull; region: "tr" | "us" }> =
      [];

    if (trRes?.ok) {
      const data = (await trRes.json()) as {
        feed?: { entry?: ItunesRssEntryFull[] };
      };
      for (const e of data.feed?.entry ?? []) {
        entries.push({ entry: e, region: "tr" });
      }
    }
    if (usRes?.ok) {
      const data = (await usRes.json()) as {
        feed?: { entry?: ItunesRssEntryFull[] };
      };
      for (const e of data.feed?.entry ?? []) {
        entries.push({ entry: e, region: "us" });
      }
    }

    const nowMs = Date.now();
    const oneYearAgoMs = nowMs - 365 * 86400_000;
    const sixtyDaysAgoMs = nowMs - 60 * 86400_000;

    const seen = new Set<string>();
    const parsed = entries
      .map(({ entry: e, region }, idx) => {
        const title = (e["im:name"]?.label ?? "").trim();
        if (!title) return null;
        const norm = title.toLowerCase();
        if (seen.has(norm)) return null;
        seen.add(norm);

        const isoDate = e["im:releaseDate"]?.label ?? "";
        const ts = isoDate ? Date.parse(isoDate) : 0;
        if (!ts || Number.isNaN(ts)) return null;
        // 1 yıldan eski filmleri (örn. 2024 ve öncesi) ele
        if (ts < oneYearAgoMs) return null;

        const imgs = e["im:image"] ?? [];
        const largestImg = imgs[imgs.length - 1]?.label ?? null;
        const hiResPoster = largestImg
          ? largestImg.replace(/\/\d+x\d+bb\./, "/600x600bb.")
          : null;

        return {
          id: `itunes_${region}_${e.id?.attributes?.["im:id"] ?? idx}`,
          title,
          genre: e.category?.attributes?.label ?? "Film",
          releaseTs: ts,
          releaseDateLabel: formatDateLabelTr(isoDate),
          summary: (e.summary?.label ?? "").slice(0, 220),
          poster: safeHttpsUrl(hiResPoster),
          region,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.releaseTs - a.releaseTs);

    // Gelecek tarihli (ön sipariş) veya son 60 günde çıkmış en yeni filmler -> Yakında / En Yeni
    const upcomingRaw = parsed
      .filter((m) => m.releaseTs >= sixtyDaysAgoMs)
      .slice(0, 10);
    const upcomingIds = new Set(upcomingRaw.map((m) => m.id));

    // Son 1 yıl içindeki güncel vizyon / dijital filmler (eski 2024 filmleri hariç)
    const nowPlayingRaw = parsed
      .filter((m) => m.releaseTs <= nowMs && !upcomingIds.has(m.id))
      .slice(0, 12);

    const enrichList = async (list: typeof parsed): Promise<MediaCardItem[]> =>
      Promise.all(
        list.map(async (m) => {
          const [previewVideoUrl, imdbPublic, omdb] = await Promise.all([
            lookupItunesPreview(m.title, m.region),
            lookupImdbIdPublic(m.title),
            fetchOmdbEnrichment({ title: m.title, kind: "movie" }),
          ]);
          const finalImdbId = omdb?.imdbId ?? imdbPublic.imdbId;
          return {
            id: m.id,
            kind: "movie" as const,
            title: m.title,
            genre: m.genre,
            releaseDateLabel: m.releaseDateLabel,
            summary: m.summary,
            poster: m.poster,
            imdbRating: omdb?.imdbRating ?? null,
            imdbId: finalImdbId,
            tmdbRating: null,
            awards: omdb?.awards ?? null,
            youtubeTrailerKey: null,
            previewVideoUrl,
            trailerSearchUrl: buildYoutubeTrailerSearch(m.title, "movie"),
            imdbUrl: buildImdbSearchUrl(m.title, finalImdbId),
          } satisfies MediaCardItem;
        })
      );

    const [upcoming, nowPlaying] = await Promise.all([
      enrichList(upcomingRaw),
      enrichList(nowPlayingRaw.length > 0 ? nowPlayingRaw : parsed.slice(0, 12)),
    ]);

    return { upcoming, nowPlaying };
  } catch {
    return { upcoming: [], nowPlaying: [] };
  }
}

interface TvMazeUpcomingEpisode extends TvMazeEpisode {
  _embedded?: {
    show?: {
      id?: number;
      name?: string;
      genres?: string[];
      summary?: string | null;
      rating?: { average?: number | null };
      externals?: { imdb?: string | null };
      image?: { medium?: string; original?: string } | null;
      webChannel?: { name?: string } | null;
      network?: { name?: string } | null;
    };
  };
}

async function fetchUpcomingTvMazePremieres(): Promise<MediaCardItem[]> {
  try {
    const popularPlatforms = [
      "netflix",
      "amazon",
      "prime",
      "apple tv",
      "disney",
      "hbo",
      "max",
      "hulu",
      "paramount",
      "peacock",
      "fx",
      "showtime",
      "starz",
      "gain",
      "blutv",
      "tabii",
      "exxen",
    ];

    // Önümüzdeki 10 günün dijital platform prömiyerlerini paralel çek
    const dates: string[] = [];
    const now = new Date();
    for (let offset = 1; offset <= 10; offset++) {
      const d = new Date(now.getTime() + offset * 86400_000);
      const iso = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Istanbul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d);
      dates.push(iso);
    }

    const responses = await Promise.all(
      dates.map((iso) =>
        fetch(`https://api.tvmaze.com/schedule/web?date=${iso}`, {
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(4500),
        })
          .then((r) => (r.ok ? (r.json() as Promise<TvMazeUpcomingEpisode[]>) : []))
          .catch(() => [] as TvMazeUpcomingEpisode[])
      )
    );

    const seen = new Set<string>();
    const items: Array<{ item: MediaCardItem; priority: number; airdate: string }> =
      [];

    for (const dayList of responses) {
      for (const ep of dayList) {
        const show = ep._embedded?.show;
        if (!show?.name || !show.image?.medium) continue;
        const norm = show.name.toLowerCase();
        if (seen.has(norm)) continue;

        const network =
          show.webChannel?.name ?? show.network?.name ?? "Dijital Platform";
        const isMajor = popularPlatforms.some((p) =>
          network.toLowerCase().includes(p)
        );
        const isPremiere = ep.number === 1;
        const rating = show.rating?.average ?? null;

        // Büyük platformlardaki yeni sezon / yeni dizi prömiyerlerini öne çıkar
        if (!isMajor && !isPremiere) continue;
        if (!isMajor && (rating ?? 0) < 7.0) continue;

        seen.add(norm);
        const imdbId = show.externals?.imdb ?? null;
        const cleanSummary = (show.summary ?? "")
          .replace(/<[^>]+>/g, "")
          .trim()
          .slice(0, 210);
        const seasonTag =
          ep.season && ep.number === 1
            ? `${ep.season}. Sezon Prömiyeri`
            : ep.season && ep.number
              ? `S${ep.season} B${ep.number}`
              : "Yeni Bölüm";

        items.push({
          priority: (isPremiere ? 20 : 0) + (isMajor ? 10 : 0) + (rating ?? 0),
          airdate: ep.airdate ?? "",
          item: {
            id: `tvmaze_up_${show.id ?? ep.id}`,
            kind: "series",
            title: show.name,
            genre:
              (show.genres ?? []).slice(0, 2).join(" · ") || seasonTag,
            releaseDateLabel: ep.airdate
              ? `${formatDateLabelTr(ep.airdate)} · ${seasonTag}`
              : seasonTag,
            summary: cleanSummary || `${network} üzerinde yakında yayınlanacak.`,
            poster: safeHttpsUrl(show.image.medium),
            imdbRating: rating ? rating.toFixed(1) : null,
            imdbId,
            tmdbRating: rating,
            awards: null,
            youtubeTrailerKey: null,
            previewVideoUrl: null,
            trailerSearchUrl: buildYoutubeTrailerSearch(show.name, "series"),
            imdbUrl: buildImdbSearchUrl(show.name, imdbId),
            network,
          },
        });
      }
    }

    return items
      .sort((a, b) => b.priority - a.priority || a.airdate.localeCompare(b.airdate))
      .slice(0, 8)
      .map((x) => x.item);
  } catch {
    return [];
  }
}

async function fetchTvMazeShowsWithImdb(): Promise<MediaCardItem[]> {
  try {
    const [p0, p1] = await Promise.all([
      fetch("https://api.tvmaze.com/shows?page=0", {
        next: { revalidate: 21600 },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
      fetch("https://api.tvmaze.com/shows?page=1", {
        next: { revalidate: 21600 },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
    ]);

    type TvMazeShowRow = {
      id: number;
      name: string;
      genres?: string[];
      premiered?: string | null;
      status?: string;
      weight?: number;
      rating?: { average?: number | null };
      externals?: { imdb?: string | null };
      image?: { medium?: string; original?: string } | null;
      summary?: string | null;
      network?: { name?: string } | null;
      webChannel?: { name?: string } | null;
    };

    const allShows: TvMazeShowRow[] = [];
    if (p0?.ok) allShows.push(...((await p0.json()) as TvMazeShowRow[]));
    if (p1?.ok) allShows.push(...((await p1.json()) as TvMazeShowRow[]));

    // Devam eden ve popülerliği (weight) yüksek güncel dizileri öne çıkar
    const picked = allShows
      .filter(
        (s) =>
          s.image?.medium &&
          s.status === "Running" &&
          (s.weight ?? 0) >= 85 &&
          (s.rating?.average ?? 0) >= 7.2
      )
      .sort(
        (a, b) =>
          (b.weight ?? 0) - (a.weight ?? 0) ||
          (b.rating?.average ?? 0) - (a.rating?.average ?? 0)
      )
      .slice(0, 12);

    return Promise.all(
      picked.map(async (s) => {
        const imdbId = s.externals?.imdb ?? null;
        const omdb = await fetchOmdbEnrichment({
          imdbId,
          title: s.name,
          kind: "series",
        });
        const cleanSummary = (s.summary ?? "")
          .replace(/<[^>]+>/g, "")
          .trim()
          .slice(0, 210);
        return {
          id: `tvmaze_show_${s.id}`,
          kind: "series",
          title: s.name,
          genre: (s.genres ?? []).slice(0, 2).join(" · ") || "Dizi",
          releaseDateLabel: formatDateLabelTr(s.premiered),
          summary: cleanSummary,
          poster: safeHttpsUrl(s.image?.medium ?? null),
          imdbRating:
            omdb?.imdbRating ??
            (s.rating?.average ? s.rating.average.toFixed(1) : null),
          imdbId: omdb?.imdbId ?? imdbId,
          tmdbRating: s.rating?.average ?? null,
          awards: omdb?.awards ?? null,
          youtubeTrailerKey: null,
          previewVideoUrl: null,
          trailerSearchUrl: buildYoutubeTrailerSearch(s.name, "series"),
          imdbUrl: buildImdbSearchUrl(s.name, omdb?.imdbId ?? imdbId),
          network: s.webChannel?.name ?? s.network?.name ?? "Dijital Platform",
        } satisfies MediaCardItem;
      })
    );
  } catch {
    return [];
  }
}

interface AwardedSeedItem {
  id: string;
  title: string;
  searchTerm: string;
  genre: string;
  year: string;
  imdbId: string;
  imdbRating: string;
  awards: string;
  summary: string;
}

const AWARDED_CINEMA_SEEDS: AwardedSeedItem[] = [
  {
    id: "award_anora",
    title: "Anora",
    searchTerm: "Anora",
    genre: "Dram · Komedi",
    year: "2024",
    imdbId: "tt28607951",
    imdbRating: "7.5",
    awards: "5 Oscar kazandı (En İyi Film, Yönetmen, Kadın Oyuncu) · Altın Palmiye",
    summary: "Brooklyn'de yaşayan genç bir kadının Rus bir oligarkın oğluyla ani evliliği sonrası yaşanan olayları konu alır.",
  },
  {
    id: "award_brutalist",
    title: "The Brutalist",
    searchTerm: "The Brutalist",
    genre: "Dram · Tarih",
    year: "2024",
    imdbId: "tt8999762",
    imdbRating: "7.4",
    awards: "3 Oscar kazandı (En İyi Erkek Oyuncu, Görüntü Yönetimi, Müzik) · 3 Altın Küre",
    summary: "Savaş sonrası Amerika'ya göç eden vizyoner mimar László Tóth'un yeniden başlama mücadelesini anlatır.",
  },
  {
    id: "award_dune2",
    title: "Dune: Çöl Gezegeni Bölüm İki",
    searchTerm: "Dune Part Two",
    genre: "Bilim Kurgu · Macera",
    year: "2024",
    imdbId: "tt15239678",
    imdbRating: "8.5",
    awards: "2 Oscar kazandı (En İyi Görsel Efekt, Ses) · 5 Oscar adaylığı",
    summary: "Paul Atreides, Chani ve Fremenler ile birleşerek ailesini yok edenlere karşı destansı bir intikam savaşına girer.",
  },
  {
    id: "award_oppenheimer",
    title: "Oppenheimer",
    searchTerm: "Oppenheimer",
    genre: "Biyografi · Dram",
    year: "2023",
    imdbId: "tt15398776",
    imdbRating: "8.3",
    awards: "7 Oscar kazandı (En İyi Film, Yönetmen, Erkek Oyuncu) · 5 Altın Küre",
    summary: "Atom bombasının geliştirilme sürecine liderlik eden fizikçi J. Robert Oppenheimer'ın çarpıcı yaşam öyküsü.",
  },
  {
    id: "award_poorthings",
    title: "Zavallılar (Poor Things)",
    searchTerm: "Poor Things",
    genre: "Fantastik · Dram",
    year: "2023",
    imdbId: "tt14230458",
    imdbRating: "7.8",
    awards: "4 Oscar kazandı (En İyi Kadın Oyuncu, Yapım Tasarımı) · Altın Aslan",
    summary: "Sıra dışı bir bilim insanı tarafından hayata döndürülen Bella Baxter'ın dünyayı keşfetme yolculuğu.",
  },
  {
    id: "award_parasite",
    title: "Parazit (Parasite)",
    searchTerm: "Parasite",
    genre: "Gerilim · Dram",
    year: "2019",
    imdbId: "tt6751668",
    imdbRating: "8.5",
    awards: "4 Oscar kazandı (En İyi Film, Yönetmen, Senaryo) · Altın Palmiye",
    summary: "Sınıf farkları etrafında şekillenen, iki ailenin beklenmedik biçimde kesişen sürükleyici hikâyesi.",
  },
  {
    id: "award_eeaao",
    title: "Her Şey Her Yerde Aynı Anda",
    searchTerm: "Everything Everywhere All at Once",
    genre: "Bilim Kurgu · Aksiyon",
    year: "2022",
    imdbId: "tt6710474",
    imdbRating: "7.8",
    awards: "7 Oscar kazandı (En İyi Film, Yönetmen, Kadın Oyuncu) · 2 Altın Küre",
    summary: "Çoklu evrenler arasında savrulan bir annenin ailesini ve gerçekliği kurtarma mücadelesi.",
  },
  {
    id: "award_interstellar",
    title: "Yıldızlararası (Interstellar)",
    searchTerm: "Interstellar",
    genre: "Bilim Kurgu · Dram",
    year: "2014",
    imdbId: "tt0816692",
    imdbRating: "8.7",
    awards: "1 Oscar kazandı (En İyi Görsel Efekt) · 5 Oscar adaylığı",
    summary: "İnsanlığın geleceğini kurtarmak için bir solucan deliğinden geçerek yeni gezegenler arayan kâşiflerin hikâyesi.",
  },
  {
    id: "award_darkknight",
    title: "Kara Şövalye (The Dark Knight)",
    searchTerm: "The Dark Knight",
    genre: "Aksiyon · Suç",
    year: "2008",
    imdbId: "tt0468569",
    imdbRating: "9.0",
    awards: "2 Oscar kazandı (En İyi Yardımcı Erkek Oyuncu, Ses Kurgusu) · 8 Oscar adaylığı",
    summary: "Batman, Gotham şehrini kaosa sürükleyen Joker'e karşı en zorlu sınavını verir.",
  },
  {
    id: "award_flow",
    title: "Flow (Akış)",
    searchTerm: "Flow",
    genre: "Animasyon · Macera",
    year: "2024",
    imdbId: "tt4772188",
    imdbRating: "7.9",
    awards: "1 Oscar kazandı (En İyi Animasyon) · Altın Küre kazandı",
    summary: "Büyük bir selin ardından hayatta kalmak için tek bir teknede buluşan hayvanların sözsüz, büyüleyici yolculuğu.",
  },
];

async function fetchAwardedCinemaPicks(): Promise<MediaCardItem[]> {
  return Promise.all(
    AWARDED_CINEMA_SEEDS.map(async (seed) => {
      let poster: string | null = null;
      let previewVideoUrl: string | null = null;
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(seed.searchTerm)}&media=movie&country=us&limit=1`,
          { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) }
        );
        if (res.ok) {
          const data = (await res.json()) as { results?: ItunesSearchResult[] };
          const hit = data.results?.[0];
          if (hit?.artworkUrl100) {
            poster = safeHttpsUrl(
              hit.artworkUrl100.replace(/\/\d+x\d+bb\./, "/600x600bb.")
            );
          }
          previewVideoUrl = safeHttpsUrl(hit?.previewUrl ?? null);
        }
      } catch {
        // ignore
      }

      const omdb = await fetchOmdbEnrichment({
        imdbId: seed.imdbId,
        title: seed.searchTerm,
        kind: "movie",
      });

      return {
        id: seed.id,
        kind: "movie" as const,
        title: seed.title,
        originalTitle: seed.searchTerm,
        genre: seed.genre,
        releaseDateLabel: seed.year,
        summary: seed.summary,
        poster,
        imdbRating: omdb?.imdbRating ?? seed.imdbRating,
        imdbId: seed.imdbId,
        tmdbRating: null,
        awards: omdb?.awards ?? seed.awards,
        youtubeTrailerKey: null,
        previewVideoUrl,
        trailerSearchUrl: buildYoutubeTrailerSearch(seed.title, "movie"),
        imdbUrl: buildImdbSearchUrl(seed.searchTerm, seed.imdbId),
      } satisfies MediaCardItem;
    })
  );
}

export async function fetchMediaHub(): Promise<MediaHubBundle> {
  const tmdbConfigured = Boolean(process.env.TMDB_API_KEY?.trim());
  const omdbConfigured = Boolean(process.env.OMDB_API_KEY?.trim());

  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const fourMonthsAgoIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() - 120 * 86400_000));

  const [movies, seriesEpisodes] = await Promise.all([
    fetchDigitalMoviesTr(),
    fetchNewStreamingSeries(),
  ]);

  let upcomingMovies: MediaCardItem[] = [];
  let upcomingSeries: MediaCardItem[] = [];
  let nowPlayingMovies: MediaCardItem[] = [];
  let series: MediaCardItem[] = [];
  let awardedPicks: MediaCardItem[] = [];

  if (tmdbConfigured) {
    const [upMovies, upSeries, now, tv, top] = await Promise.all([
      fetchTmdbList(
        `/discover/movie?region=TR&primary_release_date.gte=${todayIso}&sort_by=popularity.desc`,
        "movie",
        12
      ),
      fetchTmdbList(
        `/discover/tv?first_air_date.gte=${todayIso}&sort_by=popularity.desc`,
        "series",
        12
      ),
      fetchTmdbList(
        `/discover/movie?region=TR&primary_release_date.gte=${fourMonthsAgoIso}&primary_release_date.lte=${todayIso}&sort_by=popularity.desc`,
        "movie",
        12
      ),
      fetchTmdbList("/tv/on_the_air", "series", 12),
      fetchTmdbList("/movie/top_rated", "movie", 12),
    ]);
    upcomingMovies = upMovies;
    upcomingSeries = upSeries;
    nowPlayingMovies = now;
    series = tv;
    awardedPicks = top;
  } else {
    // Sıfır-anahtar zengin kaynak (her sekme tamamen farklı ve özgün)
    const [itunesBundle, upcomingTv, tvShows, awarded] = await Promise.all([
      fetchItunesRecentAndUpcomingMovies(),
      fetchUpcomingTvMazePremieres(),
      fetchTvMazeShowsWithImdb(),
      fetchAwardedCinemaPicks(),
    ]);

    upcomingMovies = itunesBundle.upcoming;
    upcomingSeries = upcomingTv;
    nowPlayingMovies = itunesBundle.nowPlaying;
    series = tvShows;
    awardedPicks = awarded;
  }

  return {
    fetchedAt: new Date().toISOString(),
    tmdbConfigured,
    omdbConfigured,
    upcomingMovies,
    upcomingSeries,
    nowPlayingMovies,
    series,
    awardedPicks,
    movies,
    seriesEpisodes,
  };
}
