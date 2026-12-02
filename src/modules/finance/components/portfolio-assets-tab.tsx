"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Coins,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  HOLDING_ASSET_PRESETS,
  type HoldingAssetType,
  type InvestmentHolding,
} from "@/modules/finance/holdings-types";
import { formatCurrency } from "@/modules/finance/format";
import type { MarketsBundle } from "@/modules/markets/service";

function parseTrNum(raw: string): number {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return NaN;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  if (cleaned.includes(",")) {
    return Number(cleaned.replace(",", "."));
  }
  return Number(cleaned);
}

const ASSET_BADGE_STYLE: Record<HoldingAssetType, string> = {
  usd: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  gold_gram: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  eur: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  btc: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  fund: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
};

const ASSET_ICON_SYMBOL: Record<HoldingAssetType, string> = {
  usd: "$",
  gold_gram: "Au",
  eur: "€",
  btc: "₿",
  fund: "FON",
};

export function useLiveMarketUnitPrices() {
  const [bundle, setBundle] = useState<MarketsBundle | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (bypass = false) => {
    await Promise.resolve();
    const key = "yp_markets_v2";
    if (!bypass) {
      try {
        const raw = sessionStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            savedAt: number;
            data: MarketsBundle;
          };
          if (
            Array.isArray(parsed.data?.quotes) &&
            parsed.data.quotes.length >= 3 &&
            Date.now() - parsed.savedAt < 2 * 60 * 1000
          ) {
            setBundle(parsed.data);
            return;
          }
        }
      } catch {
        // ignore
      }
    }
    setLoading(true);
    try {
      const res = await fetch("/api/markets", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as MarketsBundle;
        setBundle(data);
        if (Array.isArray(data.quotes) && data.quotes.length > 0) {
          try {
            sessionStorage.setItem(
              key,
              JSON.stringify({ savedAt: Date.now(), data })
            );
          } catch {
            // ignore
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kick = setTimeout(() => {
      void load(false);
    }, 0);
    return () => clearTimeout(kick);
  }, [load]);

  const prices = useMemo(() => {
    const map: Record<"usd" | "eur" | "gold_gram" | "btc", number> = {
      usd: 0,
      eur: 0,
      gold_gram: 0,
      btc: 0,
    };
    if (!bundle) return map;
    for (const q of bundle.quotes) {
      if (q.id === "usd") map.usd = q.price;
      else if (q.id === "eur") map.eur = q.price;
      else if (q.id === "gram_gold") map.gold_gram = q.price;
      else if (q.id === "btc") map.btc = q.secondaryPrice ?? 0;
    }
    return map;
  }, [bundle]);

  return { prices, loading, refresh: () => void load(true) };
}

export function computeHoldingValueTry(
  h: InvestmentHolding,
  livePrices: Record<"usd" | "eur" | "gold_gram" | "btc", number>
): { unitPriceTry: number; totalValueTry: number } {
  if (h.assetType === "fund") {
    const unit = Number(h.unitPriceTry ?? 0);
    return {
      unitPriceTry: unit,
      totalValueTry: Math.round(h.quantity * unit * 100) / 100,
    };
  }
  const unit = livePrices[h.assetType] || Number(h.unitPriceTry ?? 0);
  return {
    unitPriceTry: unit,
    totalValueTry: Math.round(h.quantity * unit * 100) / 100,
  };
}

export function PortfolioAssetsTab({
  hideBalances = false,
}: {
  hideBalances?: boolean;
}) {
  const { accounts, holdings, addHolding, updateHolding, deleteHolding } =
    useAppData();
  const { prices, loading, refresh } = useLiveMarketUnitPrices();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [assetType, setAssetType] = useState<HoldingAssetType>("usd");
  const [institution, setInstitution] = useState("Ziraat Bankası");
  const [code, setCode] = useState("USD");
  const [name, setName] = useState("Amerikan Doları");
  const [quantityStr, setQuantityStr] = useState("");
  const [unitPriceStr, setUnitPriceStr] = useState("");
  const [costStr, setCostStr] = useState("");
  const [formErr, setFormErr] = useState("");

  const institutionSuggestions = useMemo(() => {
    const set = new Set<string>([
      "Ziraat Bankası",
      "İş Bankası",
      "Enpara",
      "Midas",
      "Garanti BBVA",
      "Kasa / Nakit",
    ]);
    for (const a of accounts) {
      if (a.name.trim()) set.add(a.name.trim());
    }
    return Array.from(set).slice(0, 8);
  }, [accounts]);

  const enriched = useMemo(() => {
    return holdings.map((h) => {
      const { unitPriceTry, totalValueTry } = computeHoldingValueTry(h, prices);
      const hasCost = typeof h.totalCostTry === "number" && h.totalCostTry > 0;
      const pnl = hasCost
        ? Math.round((totalValueTry - (h.totalCostTry ?? 0)) * 100) / 100
        : null;
      const pnlPct =
        hasCost && (h.totalCostTry ?? 0) > 0
          ? (((totalValueTry - (h.totalCostTry ?? 0)) /
              (h.totalCostTry ?? 1)) *
              100)
          : null;
      return { ...h, liveUnitPriceTry: unitPriceTry, totalValueTry, pnl, pnlPct };
    });
  }, [holdings, prices]);

  const totals = useMemo(() => {
    const totalTry = enriched.reduce((s, x) => s + x.totalValueTry, 0);
    const totalCost = enriched.reduce(
      (s, x) => s + (x.totalCostTry && x.totalCostTry > 0 ? x.totalCostTry : 0),
      0
    );
    const trackedValue = enriched.reduce(
      (s, x) => s + (x.totalCostTry && x.totalCostTry > 0 ? x.totalValueTry : 0),
      0
    );
    const totalPnl = totalCost > 0 ? trackedValue - totalCost : null;
    const totalPnlPct =
      totalCost > 0 ? ((trackedValue - totalCost) / totalCost) * 100 : null;
    return { totalTry, totalCost, totalPnl, totalPnlPct };
  }, [enriched]);

  function openAddModal(presetType: HoldingAssetType = "usd") {
    const p = HOLDING_ASSET_PRESETS[presetType];
    setEditingId(null);
    setAssetType(presetType);
    setCode(p.defaultCode);
    setName(p.defaultName);
    setInstitution(accounts[0]?.name || "Ziraat Bankası");
    setQuantityStr("");
    setUnitPriceStr("");
    setCostStr("");
    setFormErr("");
    setModalOpen(true);
  }

  function openEditModal(item: InvestmentHolding) {
    setEditingId(item.id);
    setAssetType(item.assetType);
    setCode(item.code);
    setName(item.name);
    setInstitution(item.institution);
    setQuantityStr(String(item.quantity));
    setUnitPriceStr(
      item.unitPriceTry !== undefined ? String(item.unitPriceTry) : ""
    );
    setCostStr(
      item.totalCostTry !== undefined ? String(item.totalCostTry) : ""
    );
    setFormErr("");
    setModalOpen(true);
  }

  function handleSelectType(nextType: HoldingAssetType) {
    setAssetType(nextType);
    const p = HOLDING_ASSET_PRESETS[nextType];
    setCode(nextType === "fund" ? "" : p.defaultCode);
    setName(nextType === "fund" ? "" : p.defaultName);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormErr("");
    const qty = parseTrNum(quantityStr);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormErr("Geçerli bir miktar girin (ör. 2, 10 veya 1500).");
      return;
    }

    const parsedUnit =
      assetType === "fund" ? parseTrNum(unitPriceStr) : undefined;
    if (
      assetType === "fund" &&
      (!Number.isFinite(parsedUnit) || (parsedUnit ?? 0) <= 0)
    ) {
      setFormErr("Fon için güncel birim fiyatını (TL) girin.");
      return;
    }

    const parsedCost = costStr.trim() ? parseTrNum(costStr) : undefined;
    const preset = HOLDING_ASSET_PRESETS[assetType];
    const resolvedCode =
      code.trim().toUpperCase() || preset.defaultCode;
    const resolvedName =
      name.trim() ||
      (assetType === "fund" ? `${resolvedCode} Yatırım Fonu` : preset.defaultName);

    const payload = {
      assetType,
      code: resolvedCode,
      name: resolvedName,
      institution: institution.trim() || "Genel",
      quantity: qty,
      unitPriceTry:
        assetType === "fund" ? parsedUnit : undefined,
      totalCostTry:
        parsedCost !== undefined && Number.isFinite(parsedCost) && parsedCost > 0
          ? parsedCost
          : undefined,
    };

    if (editingId) {
      await updateHolding(editingId, payload);
    } else {
      await addHolding(payload);
    }
    setModalOpen(false);
  }

  const mask = (v: number) =>
    hideBalances ? "••••••" : formatCurrency(v, "TRY");

  return (
    <div className="space-y-4">
      {/* Üst Özet Kartı */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Döviz, Gram Altın, Kripto &amp; Fon Portföyü
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                {mask(totals.totalTry)}
              </span>
              {totals.totalPnl !== null && !hideBalances && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    totals.totalPnl >= 0
                      ? "bg-emerald-500/15 text-[var(--success)]"
                      : "bg-red-500/15 text-[var(--danger)]"
                  }`}
                >
                  {totals.totalPnl >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {totals.totalPnl >= 0 ? "+" : ""}
                  {formatCurrency(totals.totalPnl, "TRY")}
                  {totals.totalPnlPct !== null &&
                    ` (${totals.totalPnlPct >= 0 ? "+" : ""}${totals.totalPnlPct.toFixed(1)}%)`}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Kurları Yenile
            </button>
            <button
              type="button"
              onClick={() => openAddModal("usd")}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Varlık / Fon Ekle
            </button>
          </div>
        </div>

        {/* Hızlı Ekleme Kısayolları */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {(
            [
              { type: "usd", label: "+ Dolar Ekle" },
              { type: "gold_gram", label: "+ Gram Altın Ekle" },
              { type: "eur", label: "+ Euro Ekle" },
              { type: "btc", label: "+ Bitcoin Ekle" },
              { type: "fund", label: "+ Yatırım Fonu Ekle" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.type}
              type="button"
              onClick={() => openAddModal(btn.type)}
              className="rounded-full border border-[var(--border-default)] bg-[var(--bg-page)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </section>

      {/* Varlık Listesi */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] px-4 py-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Coins className="h-4 w-4 text-[var(--accent)]" />
            Kayıtlı Döviz, Altın &amp; Fonlarım ({enriched.length})
          </span>
        </div>

        {enriched.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Henüz döviz, altın veya fon eklemediniz
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Örneğin Ziraat hesabınızdaki <strong>2 Dolar</strong>,{" "}
              <strong>10 Gram Altın</strong> veya <strong>TEFAS fonlarınızı</strong>{" "}
              ekleyin; güncel TL karşılıkları canlı kurlarla otomatik hesaplansın.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-default)]">
            {enriched.map((item) => {
              const preset = HOLDING_ASSET_PRESETS[item.assetType];
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${ASSET_BADGE_STYLE[item.assetType]}`}
                    >
                      {item.assetType === "fund"
                        ? item.code.slice(0, 4)
                        : ASSET_ICON_SYMBOL[item.assetType]}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.name}
                        </p>
                        <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          {item.institution}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                        <strong>
                          {item.quantity.toLocaleString("tr-TR", {
                            maximumFractionDigits: 6,
                          })}{" "}
                          {preset.unitLabel}
                        </strong>{" "}
                        ×{" "}
                        {item.liveUnitPriceTry > 0
                          ? `₺${item.liveUnitPriceTry.toLocaleString("tr-TR", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits:
                                item.assetType === "fund" ? 4 : 2,
                            })}`
                          : "Kur bekleniyor"}
                        {item.assetType === "fund" && item.code && (
                          <>
                            {" · "}
                            <a
                              href={`https://www.tefas.gov.tr/FonAnaliz.aspx?FonKod=${encodeURIComponent(item.code)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-semibold text-[var(--accent)] hover:underline"
                            >
                              TEFAS ({item.code})
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {mask(item.totalValueTry)}
                      </p>
                      {item.pnl !== null && !hideBalances && (
                        <p
                          className={`text-[11px] font-semibold tabular-nums ${
                            item.pnl >= 0
                              ? "text-[var(--success)]"
                              : "text-[var(--danger)]"
                          }`}
                        >
                          {item.pnl >= 0 ? "+" : ""}
                          {formatCurrency(item.pnl, "TRY")}
                          {item.pnlPct !== null &&
                            ` (${item.pnlPct >= 0 ? "+" : ""}${item.pnlPct.toFixed(1)}%)`}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Düzenle"
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteHolding(item.id)}
                        aria-label="Sil"
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Varlık / Fon Ekleme & Düzenleme Modalı */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {editingId ? "Varlık / Fon Düzenle" : "Döviz, Altın veya Fon Ekle"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Varlık Türü Seçici */}
            <div className="grid grid-cols-5 gap-1 rounded-xl bg-[var(--bg-page)] p-1">
              {(
                ["usd", "gold_gram", "eur", "btc", "fund"] as HoldingAssetType[]
              ).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleSelectType(t)}
                  className={`rounded-lg py-1.5 text-[11px] font-semibold cursor-pointer ${
                    assetType === t
                      ? "bg-[var(--accent)] text-white"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {HOLDING_ASSET_PRESETS[t].shortLabel}
                </button>
              ))}
            </div>

            {/* Banka / Kurum */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Hangi Banka / Hesapta?
              </label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="ör. Ziraat Bankası, Enpara, Midas"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-1">
                {institutionSuggestions.map((inst) => (
                  <button
                    key={inst}
                    type="button"
                    onClick={() => setInstitution(inst)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                      institution === inst
                        ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                        : "bg-[var(--bg-page)] text-[var(--text-muted)] border border-[var(--border-default)]"
                    }`}
                  >
                    {inst}
                  </button>
                ))}
              </div>
            </div>

            {assetType === "fund" && (
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Fon Kodu
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="ZBJ / TTA"
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm uppercase"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Fon Adı
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="ör. Ziraat Portföy Para Piyasası"
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  Miktar ({HOLDING_ASSET_PRESETS[assetType].unitLabel})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={quantityStr}
                  onChange={(e) => setQuantityStr(e.target.value)}
                  placeholder={
                    assetType === "usd"
                      ? "ör. 2"
                      : assetType === "gold_gram"
                        ? "ör. 10"
                        : "ör. 1500"
                  }
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
                />
              </div>

              {assetType === "fund" ? (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-muted)]">
                    Güncel Birim Fiyat (TL)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={unitPriceStr}
                    onChange={(e) => setUnitPriceStr(e.target.value)}
                    placeholder="ör. 1,4520"
                    className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[var(--text-muted)]">
                      Canlı Kur (Otomatik)
                    </label>
                    <button
                      type="button"
                      onClick={refresh}
                      disabled={loading}
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-2.5 w-2.5 ${loading ? "animate-spin" : ""}`}
                      />
                      Yenile
                    </button>
                  </div>
                  <div className="flex h-[38px] items-center justify-between rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    <span>
                      {prices[assetType] > 0
                        ? formatCurrency(prices[assetType], "TRY")
                        : loading
                          ? "Yükleniyor..."
                          : "Alınamadı (Yenile)"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {assetType !== "fund" &&
              prices[assetType] > 0 &&
              Number.isFinite(parseTrNum(quantityStr)) &&
              parseTrNum(quantityStr) > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Güncel TL Karşılığı:
                  </span>
                  <strong className="font-mono text-sm text-[var(--success)] tabular-nums">
                    {formatCurrency(
                      parseTrNum(quantityStr) * prices[assetType],
                      "TRY"
                    )}
                  </strong>
                </div>
              )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">
                Toplam Alış Maliyeti (TL · Opsiyonel, Kâr/Zarar için)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={costStr}
                onChange={(e) => setCostStr(e.target.value)}
                placeholder="Boş bırakılabilir"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 font-mono text-sm"
              />
            </div>

            {formErr && (
              <p className="text-xs font-medium text-[var(--danger)]">
                {formErr}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white cursor-pointer"
            >
              {editingId ? "Güncelle" : "Portföye Ekle"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
