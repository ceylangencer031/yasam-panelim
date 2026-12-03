"use client";

import { useRef, useState } from "react";
import {
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppData } from "@/core/store/app-data-provider";
import {
  getPinConfig,
  hashPin,
  isWebAuthnSupported,
  registerBiometricCredential,
  savePinConfig,
  type PinLockConfig,
  type PinLockScope,
} from "@/core/privacy/pin-lock";
import { getTodayIsoDate } from "@/modules/finance/format";
import { serializeModuleConfig } from "@/core/config/modules";
import type { ProfileRow, ThemePreference } from "@/core/types/database";
import type { TodoItem } from "@/modules/todos/types";
import type {
  DutyChiefSchedule,
  ShiftSchedule,
  ShiftSettings,
} from "@/modules/shifts/data";
import type { InvestmentHolding } from "@/modules/finance/holdings-types";
import type { RecurringTemplate } from "@/modules/finance/recurring-types";
import type { PersonDebtItem } from "@/modules/finance/person-debts-types";
import type { AccountRow } from "@/modules/finance/accounts-types";

interface YonetimBackupFile {
  version: number;
  exportedAt: string;
  profile: {
    theme?: ThemePreference;
    currency?: string;
    cycleStartDay?: number;
  };
  cards?: ProfileRow["dashboard_layout"]["cards"];
  todos?: TodoItem[];
  shiftSchedules?: ShiftSchedule[];
  shiftSettings?: ShiftSettings;
  chiefSchedules?: DutyChiefSchedule[];
  holdings?: InvestmentHolding[];
  recurringTemplates?: RecurringTemplate[];
  personDebts?: PersonDebtItem[];
  accounts?: AccountRow[];
  transactions?: unknown[];
  categories?: Array<{ name: string; color: string }>;
  budgets?: unknown[];
  installmentPlans?: unknown[];
}

export function BackupAndSecurityPanel() {
  const {
    user,
    profile,
    accounts,
    transactions,
    categories,
    budgets,
    installmentPlans,
    todos,
    shiftSchedules,
    shiftSettings,
    chiefSchedules,
    holdings,
    recurringTemplates,
    personDebts,
    moduleOrder,
    visibleModules,
    currency,
    cycleStartDay,
    privacyMode,
    togglePrivacyMode,
    restoreBackupPayload,
  } = useAppData();

  // PIN Kilidi state
  const [pinConfig, setPinConfig] = useState<PinLockConfig | null>(() =>
    getPinConfig()
  );
  const [newPin, setNewPin] = useState("");
  const [pinScope, setPinScope] = useState<PinLockScope>(
    () => getPinConfig()?.scope ?? "app"
  );
  const [pinMsg, setPinMsg] = useState<string | null>(null);

  // Yedekleme state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg("Lütfen tam 4 rakamdan oluşan bir PIN girin.");
      return;
    }
    const hash = await hashPin(newPin);
    const next: PinLockConfig = {
      hash,
      scope: pinScope,
      biometricCredentialId: pinConfig?.biometricCredentialId,
    };
    savePinConfig(next);
    setPinConfig(next);
    setNewPin("");
    setPinMsg("4 haneli PIN kilidi kaydedildi.");
  }

  function handleScopeChange(nextScope: PinLockScope) {
    setPinScope(nextScope);
    if (pinConfig) {
      const next: PinLockConfig = { ...pinConfig, scope: nextScope };
      savePinConfig(next);
      setPinConfig(next);
      setPinMsg(
        nextScope === "finance"
          ? "Kilit yalnızca Finans sekmesine ayarlandı."
          : "Kilit uygulama açılışına ayarlandı."
      );
    }
  }

  function handleRemovePin() {
    savePinConfig(null);
    setPinConfig(null);
    setPinMsg("PIN kilidi kaldırıldı.");
  }

  async function handleRegisterBiometric() {
    if (!pinConfig) {
      setPinMsg("Önce 4 haneli bir PIN belirleyin.");
      return;
    }
    const credId = await registerBiometricCredential(
      user?.email || "kullanici@yonetim.app"
    );
    if (!credId) {
      setPinMsg("Biyometrik doğrulama bu cihazda başlatılamadı.");
      return;
    }
    const next: PinLockConfig = {
      ...pinConfig,
      biometricCredentialId: credId,
    };
    savePinConfig(next);
    setPinConfig(next);
    setPinMsg("Biyometrik kilit açma (Face ID / Parmak İzi) eklendi.");
  }

  function handleExportJson() {
    const { cards } = serializeModuleConfig(visibleModules, moduleOrder);
    const payload: YonetimBackupFile = {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: {
        theme: profile?.theme,
        currency,
        cycleStartDay,
      },
      cards,
      todos,
      shiftSchedules,
      shiftSettings,
      chiefSchedules,
      holdings,
      recurringTemplates,
      personDebts,
      accounts,
      transactions,
      categories,
      budgets,
      installmentPlans,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yonetim-yedek-${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg("Tam yedek (.json) cihazınıza indirildi.");
  }

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setRestoring(true);
    setBackupMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<YonetimBackupFile>;
      if (!parsed || typeof parsed !== "object" || !parsed.version) {
        setBackupMsg("Geçersiz yedek dosyası formatı.");
        setRestoring(false);
        return;
      }

      const result = await restoreBackupPayload({
        todos: Array.isArray(parsed.todos) ? parsed.todos : undefined,
        shiftSchedules: Array.isArray(parsed.shiftSchedules)
          ? parsed.shiftSchedules
          : undefined,
        shiftSettings: parsed.shiftSettings,
        chiefSchedules: Array.isArray(parsed.chiefSchedules)
          ? parsed.chiefSchedules
          : undefined,
        holdings: Array.isArray(parsed.holdings) ? parsed.holdings : undefined,
        recurringTemplates: Array.isArray(parsed.recurringTemplates)
          ? parsed.recurringTemplates
          : undefined,
        personDebts: Array.isArray(parsed.personDebts)
          ? parsed.personDebts
          : undefined,
        cards: Array.isArray(parsed.cards) ? parsed.cards : undefined,
        theme: parsed.profile?.theme,
        cycleStartDay: parsed.profile?.cycleStartDay,
        categories: Array.isArray(parsed.categories)
          ? parsed.categories
          : undefined,
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : undefined,
      });

      setBackupMsg(
        `Yedek geri yüklendi (${result.restoredAccounts} yeni hesap, ${result.restoredCategories} yeni kategori, ${parsed.todos?.length ?? 0} görev, ${parsed.personDebts?.length ?? 0} kişi kaydı, ${parsed.holdings?.length ?? 0} varlık).`
      );
    } catch {
      setBackupMsg("Yedek dosyası okunamadı veya bozuk.");
    } finally {
      setRestoring(false);
    }
  }

  const webAuthnReady = isWebAuthnSupported();

  return (
    <div className="space-y-6">
      {/* Gizlilik Modu & PIN Kilidi */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Gizlilik Modu &amp; PIN Kilidi
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Bakiyeleri gizleyin veya uygulama/finans girişine 4 haneli PIN
                ekleyin.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={togglePrivacyMode}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              privacyMode
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {privacyMode ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            {privacyMode ? "Gizli Mod Açık" : "Bakiyeleri Gizle"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => handleScopeChange("app")}
            className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
              pinScope === "app"
                ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                : "border-[var(--border-default)] bg-[var(--bg-page)]/60"
            }`}
          >
            <p className="font-semibold text-[var(--text-primary)]">
              Uygulama Açılışında Kilitle
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">
              Site açıldığında 4 haneli PIN sorulur.
            </p>
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange("finance")}
            className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
              pinScope === "finance"
                ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                : "border-[var(--border-default)] bg-[var(--bg-page)]/60"
            }`}
          >
            <p className="font-semibold text-[var(--text-primary)]">
              Yalnızca Finans Sekmesinde Kilitle
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">
              Sadece Finans sayfasına girerken PIN istenir.
            </p>
          </button>
        </div>

        <form onSubmit={handleSavePin} className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder={pinConfig ? "Yeni 4 haneli PIN" : "4 haneli PIN belirle"}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className="w-44 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm tracking-widest"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            {pinConfig ? "PIN Güncelle" : "PIN Kaydet"}
          </button>
          {pinConfig && webAuthnReady && (
            <button
              type="button"
              onClick={() => void handleRegisterBiometric()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Fingerprint className="h-3.5 w-3.5 text-[var(--accent)]" />
              {pinConfig.biometricCredentialId
                ? "Biyometrik Aktif ✓"
                : "Biyometrik Ekle"}
            </button>
          )}
          {pinConfig && (
            <button
              type="button"
              onClick={handleRemovePin}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Kilidi Kaldır
            </button>
          )}
        </form>

        {pinMsg && (
          <p className="text-xs font-medium text-[var(--accent)]">{pinMsg}</p>
        )}
      </section>

      {/* Tam Yedekleme & Geri Yükleme (JSON) */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Tam Yedekleme &amp; Geri Yükleme (JSON)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tüm finans verilerini, nöbet çizelgelerini, yapılacakları ve profil
              ayarlarını tek JSON dosyasında dışa aktarın veya geri yükleyin.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Tam Yedek İndir (.json)
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportJson(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={restoring}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-60 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {restoring ? "Geri Yükleniyor..." : "Yedekten Geri Yükle (.json)"}
          </button>
        </div>

        {backupMsg && (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {backupMsg}
          </p>
        )}
      </section>
    </div>
  );
}
