"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCheck,
  CheckSquare,
  CreditCard,
  PiggyBank,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  useNotifications,
  type NotificationCategory,
} from "../use-notifications";

const CATEGORY_META: Record<
  NotificationCategory,
  { label: string; icon: typeof Bell }
> = {
  credit_card: { label: "Kredi Kartı", icon: CalendarClock },
  installment: { label: "Taksit", icon: CreditCard },
  budget: { label: "Bütçe", icon: PiggyBank },
  todo: { label: "Görev", icon: CheckSquare },
  shift: { label: "Nöbet", icon: ShieldCheck },
};

export function NotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [testSent, setTestSent] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const {
    notifications,
    totalCount,
    urgentCount,
    prefs,
    updatePrefs,
    permission,
    requestPermission,
    pushSubscribed,
    subscribeWebPush,
    sendTestNotification,
    dismissNotification,
    clearAllNotifications,
  } = useNotifications();

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function handleEnablePush() {
    const res = await requestPermission();
    if (res === "granted") {
      await subscribeWebPush();
      await sendTestNotification({
        title: "Yönetim Bildirimleri Aktif",
        body: "Yaklaşan kredi kartı, taksit, bütçe, nöbet ve görev hatırlatmaları artık bildirilecek.",
        url: "/panel",
        tag: "yonetim-welcome",
      });
    }
  }

  async function handleSendTest() {
    if (!pushSubscribed) {
      await subscribeWebPush();
    }
    const ok = await sendTestNotification({
      title: "Yönetim — Test Bildirimi",
      body:
        notifications[0]?.title ||
        "Bildirim altyapısı cihazınızda sorunsuz çalışıyor.",
      url: notifications[0]?.href || "/panel",
      tag: `yonetim-test-${Date.now()}`,
    });
    if (ok) {
      setTestSent(true);
      setTimeout(() => setTestSent(false), 2500);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Bildirim Merkezi"
        title="Bildirim & Hatırlatmalar"
        className="relative rounded-xl border border-[var(--border-default)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {totalCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white shadow-xs ${
              urgentCount > 0 ? "bg-[var(--danger)]" : "bg-[var(--accent)]"
            }`}
          >
            {totalCount > 9 ? "9+" : totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 z-50 mx-auto max-w-md rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 p-3.5 shadow-2xl backdrop-blur-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-[var(--accent)]" />
              <span className="text-sm font-bold text-[var(--text-primary)]">
                Bildirim Merkezi
              </span>
              {totalCount > 0 && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-ink)]">
                  {totalCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {totalCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    clearAllNotifications(notifications.map((n) => n.id))
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Temizle
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Kapat"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Cihaz Bildirim İzni Çubuğu */}
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-page)]/70 px-3 py-2 text-xs">
            {permission === "granted" ? (
              <>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {pushSubscribed
                    ? "Web Push (VAPID) aktif"
                    : "Cihaz bildirimleri açık"}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSendTest()}
                  className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
                >
                  {testSent ? "Gönderildi ✓" : "Test Gönder"}
                </button>
              </>
            ) : permission === "denied" ? (
              <span className="text-[11px] text-[var(--text-muted)]">
                Bildirimler tarayıcı ayarından engelli.
              </span>
            ) : permission === "unsupported" ? (
              <span className="text-[11px] text-[var(--text-muted)]">
                Bu tarayıcı anlık bildirim desteklemiyor.
              </span>
            ) : (
              <>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Taksit ve nöbet uyarılarını telefona al
                </span>
                <button
                  type="button"
                  onClick={() => void handleEnablePush()}
                  className="shrink-0 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  Bildirim Aç
                </button>
              </>
            )}
          </div>

          {/* Kategori Tercihleri */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(
              [
                ["creditCards", "Kredi Kartı"],
                ["installments", "Taksit"],
                ["budgets", "Bütçe"],
                ["todos", "Görev"],
                ["shifts", "Nöbet"],
              ] as const
            ).map(([key, label]) => {
              const active = prefs[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => updatePrefs({ [key]: !active })}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "bg-[var(--bg-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  {active ? "✓ " : ""}
                  {label}
                </button>
              );
            })}
          </div>

          {/* Bildirim Listesi */}
          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-0.5">
            {notifications.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-page)]/60 py-7 text-center text-xs text-[var(--text-muted)]">
                Şu an bekleyen acil hatırlatma yok.
              </div>
            ) : (
              notifications.map((item) => {
                const Meta = CATEGORY_META[item.category];
                const Icon = Meta.icon;
                return (
                  <div
                    key={item.id}
                    className={`group flex items-start gap-2.5 rounded-xl border p-2.5 transition-colors ${
                      item.severity === "urgent"
                        ? "border-rose-500/30 bg-rose-500/5"
                        : item.severity === "warning"
                          ? "border-amber-500/30 bg-amber-500/5"
                          : "border-[var(--border-default)] bg-[var(--bg-page)]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(item.href);
                      }}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left cursor-pointer"
                    >
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          item.severity === "urgent"
                            ? "bg-rose-500/15 text-rose-500"
                            : item.severity === "warning"
                              ? "bg-amber-500/15 text-amber-500"
                              : "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                          {item.description}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissNotification(item.id)}
                      aria-label="Bildirimi gizle"
                      className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
