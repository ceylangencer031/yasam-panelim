import {
  PC_SYSTEMS,
  SLOT_LABELS_TR,
  SLOT_ORDER,
  type PcSupportLink,
  type PcSystemKey,
} from "./systems";

export interface PcLivePart {
  id: string;
  slotKey: string;
  slotLabel: string;
  name: string;
  priceTry: number;
  priceFormatted: string;
  storeName: string;
  storeCount: number;
  productUrl: string;
  imageUrl: string | null;
}

export interface PcLiveUpdateItem {
  id: string;
  component: string;
  title: string;
  version: string;
  releaseDate: string;
  fileSize: string | null;
  downloadUrl: string;
  isLiveTracked: true;
}

export interface PcSupportLinkWithVersion extends PcSupportLink {
  latestVersion: string | null;
  versionSource: string | null;
}

export interface PcSystemBundle {
  systemKey: PcSystemKey;
  ownerName: string;
  headline: string;
  builderPageUrl: string;
  fetchedAt: string;
  totalValueTry: number;
  parts: PcLivePart[];
  liveUpdates: PcLiveUpdateItem[];
  supportLinks: PcSupportLinkWithVersion[];
  priceFeedOk: boolean;
}

interface HydratePartRaw {
  id?: number;
  slot_id?: string;
  name?: string;
  price?: string;
  price_float?: number;
  store_count?: number;
  source?: string;
  brand?: string;
  url?: string;
  img_url?: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function formatTry(val: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

async function fetchLiveParts(
  builderQuery: string
): Promise<{ ok: boolean; parts: PcLivePart[] }> {
  try {
    const res = await fetch(
      `https://www.ucuzacebinde.com/api/pc-builder/hydrate?${builderQuery}`,
      {
        headers: { "User-Agent": "Yonetim/1.0 (personal-pc-tracker)" },
        next: { revalidate: 1800 },
      }
    );
    if (!res.ok) return { ok: false, parts: [] };
    const data = (await res.json()) as {
      build?: Record<string, HydratePartRaw | HydratePartRaw[] | null>;
    };
    const build = data.build ?? {};
    const parts: PcLivePart[] = [];

    for (const slotKey of SLOT_ORDER) {
      const raw = build[slotKey];
      if (!raw) continue;
      const list = Array.isArray(raw) ? raw : [raw];
      for (const item of list) {
        if (!item?.name) continue;
        const priceNum = Number(item.price_float ?? 0);
        const relUrl = item.url ?? "";
        const productUrl = relUrl.startsWith("http")
          ? relUrl
          : relUrl
            ? `https://www.ucuzacebinde.com${relUrl}`
            : "https://www.ucuzacebinde.com/pc-builder";

        parts.push({
          id: `${slotKey}_${item.id ?? item.name}`,
          slotKey,
          slotLabel: SLOT_LABELS_TR[slotKey] ?? slotKey.toUpperCase(),
          name: item.name,
          priceTry: Number.isFinite(priceNum) ? priceNum : 0,
          priceFormatted: formatTry(priceNum),
          storeName: item.source ?? item.brand ?? "",
          storeCount: Number(item.store_count ?? 1),
          productUrl,
          imageUrl:
            item.img_url && item.img_url.startsWith("https://")
              ? item.img_url
              : null,
        });
      }
    }

    return { ok: parts.length > 0, parts };
  } catch {
    return { ok: false, parts: [] };
  }
}

interface NvidiaDriverResponse {
  Success?: string;
  IDS?: {
    downloadInfo?: {
      Name?: string;
      Version?: string;
      ReleaseDateTime?: string;
      DownloadURL?: string;
      DownloadURLFileSize?: string;
    };
  }[];
}

async function fetchNvidiaRtx5080Driver(): Promise<PcLiveUpdateItem | null> {
  try {
    const url =
      "https://gfwsl.geforce.com/services_toolkit/services/com/nvidia/services/AjaxDriverService.php?func=DriverManualLookup&psid=131&pfid=1066&osID=135&languageCode=1055&beta=null&isWHQL=1&dltype=-1&dch=1&upCRD=0&qnf=0&sort1=0&numberOfResults=1";
    const res = await fetch(url, {
      headers: { "User-Agent": "Yonetim/1.0" },
      next: { revalidate: 1800 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NvidiaDriverResponse;
    const info = data.IDS?.[0]?.downloadInfo;
    if (!info?.Version) return null;

    let decodedName = "GeForce Game Ready Sürücüsü";
    try {
      if (info.Name) decodedName = decodeURIComponent(info.Name);
    } catch {
      // keep default
    }

    return {
      id: "nvidia-rtx5080-grd",
      component: "Ekran Kartı · RTX 5080",
      title: decodedName,
      version: info.Version,
      releaseDate: info.ReleaseDateTime ?? "",
      fileSize: info.DownloadURLFileSize ?? null,
      downloadUrl:
        info.DownloadURL ?? "https://www.nvidia.com/tr-tr/drivers/",
      isLiveTracked: true,
    };
  } catch {
    return null;
  }
}

async function fetchWindows11LatestBuild(): Promise<PcLiveUpdateItem | null> {
  try {
    const res = await fetch(
      "https://learn.microsoft.com/en-us/windows/release-health/windows11-release-information",
      {
        headers: { "User-Agent": "Yonetim/1.0" },
        next: { revalidate: 3600 },
      }
    );
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(
      /<td>(2[4-9]H[12])<\/td>[\s\S]*?<td>(\d{4}-\d{2}-\d{2})<\/td>[\s\S]*?<td>(2\d{4}\.\d+)<\/td>/
    );
    if (!match) return null;

    const [, featureVer, relDate, osBuild] = match;
    return {
      id: "windows-11-build",
      component: "İşletim Sistemi · Windows 11",
      title: `Windows 11 ${featureVer} Güncellemesi`,
      version: `${featureVer} (Yapı ${osBuild})`,
      releaseDate: relDate,
      fileSize: null,
      downloadUrl:
        "https://learn.microsoft.com/en-us/windows/release-health/windows11-release-information",
      isLiveTracked: true,
    };
  } catch {
    return null;
  }
}

async function fetchTitleVersion(
  url: string,
  regex: RegExp
): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1] ?? "";
    const m = title.match(regex) ?? html.slice(0, 6000).match(regex);
    return m?.[1]?.trim() || null;
  } catch {
    return null;
  }
}

async function fetchSteelSeriesGGVersion(): Promise<string | null> {
  try {
    const res = await fetch(
      "https://steelseries.com/gg/downloads/gg/latest/windows",
      {
        redirect: "manual",
        headers: { "User-Agent": BROWSER_UA },
        next: { revalidate: 3600 },
      }
    );
    const loc = res.headers.get("location") ?? "";
    const m = loc.match(/SteelSeriesGG([0-9]+\.[0-9]+(?:\.[0-9]+)*)/i);
    return m?.[1] ?? null;
  } catch {
    return null;
  }
}

interface HardwareLatestVersions {
  amdChipset: string | null;
  samsungMagician: string | null;
  msiCenter: string | null;
  lgOnScreen: string | null;
  asusDisplayWidget: string | null;
  steelseriesGG: string | null;
}

async function fetchLiveHardwareSoftwareVersions(): Promise<HardwareLatestVersions> {
  const [
    amdTpu,
    amdMg,
    samsungTpu,
    msiCenter,
    lgOnScreen,
    asusDisplayWidget,
    steelseriesGG,
  ] = await Promise.all([
    fetchTitleVersion(
      "https://www.techpowerup.com/download/amd-ryzen-chipset-drivers/",
      /Chipset Drivers\s+([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/i
    ),
    fetchTitleVersion(
      "https://www.majorgeeks.com/files/details/amd_chipset_drivers.html",
      /AMD Chipset Drivers\s+([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/i
    ),
    fetchTitleVersion(
      "https://www.techpowerup.com/download/samsung-magician-ssd-management-utility/",
      /Samsung Magician[^0-9]*([0-9]+\.[0-9]+(?:\.[0-9]+)*)/i
    ),
    fetchTitleVersion(
      "https://www.majorgeeks.com/files/details/msi_center.html",
      /MSI Center\s+([0-9]+\.[0-9]+(?:\.[0-9]+)*)/i
    ),
    fetchTitleVersion(
      "https://www.majorgeeks.com/files/details/lg_onscreen_control.html",
      /LG OnScreen Control\s+([0-9]+\.[0-9]+(?:\.[0-9]+)*)/i
    ),
    fetchTitleVersion(
      "https://www.majorgeeks.com/files/details/asus_displaywidget_center.html",
      /DisplayWidget Center\s+([0-9]+\.[0-9]+(?:\.[0-9]+)*)/i
    ),
    fetchSteelSeriesGGVersion(),
  ]);

  return {
    amdChipset: amdTpu ?? amdMg,
    samsungMagician: samsungTpu,
    msiCenter,
    lgOnScreen,
    asusDisplayWidget,
    steelseriesGG,
  };
}

function attachLatestVersion(
  link: PcSupportLink,
  hw: HardwareLatestVersions
): PcSupportLinkWithVersion {
  if (link.id.includes("chipset")) {
    return {
      ...link,
      latestVersion: hw.amdChipset,
      versionSource: hw.amdChipset ? "Canlı (AMD / TechPowerUp)" : null,
    };
  }
  if (link.id.includes("samsung-magician")) {
    return {
      ...link,
      latestVersion: hw.samsungMagician,
      versionSource: hw.samsungMagician ? "Canlı (Samsung / TechPowerUp)" : null,
    };
  }
  if (link.id.includes("msi-center")) {
    return {
      ...link,
      latestVersion: hw.msiCenter,
      versionSource: hw.msiCenter ? "Canlı (MSI / MajorGeeks)" : null,
    };
  }
  if (link.id.includes("lg-monitor")) {
    return {
      ...link,
      latestVersion: hw.lgOnScreen,
      versionSource: hw.lgOnScreen ? "Canlı (LG / MajorGeeks)" : null,
    };
  }
  if (link.id.includes("asus-monitor")) {
    return {
      ...link,
      latestVersion: hw.asusDisplayWidget,
      versionSource: hw.asusDisplayWidget ? "Canlı (ASUS / MajorGeeks)" : null,
    };
  }
  if (link.id === "steelseries-gg") {
    return {
      ...link,
      latestVersion: hw.steelseriesGG,
      versionSource: hw.steelseriesGG ? "Canlı (Resmi SteelSeries CDN)" : null,
    };
  }
  return {
    ...link,
    latestVersion: null,
    versionSource: null,
  };
}

export async function fetchPcSystemBundle(
  systemKey: PcSystemKey
): Promise<PcSystemBundle> {
  const def = PC_SYSTEMS[systemKey];

  const [priceRes, nvidiaDriver, win11Build, hwVersions] = await Promise.all([
    fetchLiveParts(def.builderQuery),
    fetchNvidiaRtx5080Driver(),
    fetchWindows11LatestBuild(),
    fetchLiveHardwareSoftwareVersions(),
  ]);

  const totalValueTry =
    Math.round(priceRes.parts.reduce((s, p) => s + p.priceTry, 0) * 100) / 100;

  const liveUpdates = [nvidiaDriver, win11Build].filter(
    (u): u is PcLiveUpdateItem => u !== null
  );

  const supportLinks = def.supportLinks.map((link) =>
    attachLatestVersion(link, hwVersions)
  );

  return {
    systemKey: def.key,
    ownerName: def.ownerName,
    headline: def.headline,
    builderPageUrl: def.builderPageUrl,
    fetchedAt: new Date().toISOString(),
    totalValueTry,
    parts: priceRes.parts,
    liveUpdates,
    supportLinks,
    priceFeedOk: priceRes.ok,
  };
}
