"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Delete, Fingerprint, Lock } from "lucide-react";
import {
  getPinConfig,
  hashPin,
  subscribePinConfig,
  verifyBiometricCredential,
  type PinLockConfig,
} from "@/core/privacy/pin-lock";

export function PinLockOverlay() {
  const pathname = usePathname();
  const [config, setConfig] = useState<PinLockConfig | null>(() =>
    getPinConfig()
  );
  const [unlockedApp, setUnlockedApp] = useState(false);
  const [unlockedFinance, setUnlockedFinance] = useState(false);
  const [digits, setDigits] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    return subscribePinConfig(() => {
      setConfig(getPinConfig());
    });
  }, []);

  const isFinanceRoute =
    pathname === "/finans" || pathname.startsWith("/finans/");
  const isLocked = Boolean(
    config &&
      ((config.scope === "app" && !unlockedApp) ||
        (config.scope === "finance" && isFinanceRoute && !unlockedFinance))
  );

  const unlock = useCallback(() => {
    if (!config) return;
    if (config.scope === "app") {
      setUnlockedApp(true);
    } else {
      setUnlockedFinance(true);
    }
    setDigits("");
    setError(false);
  }, [config]);

  const handleDigit = useCallback(
    async (d: string) => {
      if (!config || digits.length >= 4) return;
      const next = digits + d;
      setDigits(next);
      setError(false);
      if (next.length === 4) {
        const hashed = await hashPin(next);
        if (hashed === config.hash) {
          unlock();
        } else {
          setError(true);
          window.setTimeout(() => {
            setDigits("");
            setError(false);
          }, 550);
        }
      }
    },
    [config, digits, unlock]
  );

  const handleBiometric = useCallback(async () => {
    if (!config?.biometricCredentialId) return;
    const ok = await verifyBiometricCredential(config.biometricCredentialId);
    if (ok) unlock();
  }, [config, unlock]);

  if (!isLocked || !config) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--bg-page)]/95 px-6 backdrop-blur-2xl">
      <div className="w-full max-w-xs space-y-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          <Lock className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {config.scope === "finance"
              ? "Finans Kilidi"
              : "Uygulama Kilidi"}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Devam etmek için 4 haneli PIN kodunuzu girin.
          </p>
        </div>

        {/* 4 Nokta Göstergesi */}
        <div className="flex justify-center gap-3.5 py-1">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border transition-all ${
                error
                  ? "border-rose-500 bg-rose-500 scale-110"
                  : idx < digits.length
                    ? "border-[var(--accent)] bg-[var(--accent)] scale-110"
                    : "border-[var(--border-strong)] bg-transparent"
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-500">
            Hatalı PIN, tekrar deneyin.
          </p>
        )}

        {/* Sayısal Tuş Takımı */}
        <div className="grid grid-cols-3 gap-3">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => void handleDigit(num)}
              className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-lg font-semibold text-[var(--text-primary)] shadow-xs active:scale-95 hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {num}
            </button>
          ))}
          {config.biometricCredentialId ? (
            <button
              type="button"
              onClick={() => void handleBiometric()}
              aria-label="Biyometrik Kilit Aç"
              className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--accent)] active:scale-95 hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Fingerprint className="h-6 w-6" />
            </button>
          ) : (
            <div />
          )}
          <button
            type="button"
            onClick={() => void handleDigit("0")}
            className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-lg font-semibold text-[var(--text-primary)] shadow-xs active:scale-95 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setDigits((prev) => prev.slice(0, -1))}
            aria-label="Sil"
            className="flex h-14 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] active:scale-95 hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
