export type PcSystemKey = "ceylan" | "mustafa";

export interface PcSupportLink {
  id: string;
  title: string;
  subtitle: string;
  category: "BIOS" | "Chipset" | "Firmware" | "Yazılım";
  url: string;
}

export interface PcSystemDefinition {
  key: PcSystemKey;
  ownerName: string;
  ownerEmail: string;
  headline: string;
  builderQuery: string;
  builderPageUrl: string;
  supportLinks: PcSupportLink[];
}

export const PC_SYSTEMS: Record<PcSystemKey, PcSystemDefinition> = {
  ceylan: {
    key: "ceylan",
    ownerName: "Ceylan Gencer",
    ownerEmail: "ceylan.gencer@yasampanelim.app",
    headline: "Ryzen 7 9850X3D · RTX 5080 16GB · MSI X870E EDGE TI",
    builderQuery:
      "c=7861&g=7799&m=8118&r=24455&s=18393&s=18479&p=8393&k=16963&x=22984&n=35612&v=32240&f=32125",
    builderPageUrl:
      "https://www.ucuzacebinde.com/pc-builder?c=7861&g=7799&m=8118&r=24455&s=18393&s=18479&p=8393&k=16963&x=22984&n=35612&v=32240&f=32125",
    supportLinks: [
      {
        id: "msi-x870e-bios",
        title: "MSI MPG X870E EDGE TI WIFI",
        subtitle: "BIOS, LAN, Wi-Fi 7 ve Ses Sürücüleri",
        category: "BIOS",
        url: "https://www.msi.com/Motherboard/MPG-X870E-EDGE-TI-WIFI/support",
      },
      {
        id: "amd-x870e-chipset",
        title: "AMD X870E Chipset & Ryzen 7 9850X3D",
        subtitle: "AM5 X870E Chipset Sürücüsü (3D V-Cache Optimizasyonu)",
        category: "Chipset",
        url: "https://www.amd.com/en/support/downloads/drivers.html/chipsets/am5/x870e.html",
      },
      {
        id: "samsung-magician-ceylan",
        title: "Samsung Magician (9100 PRO & 990 PRO)",
        subtitle: "NVMe SSD Firmware ve Sağlık Kontrolü",
        category: "Firmware",
        url: "https://semiconductor.samsung.com/consumer-storage/support/tools/",
      },
      {
        id: "msi-center-ceylan",
        title: "MSI Center (CORELIQUID P13 360 LCD)",
        subtitle: "Sıvı Soğutma LCD Ekran ve Fan Kontrolü",
        category: "Yazılım",
        url: "https://www.msi.com/Landing/MSI-Center",
      },
      {
        id: "lg-monitor-ceylan",
        title: "LG 27GR83Q-B 240Hz Monitör",
        subtitle: "OnScreen Control ve Monitör Firmware",
        category: "Firmware",
        url: "https://www.lg.com/tr/destek/urun-destegi/cs-27GR83Q-B.APD/",
      },
      {
        id: "steelseries-gg",
        title: "SteelSeries GG (Apex 3 TKL)",
        subtitle: "Klavye Aydınlatma ve Firmware Güncellemesi",
        category: "Yazılım",
        url: "https://steelseries.com/gg",
      },
      {
        id: "razer-synapse-ceylan",
        title: "Razer Synapse (Basilisk V3 Pro)",
        subtitle: "Mouse Firmware, DPI ve Polling Rate Ayarları",
        category: "Yazılım",
        url: "https://www.razer.com/synapse-4",
      },
    ],
  },
  mustafa: {
    key: "mustafa",
    ownerName: "Mustafa Gencer",
    ownerEmail: "mustafa.gencer@yasampanelim.app",
    headline: "Ryzen 7 7800X3D · RTX 5080 16GB · ASUS X870 MAX WIFI7",
    builderQuery:
      "c=7868&g=7799&m=8127&r=15158&s=18479&p=8383&k=30916&x=29049&n=15904&v=33807&f=32545",
    builderPageUrl:
      "https://www.ucuzacebinde.com/pc-builder?c=7868&g=7799&m=8127&r=15158&s=18479&p=8383&k=30916&x=29049&n=15904&v=33807&f=32545",
    supportLinks: [
      {
        id: "asus-x870-bios",
        title: "ASUS X870 MAX GAMING WIFI7",
        subtitle: "BIOS, Wi-Fi 7, LAN ve Ses Sürücüleri",
        category: "BIOS",
        url: "https://www.asus.com/motherboards-components/motherboards/others/x870-max-gaming-wifi7/helpdesk_bios/",
      },
      {
        id: "amd-x870-chipset",
        title: "AMD X870 Chipset & Ryzen 7 7800X3D",
        subtitle: "AM5 X870 Chipset Sürücüsü (3D V-Cache Optimizasyonu)",
        category: "Chipset",
        url: "https://www.amd.com/en/support/downloads/drivers.html/chipsets/am5/x870.html",
      },
      {
        id: "samsung-magician-mustafa",
        title: "Samsung Magician (990 PRO 2TB)",
        subtitle: "NVMe SSD Firmware ve Performans Kontrolü",
        category: "Firmware",
        url: "https://semiconductor.samsung.com/consumer-storage/support/tools/",
      },
      {
        id: "msi-center-mustafa",
        title: "MSI Center (CORELIQUID K360 LCD)",
        subtitle: "Sıvı Soğutma LCD Ekran ve Fan Kontrolü",
        category: "Yazılım",
        url: "https://www.msi.com/Landing/MSI-Center",
      },
      {
        id: "asus-monitor-mustafa",
        title: "ASUS ROG Strix XG27ACS 180Hz",
        subtitle: "DisplayWidget Center ve Monitör Firmware",
        category: "Firmware",
        url: "https://rog.asus.com/monitors/27-to-31-5-inches/rog-strix-xg27acs/helpdesk_download/",
      },
      {
        id: "razer-synapse-mustafa",
        title: "Razer Synapse (Ornata V3 TKL & Cobra Pro)",
        subtitle: "Klavye ve Mouse Firmware & Chroma Kontrolü",
        category: "Yazılım",
        url: "https://www.razer.com/synapse-4",
      },
    ],
  },
};

export const SLOT_LABELS_TR: Record<string, string> = {
  cpu: "İşlemci (CPU)",
  gpu: "Ekran Kartı (GPU)",
  motherboard: "Anakart",
  ram: "RAM Bellek",
  storage: "SSD Depolama",
  psu: "Güç Kaynağı (PSU)",
  case: "Bilgisayar Kasası",
  cooling: "Sıvı Soğutma",
  monitor: "Monitör",
  keyboard: "Klavye",
  mouse: "Mouse",
};

export const SLOT_ORDER = [
  "cpu",
  "gpu",
  "motherboard",
  "ram",
  "storage",
  "psu",
  "case",
  "cooling",
  "monitor",
  "keyboard",
  "mouse",
];

export function defaultPcSystemForEmail(email?: string | null): PcSystemKey {
  if (email?.toLowerCase().includes("mustafa")) return "mustafa";
  return "ceylan";
}
