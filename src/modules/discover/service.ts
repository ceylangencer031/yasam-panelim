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

export interface MediaHubBundle {
  fetchedAt: string;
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

export async function fetchMediaHub(): Promise<MediaHubBundle> {
  const [movies, seriesEpisodes] = await Promise.all([
    fetchDigitalMoviesTr(),
    fetchNewStreamingSeries(),
  ]);

  return {
    fetchedAt: new Date().toISOString(),
    movies,
    seriesEpisodes,
  };
}
