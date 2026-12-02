export interface MarketQuote {
  id: "usd" | "eur" | "gram_gold" | "btc";
  label: string;
  subLabel: string;
  price: number;
  secondaryPrice?: number;
  currency: "TRY" | "USD";
  secondaryCurrency?: "TRY" | "USD";
  changePercent: number;
}

export interface MarketsBundle {
  fetchedAt: string;
  sourceName: string;
  quotes: MarketQuote[];
}

interface YahooChartResponse {
  chart?: {
    result?: {
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
      };
    }[];
  };
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

async function fetchYahooSymbol(
  symbol: string
): Promise<{ price: number; changePercent: number } | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=2d`,
      {
        headers: { "User-Agent": BROWSER_UA },
        next: { revalidate: 120 },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as YahooChartResponse;
    const meta = data.chart?.result?.[0]?.meta;
    const price = Number(meta?.regularMarketPrice ?? 0);
    const prev = Number(meta?.chartPreviousClose ?? 0);
    if (!Number.isFinite(price) || price <= 0) return null;
    const changePercent =
      Number.isFinite(prev) && prev > 0 ? ((price - prev) / prev) * 100 : 0;
    return {
      price,
      changePercent: Math.round(changePercent * 100) / 100,
    };
  } catch {
    return null;
  }
}

async function fetchFxFallback(): Promise<{
  usdTry: number;
  eurTry: number;
} | null> {
  // 1. ExchangeRate-API (ücretsiz, anahtarsız, Vercel dostu)
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      headers: { "User-Agent": "Yonetim/1.0" },
      next: { revalidate: 180 },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        rates?: { TRY?: number; EUR?: number };
      };
      const usdTry = Number(data.rates?.TRY ?? 0);
      const usdEur = Number(data.rates?.EUR ?? 0);
      if (usdTry > 0) {
        return {
          usdTry,
          eurTry: usdEur > 0 ? usdTry / usdEur : 0,
        };
      }
    }
  } catch {
    // fallback to frankfurter
  }

  // 2. Frankfurter (ECB resmi kurları)
  try {
    const res = await fetch(
      "https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,EUR",
      {
        headers: { "User-Agent": "Yonetim/1.0" },
        next: { revalidate: 300 },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        rates?: { TRY?: number; EUR?: number };
      };
      const usdTry = Number(data.rates?.TRY ?? 0);
      const usdEur = Number(data.rates?.EUR ?? 0);
      if (usdTry > 0) {
        return {
          usdTry,
          eurTry: usdEur > 0 ? usdTry / usdEur : 0,
        };
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function fetchKrakenGoldAndBtc(): Promise<{
  goldOzUsd: number;
  goldChange: number;
  btcUsd: number;
  btcChange: number;
} | null> {
  try {
    const res = await fetch(
      "https://api.kraken.com/0/public/Ticker?pair=PAXGUSD,XBTUSD",
      {
        headers: { "User-Agent": "Yonetim/1.0" },
        next: { revalidate: 120 },
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      result?: Record<string, { c?: string[]; o?: string }>;
    };
    const r = data.result ?? {};
    const paxg = r.PAXGUSD;
    const xbt = r.XXBTZUSD ?? r.XBTUSD;

    const parsePair = (pair?: { c?: string[]; o?: string }) => {
      const last = Number(pair?.c?.[0] ?? 0);
      const open = Number(pair?.o ?? 0);
      const chg =
        last > 0 && open > 0
          ? Math.round(((last - open) / open) * 10000) / 100
          : 0;
      return { last, chg };
    };

    const g = parsePair(paxg);
    const b = parsePair(xbt);
    if (g.last <= 0 && b.last <= 0) return null;

    return {
      goldOzUsd: g.last,
      goldChange: g.chg,
      btcUsd: b.last,
      btcChange: b.chg,
    };
  } catch {
    return null;
  }
}

async function fetchCoinbaseSpot(pair: "BTC-USD" | "PAXG-USD"): Promise<number> {
  try {
    const res = await fetch(
      `https://api.coinbase.com/v2/prices/${pair}/spot`,
      {
        headers: { "User-Agent": "Yonetim/1.0" },
        next: { revalidate: 120 },
      }
    );
    if (!res.ok) return 0;
    const data = (await res.json()) as { data?: { amount?: string } };
    const val = Number(data.data?.amount ?? 0);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export async function fetchLiveMarkets(): Promise<MarketsBundle> {
  const [usdY, eurY, goldOzY, btcY, fxFallback, kraken] = await Promise.all([
    fetchYahooSymbol("TRY=X"),
    fetchYahooSymbol("EURTRY=X"),
    fetchYahooSymbol("GC=F"),
    fetchYahooSymbol("BTC-USD"),
    fetchFxFallback(),
    fetchKrakenGoldAndBtc(),
  ]);

  const usdTry = usdY?.price || fxFallback?.usdTry || 0;
  const usdChange = usdY?.changePercent ?? 0;

  const eurTry = eurY?.price || fxFallback?.eurTry || 0;
  const eurChange = eurY?.changePercent ?? 0;

  let goldOzUsd = goldOzY?.price || kraken?.goldOzUsd || 0;
  const goldChange = goldOzY?.changePercent ?? kraken?.goldChange ?? 0;

  let btcUsd = btcY?.price || kraken?.btcUsd || 0;
  const btcChange = btcY?.changePercent ?? kraken?.btcChange ?? 0;

  // Son güvence: Coinbase spot
  if (goldOzUsd <= 0 || btcUsd <= 0) {
    const [cbGold, cbBtc] = await Promise.all([
      goldOzUsd <= 0 ? fetchCoinbaseSpot("PAXG-USD") : Promise.resolve(0),
      btcUsd <= 0 ? fetchCoinbaseSpot("BTC-USD") : Promise.resolve(0),
    ]);
    if (goldOzUsd <= 0 && cbGold > 0) goldOzUsd = cbGold;
    if (btcUsd <= 0 && cbBtc > 0) btcUsd = cbBtc;
  }

  const quotes: MarketQuote[] = [];

  if (usdTry > 0) {
    quotes.push({
      id: "usd",
      label: "Dolar (USD)",
      subLabel: "USD / TRY",
      price: Math.round(usdTry * 100) / 100,
      currency: "TRY",
      changePercent: usdChange,
    });
  }

  // Gram Altın = (Ons Altın USD * USD/TRY) / 31.1034768
  if (goldOzUsd > 0 && usdTry > 0) {
    const gramTry = (goldOzUsd * usdTry) / 31.1034768;
    quotes.push({
      id: "gram_gold",
      label: "Gram Altın",
      subLabel: "24 Ayar Spot · TL",
      price: Math.round(gramTry * 100) / 100,
      currency: "TRY",
      changePercent: goldChange,
    });
  }

  if (btcUsd > 0) {
    quotes.push({
      id: "btc",
      label: "Bitcoin (BTC)",
      subLabel: "BTC / USD · TL",
      price: Math.round(btcUsd),
      secondaryPrice: usdTry > 0 ? Math.round(btcUsd * usdTry) : undefined,
      currency: "USD",
      secondaryCurrency: "TRY",
      changePercent: btcChange,
    });
  }

  if (eurTry > 0) {
    quotes.push({
      id: "eur",
      label: "Euro (EUR)",
      subLabel: "EUR / TRY",
      price: Math.round(eurTry * 100) / 100,
      currency: "TRY",
      changePercent: eurChange,
    });
  }

  return {
    fetchedAt: new Date().toISOString(),
    sourceName: "Canlı Piyasa Verisi",
    quotes,
  };
}
