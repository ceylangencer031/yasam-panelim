"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Cpu,
  RefreshCw,
  ExternalLink,
  Download,
  CheckCircle2,
  BellRing,
  TrendingUp,
  TrendingDown,
  Wrench,
  Store,
  Terminal,
  Copy,
  Check,
  Sparkles,
  ClipboardPaste,
  AlertTriangle,
  PackageCheck,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  defaultPcSystemForEmail,
  type PcSystemKey,
} from "@/modules/pc/systems";
import type { PcSystemBundle } from "@/modules/pc/service";
import {
  buildPowerShellScanOneLiner,
  buildWindowsBatContent,
  compareVersions,
  parseScanInput,
  type PcScanReport,
} from "@/modules/pc/scanner";

function formatTry(val: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(val) ? val : 0);
}

interface InstalledVersionsMap {
  [updateId: string]: string;
}

interface PriceSnapshotMap {
  total: number;
  parts: Record<string, number>;
  savedAt: string;
}

function readInstalledMap(sysKey: PcSystemKey): InstalledVersionsMap {
  try {
    const raw = localStorage.getItem(`yp_pc_installed_${sysKey}`);
    return raw ? (JSON.parse(raw) as InstalledVersionsMap) : {};
  } catch {
    return {};
  }
}

function writeInstalledMap(sysKey: PcSystemKey, map: InstalledVersionsMap) {
  try {
    localStorage.setItem(`yp_pc_installed_${sysKey}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function readScanReport(sysKey: PcSystemKey): PcScanReport | null {
  try {
    const raw = localStorage.getItem(`yp_pc_scan_report_v1_${sysKey}`);
    return raw ? (JSON.parse(raw) as PcScanReport) : null;
  } catch {
    return null;
  }
}

function writeScanReport(sysKey: PcSystemKey, report: PcScanReport) {
  try {
    localStorage.setItem(
      `yp_pc_scan_report_v1_${sysKey}`,
      JSON.stringify(report)
    );
  } catch {
    // ignore
  }
}

function readBaselineSnapshot(sysKey: PcSystemKey): PriceSnapshotMap | null {
  try {
    const raw = localStorage.getItem(`yp_pc_price_base_${sysKey}`);
    return raw ? (JSON.parse(raw) as PriceSnapshotMap) : null;
  } catch {
    return null;
  }
}

function saveBaselineSnapshot(sysKey: PcSystemKey, bundle: PcSystemBundle) {
  try {
    const partsMap: Record<string, number> = {};
    for (const p of bundle.parts) {
      partsMap[p.id] = p.priceTry;
    }
    const snap: PriceSnapshotMap = {
      total: bundle.totalValueTry,
      parts: partsMap,
      savedAt: bundle.fetchedAt,
    };
    localStorage.setItem(`yp_pc_price_base_${sysKey}`, JSON.stringify(snap));
    return snap;
  } catch {
    return null;
  }
}

export function PcHub() {
  const { user } = useAppData();
  const initialSys = useMemo(
    () => defaultPcSystemForEmail(user?.email),
    [user?.email]
  );

  const [selectedSys, setSelectedSys] = useState<PcSystemKey>(initialSys);
  const [userPickedSys, setUserPickedSys] = useState(false);

  const activeSys: PcSystemKey = userPickedSys ? selectedSys : initialSys;

  const [bundle, setBundle] = useState<PcSystemBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [installedMap, setInstalledMap] = useState<InstalledVersionsMap>({});
  const [baseline, setBaseline] = useState<PriceSnapshotMap | null>(null);
  const [scanReport, setScanReport] = useState<PcScanReport | null>(null);

  // Otomatik PC Kurulu Yazılım & Sürücü Kontrolü
  const [scannerOpen, setScannerOpen] = useState(false);
  const [showManualPs, setShowManualPs] = useState(false);
  const [showAllUpToDateApps, setShowAllUpToDateApps] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [scanPaste, setScanPaste] = useState("");
  const [scanResultMsg, setScanResultMsg] = useState<{
    ok: boolean;
    lines: string[];
  } | null>(null);

  const pcCheckPowerShellCmd = useMemo(() => buildPowerShellScanOneLiner(), []);

  const fetchSystem = useCallback(
    async (sys: PcSystemKey, bypassCache = false) => {
      await Promise.resolve();
      setInstalledMap(readInstalledMap(sys));
      setScanReport(readScanReport(sys));
      const existingBase = readBaselineSnapshot(sys);
      setBaseline(existingBase);

      const cacheKey = `yp_pc_bundle_v2_${sys}`;
      if (!bypassCache) {
        try {
          const raw = sessionStorage.getItem(cacheKey);
          if (raw) {
            const parsed = JSON.parse(raw) as {
              savedAt: number;
              data: PcSystemBundle;
            };
            if (Date.now() - parsed.savedAt < 15 * 60 * 1000) {
              setBundle(parsed.data);
              if (!existingBase && parsed.data.parts.length > 0) {
                const created = saveBaselineSnapshot(sys, parsed.data);
                setBaseline(created);
              }
              return;
            }
          }
        } catch {
          // ignore
        }
      }

      setLoading(true);
      try {
        const res = await fetch(`/api/pc?system=${sys}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as PcSystemBundle;
          setBundle(data);
          try {
            sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ savedAt: Date.now(), data })
            );
          } catch {
            // ignore
          }
          if (!existingBase && data.parts.length > 0) {
            const created = saveBaselineSnapshot(sys, data);
            setBaseline(created);
          }
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const kick = setTimeout(() => {
      void fetchSystem(activeSys, false);
    }, 0);
    return () => clearTimeout(kick);
  }, [activeSys, fetchSystem]);

  function handleMarkInstalled(updateId: string, version: string) {
    const next = { ...installedMap, [updateId]: version };
    setInstalledMap(next);
    writeInstalledMap(activeSys, next);
  }

  function handleSaveManualNote(supportId: string, note: string) {
    const next = { ...installedMap, [supportId]: note };
    setInstalledMap(next);
    writeInstalledMap(activeSys, next);
  }

  function handleResetPriceBaseline() {
    if (!bundle) return;
    const snap = saveBaselineSnapshot(activeSys, bundle);
    setBaseline(snap);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setCopiedKey(null);
    }
  }

  function handleDownloadBat() {
    const content = buildWindowsBatContent();
    const blob = new Blob([content], { type: "application/bat;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Yonetim_PC_Kontrol.bat";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function applyScanPayload(rawText: string) {
    if (!bundle) return;
    const report = parseScanInput(rawText);
    if (!report) {
      setScanResultMsg({
        ok: false,
        lines: [
          "Tarama çıktısı algılanamadı. Yonetim_PC_Kontrol.bat dosyasını çalıştırdıktan sonra 'Panodan Otomatik Al' butonuna tıklayın veya çıktıyı yapıştırın.",
        ],
      });
      return;
    }

    const next = { ...installedMap };
    const lines: string[] = [];

    const liveNvidia = bundle.liveUpdates.find(
      (u) => u.id === "nvidia-rtx5080-grd"
    );
    if (report.nvidiaVersion) {
      next["nvidia-rtx5080-grd"] = report.nvidiaVersion;
      if (liveNvidia) {
        if (report.nvidiaVersion === liveNvidia.version) {
          lines.push(`NVIDIA Sürücü (${report.nvidiaVersion}): Güncel ✓`);
        } else {
          lines.push(
            `NVIDIA Sürücü: Güncelleme Gerekli (Sizde ${report.nvidiaVersion} → Yeni sürüm ${liveNvidia.version})`
          );
        }
      }
    }

    const liveWin = bundle.liveUpdates.find((u) => u.id === "windows-11-build");
    if (report.windowsVersion) {
      next["windows-11-build"] = report.windowsVersion;
      if (liveWin) {
        const liveBuild = liveWin.version.match(/(\d{5}\.\d+)/)?.[1];
        const localBuild = report.windowsVersion.match(/(\d{5}\.\d+)/)?.[1];
        const isSame =
          report.windowsVersion === liveWin.version ||
          (liveBuild && localBuild && liveBuild === localBuild);
        if (isSame) {
          next["windows-11-build"] = liveWin.version;
          lines.push(`Windows 11 (${report.windowsVersion}): Güncel ✓`);
        } else {
          lines.push(
            `Windows 11: Güncelleme Gerekli (Sizde ${report.windowsVersion} → Yeni ${liveWin.version})`
          );
        }
      }
    }

    const hw = report.hardware ?? {};
    const hwChecks: {
      matchId: (id: string) => boolean;
      installed?: string;
      label: string;
    }[] = [
      {
        matchId: (id) => id.includes("bios"),
        installed: hw.bios
          ? hw.biosDate
            ? `${hw.bios} (${hw.biosDate})`
            : hw.bios
          : report.biosVersion || undefined,
        label: "Anakart BIOS",
      },
      {
        matchId: (id) => id.includes("chipset"),
        installed: hw.amdChipset,
        label: "AMD Chipset",
      },
      {
        matchId: (id) => id.includes("samsung-magician"),
        installed: hw.samsungMagician,
        label: "Samsung Magician",
      },
      {
        matchId: (id) => id.includes("msi-center"),
        installed: hw.msiCenter,
        label: "MSI Center",
      },
      {
        matchId: (id) => id.includes("lg-monitor"),
        installed: hw.lgOnScreen,
        label: "LG OnScreen Control",
      },
      {
        matchId: (id) => id.includes("asus-monitor"),
        installed: hw.asusDisplayWidget,
        label: "ASUS DisplayWidget",
      },
      {
        matchId: (id) => id === "steelseries-gg",
        installed: hw.steelseriesGG,
        label: "SteelSeries GG",
      },
      {
        matchId: (id) => id.includes("razer-synapse"),
        installed: hw.razerSynapse,
        label: "Razer Synapse",
      },
    ];

    for (const chk of hwChecks) {
      if (!chk.installed) continue;
      const sup = bundle.supportLinks.find((s) => chk.matchId(s.id));
      if (!sup) continue;
      next[sup.id] = chk.installed;
      if (sup.latestVersion) {
        const cmp = compareVersions(chk.installed, sup.latestVersion);
        if (cmp >= 0) {
          lines.push(`${chk.label} (${chk.installed}): Güncel ✓`);
        } else {
          lines.push(
            `${chk.label}: Güncelleme Gerekli (Sizde ${chk.installed} → Yeni ${sup.latestVersion})`
          );
        }
      } else {
        lines.push(`${chk.label} (${chk.installed}) kaydedildi.`);
      }
    }

    const needUpdateApps = report.apps.filter(
      (a) => a.status === "update_available"
    );
    const okApps = report.apps.filter((a) => a.status === "up_to_date");
    if (report.apps.length > 0) {
      lines.push(
        needUpdateApps.length > 0
          ? `Yüklü Yazılımlar: ${needUpdateApps.length} yazılım için güncelleme gerekli, ${okApps.length} yazılım güncel.`
          : `Yüklü Yazılımlar: Kontrol edilen ${okApps.length} yazılımın tamamı güncel ✓`
      );
    }

    setInstalledMap(next);
    writeInstalledMap(activeSys, next);
    setScanReport(report);
    writeScanReport(activeSys, report);
    setScanResultMsg({ ok: true, lines });
    setScanPaste("");
  }

  async function handleReadClipboardAndScan() {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        setScanResultMsg({
          ok: false,
          lines: [
            "Panoda metin bulunamadı. Önce Yonetim_PC_Kontrol.bat dosyasını çalıştırın.",
          ],
        });
        return;
      }
      applyScanPayload(clip);
    } catch {
      setShowManualPs(true);
      setScanResultMsg({
        ok: false,
        lines: [
          "Tarayıcı pano okuma izni vermedi. Aşağıdaki kutuya Ctrl+V ile yapıştırıp 'Kontrol Et' butonuna tıklayabilirsiniz.",
        ],
      });
    }
  }

  const pendingUpdateCount = useMemo(() => {
    if (!bundle) return 0;
    const liveCount = bundle.liveUpdates.filter(
      (u) => installedMap[u.id] !== u.version
    ).length;
    const hwCount = bundle.supportLinks.filter((s) => {
      if (!s.latestVersion) return false;
      const inst = installedMap[s.id];
      if (!inst) return true;
      return compareVersions(inst, s.latestVersion) < 0;
    }).length;
    const appCount =
      scanReport?.apps.filter((a) => a.status === "update_available").length ??
      0;
    return liveCount + hwCount + appCount;
  }, [bundle, installedMap, scanReport]);

  const scannedUpdateApps = useMemo(
    () =>
      scanReport?.apps.filter((a) => a.status === "update_available") ?? [],
    [scanReport]
  );

  const scannedUpToDateApps = useMemo(
    () => scanReport?.apps.filter((a) => a.status === "up_to_date") ?? [],
    [scanReport]
  );

  const totalDiff =
    bundle && baseline
      ? Math.round(bundle.totalValueTry - baseline.total)
      : 0;

  return (
    <div className="space-y-5">
      {/* Üst Başlık ve Sistem Seçici (Ceylan / Mustafa) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Bilgisayarım
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Parçaların canlı Türkiye piyasa değerleri ve sistem sürücü / BIOS
            güncellemeleri
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => {
                setUserPickedSys(true);
                setSelectedSys("ceylan");
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeSys === "ceylan"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Ceylan PC
            </button>
            <button
              type="button"
              onClick={() => {
                setUserPickedSys(true);
                setSelectedSys("mustafa");
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeSys === "mustafa"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Mustafa PC
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchSystem(activeSys, true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Fiyat &amp; Güncelleme Yenile
          </button>
        </div>
      </div>

      {loading && !bundle ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="h-44 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
          <div className="h-64 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]" />
        </div>
      ) : bundle ? (
        <>
          {/* 1. Toplam Güncel Sistem Değeri Kartı */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  {bundle.ownerName} · Güncel Piyasa Toplamı
                </p>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                  <span className="font-mono text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                    {formatTry(bundle.totalValueTry)}
                  </span>
                  {totalDiff !== 0 && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        totalDiff > 0
                          ? "bg-emerald-500/15 text-[var(--success)]"
                          : "bg-red-500/15 text-[var(--danger)]"
                      }`}
                    >
                      {totalDiff > 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      {totalDiff > 0 ? "+" : ""}
                      {formatTry(totalDiff)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {bundle.headline}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {totalDiff !== 0 && (
                  <button
                    type="button"
                    onClick={handleResetPriceBaseline}
                    className="rounded-xl border border-[var(--border-default)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    Yeni Baz Fiyat Yap
                  </button>
                )}
                <a
                  href={bundle.builderPageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  UcuzaCebinde&apos;de Aç
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--border-default)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span>{bundle.parts.length} parça canlı izleniyor</span>
              <span>·</span>
              <span>
                Son kontrol:{" "}
                {new Date(bundle.fetchedAt).toLocaleTimeString("tr-TR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              {pendingUpdateCount > 0 && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {pendingUpdateCount} yeni güncelleme bildirimi
                  </span>
                </>
              )}
            </div>
          </section>

          {/* 2. Canlı Sistem Güncellemeleri (Otomatik Sürüm Kontrolü) */}
          <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Canlı Sistem, Sürücü &amp; Yüklü Yazılım Kontrolü
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScannerOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-xs hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  {scannerOpen
                    ? "Tarayıcıyı Gizle"
                    : "PC Yazılımlarını Otomatik Tara"}
                </button>
                {pendingUpdateCount === 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--success)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Tümü Güncel
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {pendingUpdateCount} Güncelleme Gerekli
                  </span>
                )}
              </div>
            </div>

            {scannerOpen && (
              <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--bg-page)] p-4 space-y-3.5">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Bilgisayarımdaki Tüm Yazılımları &amp; Sürücüleri Otomatik Kontrol Et
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    NVIDIA sürücüsü, Windows 11, Anakart BIOS ve Windows&apos;ta
                    yüklü tüm yazılımların (MSI Center, Samsung Magician, Razer
                    Synapse, Steam, Discord, tarayıcılar vb.) sürümlerini
                    otomatik tarayıp hangilerinin <strong>Güncel</strong>,
                    hangilerinin <strong>Güncelleme Gerekli</strong> olduğunu
                    listeler.
                  </p>
                </div>

                {/* En Kolay 2 Adım: .bat İndir + Panodan Otomatik Al */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleDownloadBat}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                    1. Tarayıcıyı İndir (Yonetim_PC_Kontrol.bat)
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReadClipboardAndScan()}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
                  >
                    <ClipboardPaste className="h-4 w-4" />
                    2. Panodan Otomatik Al ve Kontrol Et
                  </button>
                </div>

                <p className="text-[11px] text-[var(--text-muted)]">
                  İndirdiğiniz <code>Yonetim_PC_Kontrol.bat</code> dosyasına çift
                  tıklayın (sadece okuma yapar, hiçbir değişiklik yapmaz).
                  Tamamlandığında sonuç panoya otomatik kopyalanır; sonra{" "}
                  <strong>&ldquo;2. Panodan Otomatik Al&rdquo;</strong> butonuna
                  tıklamanız yeterlidir.
                </p>

                <div className="border-t border-[var(--border-default)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => setShowManualPs((v) => !v)}
                    className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {showManualPs
                      ? "Manuel PowerShell / Yapıştırma Kutusunu Gizle"
                      : "Alternatif: PowerShell Komutu Kopyala veya Elle Yapıştır →"}
                  </button>

                  {showManualPs && (
                    <div className="mt-2.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                          PowerShell Tek Satır Komut
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyText("ps", pcCheckPowerShellCmd)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] cursor-pointer"
                        >
                          {copiedKey === "ps" ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Kopyalandı
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Komutu Kopyala
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="max-h-24 overflow-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 font-mono text-[10px] text-[var(--text-secondary)] select-all">
                        {pcCheckPowerShellCmd}
                      </pre>
                      <textarea
                        id="pc-scan-paste"
                        rows={3}
                        value={scanPaste}
                        onChange={(e) => setScanPaste(e.target.value)}
                        placeholder="Tarama çıktısını (JSON veya NVIDIA=...) buraya yapıştırın"
                        className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!scanPaste.trim()}
                        onClick={() => applyScanPayload(scanPaste)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Çıktıyı Kontrol Et ve Kaydet
                      </button>
                    </div>
                  )}
                </div>

                {scanResultMsg && (
                  <div
                    className={`rounded-lg border p-3 text-xs space-y-1 ${
                      scanResultMsg.ok
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                        : "border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300"
                    }`}
                  >
                    {scanResultMsg.lines.map((line, i) => (
                      <p key={i} className="font-medium">
                        {line}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 2a. Canlı Takip Edilen Sistem & Sürücü Kartları (NVIDIA & Windows 11) */}
            <div className="grid gap-3 md:grid-cols-2">
              {bundle.liveUpdates.map((upd) => {
                const installedVer = installedMap[upd.id];
                const isUpToDate = installedVer === upd.version;
                return (
                  <div
                    key={upd.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isUpToDate
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-amber-500/45 bg-amber-500/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[var(--text-muted)]">
                          {upd.component}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                          {upd.title}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          isUpToDate
                            ? "bg-emerald-500/15 text-[var(--success)]"
                            : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {isUpToDate ? "Güncel ✓" : "Güncelleme Gerekli"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span>
                        Son Sürüm:{" "}
                        <strong className="font-mono text-[var(--text-primary)]">
                          {upd.version}
                        </strong>
                      </span>
                      {upd.releaseDate && <span>· {upd.releaseDate}</span>}
                      {upd.fileSize && <span>· {upd.fileSize}</span>}
                    </div>

                    {installedVer && !isUpToDate && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Sizdeki kayıtlı sürüm: <code>{installedVer}</code>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={upd.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        İndir / İncele
                      </a>
                      {!isUpToDate && (
                        <button
                          type="button"
                          onClick={() =>
                            handleMarkInstalled(upd.id, upd.version)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                          Kuruldu İşaretle
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2b. Bilgisayarda Yüklü Tüm Yazılımların Güncel / Güncelleme Gerekli Raporu */}
            {scanReport && scanReport.apps.length > 0 && (
              <div className="border-t border-[var(--border-default)] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 text-[var(--accent)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      Bilgisayarda Yüklü Yazılımlar ({scanReport.apps.length})
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      · Son tarama:{" "}
                      {new Date(scanReport.scannedAt).toLocaleString("tr-TR", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  {scannedUpdateApps.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          "winget-all",
                          "winget upgrade --all --accept-source-agreements --accept-package-agreements"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 cursor-pointer"
                    >
                      {copiedKey === "winget-all" ? (
                        <>
                          <Check className="h-3 w-3" />
                          Toplu Güncelleme Komutu Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Tümünü Güncelle Komutunu Kopyala
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                      <CheckCircle2 className="h-3 w-3" />
                      Tüm Yüklü Yazılımlar Güncel ✓
                    </span>
                  )}
                </div>

                {/* Güncelleme Gereken Yazılımlar */}
                {scannedUpdateApps.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      Güncelleme Yapmanız Gereken Yazılımlar ({scannedUpdateApps.length})
                    </p>
                    <div className="divide-y divide-amber-500/20 rounded-xl border border-amber-500/40 bg-amber-500/5">
                      {scannedUpdateApps.map((app, i) => (
                        <div
                          key={`${app.id || app.name}_${i}`}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {app.name}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                              Sizdeki: {app.installedVersion} →{" "}
                              <strong className="text-amber-700 dark:text-amber-300">
                                Yeni: {app.availableVersion}
                              </strong>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                              Güncelleme Gerekli
                            </span>
                            {app.id && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copyText(
                                    `up_${app.id}`,
                                    `winget upgrade --id "${app.id}" -e`
                                  )
                                }
                                className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] cursor-pointer"
                              >
                                {copiedKey === `up_${app.id}`
                                  ? "Kopyalandı ✓"
                                  : "Komut Kopyala"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Güncel Yazılımlar */}
                {scannedUpToDateApps.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-[var(--success)]">
                        Güncel Yazılımlar ({scannedUpToDateApps.length})
                      </p>
                      {scannedUpToDateApps.length > 10 && (
                        <button
                          type="button"
                          onClick={() => setShowAllUpToDateApps((v) => !v)}
                          className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          {showAllUpToDateApps
                            ? "Daha az göster"
                            : `Tümünü gör (${scannedUpToDateApps.length})`}
                        </button>
                      )}
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {(showAllUpToDateApps
                        ? scannedUpToDateApps
                        : scannedUpToDateApps.slice(0, 10)
                      ).map((app, i) => (
                        <div
                          key={`${app.name}_${i}`}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--text-primary)]">
                              {app.name}
                            </p>
                            <p className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                              v{app.installedVersion}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[var(--success)]">
                            Güncel ✓
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BIOS, Chipset, SSD Firmware & Çevre Birimi Otomatik Sürüm Kontrol Kartları */}
            <div className="border-t border-[var(--border-default)] pt-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <Wrench className="h-3.5 w-3.5 text-[var(--accent)]" />
                  BIOS, Chipset ve Donanım Yazılımları ({bundle.ownerName})
                </div>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Canlı sürüm takibi + PC tarayıcı ile otomatik karşılaştırma
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {bundle.supportLinks.map((sup) => {
                  const installedVal = (installedMap[sup.id] ?? "").trim();
                  const hasLive = Boolean(sup.latestVersion);
                  const isUpToDate =
                    hasLive &&
                    Boolean(installedVal) &&
                    compareVersions(installedVal, sup.latestVersion!) >= 0;
                  const needsUpdate = hasLive && !isUpToDate;

                  return (
                    <div
                      key={sup.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 ${
                        isUpToDate
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : needsUpdate
                            ? "border-amber-500/40 bg-amber-500/5"
                            : "border-[var(--border-default)] bg-[var(--bg-page)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              {sup.category}
                            </span>
                            {hasLive ? (
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  isUpToDate
                                    ? "bg-emerald-500/15 text-[var(--success)]"
                                    : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                                }`}
                              >
                                {isUpToDate ? "Güncel ✓" : "Güncelleme Gerekli"}
                              </span>
                            ) : installedVal ? (
                              <span className="inline-block rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)]">
                                PC&apos;den Okundu
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-[var(--text-primary)]">
                            {sup.title}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {sup.subtitle}
                          </p>
                        </div>
                        <a
                          href={sup.url}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--bg-subtle)]"
                        >
                          {needsUpdate ? "İndir" : "Kontrol Et"}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      {sup.latestVersion && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-surface)]/80 px-2.5 py-1.5 text-[11px]">
                          <span className="text-[var(--text-secondary)]">
                            Son Sürüm:{" "}
                            <strong className="font-mono text-[var(--text-primary)]">
                              v{sup.latestVersion}
                            </strong>
                          </span>
                          {needsUpdate && (
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkInstalled(sup.id, sup.latestVersion!)
                              }
                              className="inline-flex items-center gap-1 font-semibold text-[var(--success)] hover:underline cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Kuruldu İşaretle
                            </button>
                          )}
                        </div>
                      )}

                      <div className="space-y-1">
                        <input
                          type="text"
                          value={installedMap[sup.id] ?? ""}
                          onChange={(e) =>
                            handleSaveManualNote(sup.id, e.target.value)
                          }
                          placeholder={
                            sup.latestVersion
                              ? `Sizdeki sürüm (PC tarayıcı otomatik doldurur · ör. ${sup.latestVersion})`
                              : "Sizdeki sürüm (PC tarayıcı otomatik doldurur)"
                          }
                          className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-primary)] placeholder:font-sans placeholder:text-[var(--text-muted)]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Parça Parça Canlı Değer Listesi */}
          <section className="overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <Cpu className="h-4 w-4 text-[var(--accent)]" />
                Sistem Parçaları ve Güncel En Uygun Fiyatlar
              </h2>
              <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                {bundle.parts.length} parça
              </span>
            </div>

            {bundle.parts.length === 0 ? (
              <p className="p-6 text-center text-sm text-[var(--text-muted)]">
                Canlı fiyat servisine şu an ulaşılamadı. Lütfen birazdan yenile
                butonuna basın.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-default)]">
                {bundle.parts.map((part) => {
                  const prevPrice = baseline?.parts[part.id];
                  const partDiff =
                    prevPrice !== undefined
                      ? Math.round(part.priceTry - prevPrice)
                      : 0;
                  return (
                    <a
                      key={part.id}
                      href={part.productUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-page)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-default)] bg-white p-1">
                          {part.imageUrl ? (
                            <Image
                              src={part.imageUrl}
                              alt={part.name}
                              fill
                              unoptimized
                              className="object-contain p-1"
                            />
                          ) : (
                            <Cpu className="h-5 w-5 text-[var(--text-muted)]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold text-[var(--accent)]">
                            {part.slotLabel}
                          </span>
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                            {part.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                            <Store className="h-3 w-3" />
                            <span>{part.storeName}</span>
                            {part.storeCount > 0 && (
                              <span>· {part.storeCount} mağaza</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                          {part.priceFormatted}
                        </p>
                        {partDiff !== 0 && (
                          <p
                            className={`font-mono text-[11px] font-semibold tabular-nums ${
                              partDiff > 0
                                ? "text-[var(--success)]"
                                : "text-[var(--danger)]"
                            }`}
                          >
                            {partDiff > 0 ? "+" : ""}
                            {formatTry(partDiff)}
                          </p>
                        )}
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
