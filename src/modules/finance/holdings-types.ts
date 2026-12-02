export type HoldingAssetType = "usd" | "eur" | "gold_gram" | "btc" | "fund";

export interface InvestmentHolding {
  id: string;
  assetType: HoldingAssetType;
  /** USD, EUR, XAU, BTC veya TEFAS fon kodu (ör. TTA, ZBJ, AFT) */
  code: string;
  /** Görünen ad (ör. Dolar, Gram Altın, Ziraat Altın Fonu) */
  name: string;
  /** Kurum / Banka (ör. Ziraat Bankası, Enpara, Midas, Kasa) */
  institution: string;
  /** Miktar (ör. 2 dolar, 10 gram altın, 1500 adet fon) */
  quantity: number;
  /** Fonlar için güncel birim fiyat (TL). Döviz/Altın/BTC canlı kurdan otomatik hesaplanır. */
  unitPriceTry?: number;
  /** Opsiyonel toplam alış maliyeti (TL) */
  totalCostTry?: number;
  updatedAt: string;
}

export const HOLDING_ASSET_PRESETS: Record<
  HoldingAssetType,
  {
    label: string;
    shortLabel: string;
    defaultCode: string;
    defaultName: string;
    unitLabel: string;
    livePriced: boolean;
  }
> = {
  usd: {
    label: "Amerikan Doları (USD)",
    shortLabel: "Dolar",
    defaultCode: "USD",
    defaultName: "Amerikan Doları",
    unitLabel: "USD",
    livePriced: true,
  },
  gold_gram: {
    label: "Gram Altın (24 Ayar)",
    shortLabel: "Gram Altın",
    defaultCode: "XAU",
    defaultName: "Gram Altın",
    unitLabel: "gr",
    livePriced: true,
  },
  eur: {
    label: "Euro (EUR)",
    shortLabel: "Euro",
    defaultCode: "EUR",
    defaultName: "Euro",
    unitLabel: "EUR",
    livePriced: true,
  },
  btc: {
    label: "Bitcoin (BTC)",
    shortLabel: "Bitcoin",
    defaultCode: "BTC",
    defaultName: "Bitcoin",
    unitLabel: "BTC",
    livePriced: true,
  },
  fund: {
    label: "Yatırım Fonu (TEFAS)",
    shortLabel: "Fon",
    defaultCode: "TTA",
    defaultName: "Yatırım Fonu",
    unitLabel: "adet",
    livePriced: false,
  },
};
