export type AppModuleId =
  | "shifts"
  | "todos"
  | "sports"
  | "pc"
  | "discover"
  | "weather"
  | "finance";

export interface AppModuleMeta {
  id: AppModuleId;
  label: string;
  navLabel: string;
  description: string;
  defaultVisible: boolean;
}

export const APP_MODULES: AppModuleMeta[] = [
  {
    id: "shifts",
    label: "Özel Güvenlik Nöbet & Nöbetçi Şef",
    navLabel: "Nöbet",
    description:
      "Günlük nöbetim, aynı vardiyadaki nöbetçi şef, tam ekran çizelge ve saat hesabı",
    defaultVisible: true,
  },
  {
    id: "todos",
    label: "Yapılacaklar & Market Hatırlatıcısı",
    navLabel: "Yapılacaklar",
    description: "Alışveriş listesi, yapılacaklar ve hatırlatıcı takibi",
    defaultVisible: true,
  },
  {
    id: "sports",
    label: "Maçlar ve Formula 1",
    navLabel: "Maçlar",
    description:
      "Canlı skorlar, önemli maç kanalları, favori takımlar ve F1 takvimi",
    defaultVisible: true,
  },
  {
    id: "pc",
    label: "Bilgisayarım & Sistem Güncellemeleri",
    navLabel: "PC",
    description:
      "Ceylan & Mustafa PC canlı parça değerleri ve otomatik yazılım/sürücü kontrolü",
    defaultVisible: true,
  },
  {
    id: "discover",
    label: "Oyunlar, Film ve Dizi",
    navLabel: "Keşfet",
    description:
      "Ücretsiz Epic oyunları, Steam indirimleri ve yeni çıkan film/diziler",
    defaultVisible: true,
  },
  {
    id: "weather",
    label: "Hava Durumu ve Rüzgâr Takibi",
    navLabel: "Hava",
    description:
      "Anlık hava, detaylı rüzgâr pusulası, 24 saatlik ve 5 günlük tahmin",
    defaultVisible: true,
  },
  {
    id: "finance",
    label: "Finans (Hesaplar, Piyasalar, Döviz/Altın/Fon)",
    navLabel: "Finans",
    description:
      "Canlı piyasalar, hesaplar, döviz/altın/fon portföyü, taksitler ve ekran görüntüsü okuma",
    defaultVisible: false,
  },
];

export const DEFAULT_MODULE_ORDER: AppModuleId[] = APP_MODULES.map((m) => m.id);

export type ModuleVisibilityMap = Record<AppModuleId, boolean>;

export function getDefaultModuleVisibility(
  userEmail?: string | null
): ModuleVisibilityMap {
  const isMustafa = Boolean(userEmail?.toLowerCase().includes("mustafa"));
  return {
    shifts: !isMustafa,
    todos: true,
    sports: true,
    pc: true,
    discover: true,
    weather: true,
    finance: false,
  };
}

export function resolveModuleVisibility(
  dashboardLayout?: {
    cards?: { id: string; visible: boolean; order: number }[];
  } | null,
  userEmail?: string | null
): ModuleVisibilityMap {
  const base = getDefaultModuleVisibility(userEmail);
  const cards = dashboardLayout?.cards;
  if (!Array.isArray(cards) || cards.length === 0) return base;

  const validIds = new Set<string>(APP_MODULES.map((m) => m.id));
  const hasNewSchema = cards.some((c) => validIds.has(c.id));
  if (!hasNewSchema) return base;

  for (const c of cards) {
    if (validIds.has(c.id)) {
      base[c.id as AppModuleId] = Boolean(c.visible);
    }
  }
  return base;
}

export function resolveModuleOrder(
  dashboardLayout?: {
    cards?: { id: string; visible: boolean; order: number }[];
  } | null
): AppModuleId[] {
  const cards = dashboardLayout?.cards;
  if (!Array.isArray(cards) || cards.length === 0) {
    return [...DEFAULT_MODULE_ORDER];
  }

  const validIds = new Set<string>(DEFAULT_MODULE_ORDER);
  const ordered = [...cards]
    .filter((c) => validIds.has(c.id))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((c) => c.id as AppModuleId);

  const unique: AppModuleId[] = [];
  for (const id of ordered) {
    if (!unique.includes(id)) unique.push(id);
  }
  for (const id of DEFAULT_MODULE_ORDER) {
    if (!unique.includes(id)) unique.push(id);
  }
  return unique;
}

export function serializeModuleConfig(
  visibility: ModuleVisibilityMap,
  order: AppModuleId[]
): {
  cards: { id: string; visible: boolean; order: number }[];
} {
  const fullOrder = [...order];
  for (const id of DEFAULT_MODULE_ORDER) {
    if (!fullOrder.includes(id)) fullOrder.push(id);
  }
  return {
    cards: fullOrder.map((id, idx) => ({
      id,
      visible: Boolean(visibility[id]),
      order: idx + 1,
    })),
  };
}
