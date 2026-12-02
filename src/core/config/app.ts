export type ModuleStatus = "ready" | "planned";

export interface PlatformModule {
  id: string;
  name: string;
  description: string;
  route: string;
  phase: string;
  status: ModuleStatus;
}

export const APP_CONFIG = {
  name: "Yönetim",
  shortName: "Yönetim",
  tagline: "Kişisel Yaşam ve Takip Merkezi",
  description:
    "Nöbet takibi, canlı piyasalar, bilgisayar sistemi, hava durumu, spor, oyun-film ve finansı tek bir modern merkezde toplayan kişisel platform.",
  version: "1.0.0",
  creator: "Ceylan GENCER",
  defaultLocale: "tr-TR",
  defaultCurrency: "TRY" as const,
  supportedCurrencies: [
    { code: "TRY", symbol: "₺", label: "Türk Lirası (TRY)" },
    { code: "USD", symbol: "$", label: "ABD Doları (USD)" },
    { code: "EUR", symbol: "€", label: "Euro (EUR)" },
    { code: "GBP", symbol: "£", label: "İngiliz Sterlini (GBP)" },
  ] as const,
} as const;
