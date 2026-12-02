"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  X,
} from "lucide-react";
import { APP_MODULES, type AppModuleId } from "@/core/config/modules";
import { useAppData } from "@/core/store/app-data-provider";
import { useTheme } from "@/components/theme-provider";

const MODULE_BY_ID = new Map(APP_MODULES.map((m) => [m.id, m]));

export function CustomizePanelModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    visibleModules,
    moduleOrder,
    toggleModuleVisibility,
    moveModule,
    reorderModules,
  } = useAppData();
  const { uiStyle, setUiStyle } = useTheme();
  const [draggedId, setDraggedId] = useState<AppModuleId | null>(null);

  if (!open) return null;

  function handleDrop(targetId: AppModuleId) {
    if (!draggedId || draggedId === targetId) return;
    const next = moduleOrder.filter((id) => id !== draggedId);
    const targetIdx = next.indexOf(targetId);
    if (targetIdx === -1) return;
    next.splice(targetIdx, 0, draggedId);
    void reorderModules(next);
    setDraggedId(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              Sayfayı Özelleştir &amp; Sırala
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Görünüm Stili: iPhone (iOS) vs Klasik */}
        <div className="space-y-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)] p-3">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Arayüz Tasarımı
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setUiStyle("ios")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                uiStyle === "ios"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              iPhone (iOS) Tema
            </button>
            <button
              type="button"
              onClick={() => setUiStyle("classic")}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                uiStyle === "classic"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Klasik Tema
            </button>
          </div>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          İstemediğiniz bölümleri kapatın; <strong>yukarı / aşağı</strong>{" "}
          oklarıyla veya sürükleyip bırakarak hem <strong>üst menü çubuğunun</strong>{" "}
          hem de <strong>Ana Sayfa</strong>&apos;nın sırasını düzenleyin.
        </p>

        <div className="space-y-2">
          {moduleOrder.map((id, idx) => {
            const mod = MODULE_BY_ID.get(id);
            if (!mod) return null;
            const enabled = visibleModules[mod.id];
            return (
              <div
                key={mod.id}
                draggable
                onDragStart={() => setDraggedId(mod.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDrop(mod.id)}
                className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                  enabled
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/25"
                    : "border-[var(--border-default)] bg-[var(--bg-page)] opacity-70"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-[var(--text-muted)]" />
                  <div className="flex shrink-0 flex-col gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveModule(mod.id, "up")}
                      aria-label="Yukarı taşı"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === moduleOrder.length - 1}
                      onClick={() => void moveModule(mod.id, "down")}
                      aria-label="Aşağı taşı"
                      className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                      {mod.label}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {mod.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleModuleVisibility(mod.id)}
                  aria-label={`${mod.label} aç/kapat`}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    enabled ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[var(--accent)] py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
        >
          Tamam
        </button>
      </div>
    </div>
  );
}
