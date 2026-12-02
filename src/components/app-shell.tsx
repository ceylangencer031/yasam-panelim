"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Home,
  ShieldCheck,
  CheckSquare,
  Wallet,
  Trophy,
  Cpu,
  Gamepad2,
  CloudSun,
  User,
  Sun,
  Moon,
  LogOut,
  SlidersHorizontal,
  Info,
  ChevronLeft,
  ChevronRight,
  Search,
  RefreshCw,
  Eye,
  EyeOff,
  WifiOff,
} from "lucide-react";
import { APP_CONFIG } from "@/core/config/app";
import type { AppModuleId } from "@/core/config/modules";
import { useTheme } from "@/components/theme-provider";
import { useAppData } from "@/core/store/app-data-provider";
import { CustomizePanelModal } from "@/components/customize-panel-modal";
import { QuickSearchModal } from "@/components/quick-search-modal";
import { QuickActionFab } from "@/components/quick-action-fab";
import { PinLockOverlay } from "@/components/pin-lock-overlay";
import { NotificationCenter } from "@/modules/notifications/components/notification-center";
import { TopDutyBanner } from "@/modules/shifts/components/top-duty-banner";

interface NavItemDef {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof Home;
  moduleId?: AppModuleId;
}

const HOME_NAV_ITEM: NavItemDef = {
  href: "/panel",
  label: "Ana Sayfa",
  shortLabel: "Ana Sayfa",
  icon: Home,
};

const MODULE_NAV_MAP: Record<AppModuleId, NavItemDef> = {
  shifts: {
    href: "/nobet",
    label: "Nöbet",
    shortLabel: "Nöbet",
    icon: ShieldCheck,
    moduleId: "shifts",
  },
  todos: {
    href: "/yapilacaklar",
    label: "Yapılacaklar",
    shortLabel: "Yapılacaklar",
    icon: CheckSquare,
    moduleId: "todos",
  },
  sports: {
    href: "/spor",
    label: "Maçlar",
    shortLabel: "Maçlar",
    icon: Trophy,
    moduleId: "sports",
  },
  pc: {
    href: "/bilgisayar",
    label: "PC",
    shortLabel: "PC",
    icon: Cpu,
    moduleId: "pc",
  },
  discover: {
    href: "/kesfet",
    label: "Keşfet",
    shortLabel: "Keşfet",
    icon: Gamepad2,
    moduleId: "discover",
  },
  weather: {
    href: "/hava-durumu",
    label: "Hava",
    shortLabel: "Hava",
    icon: CloudSun,
    moduleId: "weather",
  },
  finance: {
    href: "/finans",
    label: "Finans",
    shortLabel: "Finans",
    icon: Wallet,
    moduleId: "finance",
  },
};

function isInteractiveOrScrollableTarget(
  target: EventTarget | null,
  boundary: HTMLElement | null
): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (
    target.closest(
      "input, textarea, select, option, [contenteditable='true'], [data-no-swipe='true']"
    )
  ) {
    return true;
  }
  let el: HTMLElement | null = target;
  while (el && el !== boundary) {
    const style = window.getComputedStyle(el);
    const ox = style.overflowX;
    if (
      (ox === "auto" || ox === "scroll") &&
      el.scrollWidth > el.clientWidth + 4
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const {
    user,
    profile,
    visibleModules,
    moduleOrder,
    updateTheme,
    signOut,
    refreshAll,
    isOnline,
    pendingOfflineCount,
    isSyncingOffline,
    syncOfflineQueue,
    privacyMode,
    togglePrivacyMode,
  } = useAppData();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const mainRef = useRef<HTMLElement | null>(null);
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    locked: "horizontal" | "vertical" | null;
    blocked: boolean;
    atTop: boolean;
  } | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [exitingState, setExitingState] = useState<{
    path: string;
    dir: "left" | "right";
  } | null>(null);
  const [enterState, setEnterState] = useState<{
    path: string;
    dir: "left" | "right";
  } | null>(null);
  const navTimerRef = useRef<number | null>(null);

  const exitingDir =
    exitingState?.path === pathname ? exitingState.dir : null;
  const enterDir = enterState?.path === pathname ? enterState.dir : null;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (profile?.theme) {
      setTheme(profile.theme);
    }
  }, [profile?.theme, setTheme]);

  function handleQuickThemeToggle() {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
    void updateTheme(next);
  }

  const activeNavItems = useMemo(() => {
    const orderedModules = moduleOrder
      .filter((id) => visibleModules[id] && MODULE_NAV_MAP[id])
      .map((id) => MODULE_NAV_MAP[id]);
    return [HOME_NAV_ITEM, ...orderedModules];
  }, [visibleModules, moduleOrder]);

  const mobileNavItems = useMemo(
    () => activeNavItems.slice(0, 5),
    [activeNavItems]
  );

  const currentNavIndex = useMemo(
    () =>
      activeNavItems.findIndex(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
      ),
    [activeNavItems, pathname]
  );

  const prevNavItem =
    currentNavIndex > 0 ? activeNavItems[currentNavIndex - 1] : null;
  const nextNavItem =
    currentNavIndex !== -1 && currentNavIndex < activeNavItems.length - 1
      ? activeNavItems[currentNavIndex + 1]
      : null;

  // Komşu sayfaları önceden yükle (kaydırma geçişi anında akıcı olsun)
  useEffect(() => {
    if (prevNavItem) router.prefetch(prevNavItem.href);
    if (nextNavItem) router.prefetch(nextNavItem.href);
  }, [prevNavItem, nextNavItem, router]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (e.touches.length !== 1 || customizeOpen || searchOpen) {
        swipeStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      const blocked = isInteractiveOrScrollableTarget(
        e.target,
        mainRef.current
      );
      swipeStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
        locked: null,
        blocked,
        atTop: typeof window !== "undefined" ? window.scrollY <= 2 : false,
      };
    },
    [customizeOpen, searchOpen]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = swipeStartRef.current;
      if (!start || start.blocked || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (start.locked === null) {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        if (currentNavIndex !== -1 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          start.locked = "horizontal";
          setIsDragging(true);
        } else {
          start.locked = "vertical";
        }
      }

      if (start.locked === "vertical") {
        if (start.atTop && dy > 16 && window.scrollY <= 2 && !isRefreshing) {
          setPullDistance(Math.min(92, (dy - 16) * 0.45));
        } else if (pullDistance > 0 && dy <= 0) {
          setPullDistance(0);
        }
        return;
      }

      if (start.locked !== "horizontal") return;

      const hasTarget = dx < 0 ? Boolean(nextNavItem) : Boolean(prevNavItem);
      const factor = hasTarget ? 0.55 : 0.16;
      const maxOffset = hasTarget ? 150 : 34;
      const clamped = Math.max(-maxOffset, Math.min(maxOffset, dx * factor));
      setDragOffsetX(clamped);
    },
    [currentNavIndex, isRefreshing, nextNavItem, prevNavItem, pullDistance]
  );

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;

      if (start?.locked === "vertical") {
        if (pullDistance >= 60 && !isRefreshing) {
          setIsRefreshing(true);
          setPullDistance(48);
          void Promise.all([refreshAll(), Promise.resolve(router.refresh())]).finally(() => {
            window.setTimeout(() => {
              setIsRefreshing(false);
              setPullDistance(0);
            }, 350);
          });
        } else {
          setPullDistance(0);
        }
        return;
      }

      if (!start || start.blocked || start.locked !== "horizontal") {
        setIsDragging(false);
        setDragOffsetX(0);
        return;
      }

      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const elapsed = Math.max(1, Date.now() - start.time);
      const isQuickFlick = elapsed < 260 && Math.abs(dx) >= 40;
      const isFarEnough = Math.abs(dx) >= 70;

      if (isQuickFlick || isFarEnough) {
        if (dx < 0 && nextNavItem) {
          setIsDragging(false);
          setDragOffsetX(0);
          setExitingState({ path: pathname, dir: "left" });
          setEnterState({ path: nextNavItem.href, dir: "right" });
          navTimerRef.current = window.setTimeout(() => {
            router.push(nextNavItem.href);
          }, 130);
          return;
        }
        if (dx > 0 && prevNavItem) {
          setIsDragging(false);
          setDragOffsetX(0);
          setExitingState({ path: pathname, dir: "right" });
          setEnterState({ path: prevNavItem.href, dir: "left" });
          navTimerRef.current = window.setTimeout(() => {
            router.push(prevNavItem.href);
          }, 130);
          return;
        }
      }

      setIsDragging(false);
      setDragOffsetX(0);
    },
    [
      isRefreshing,
      nextNavItem,
      pathname,
      prevNavItem,
      pullDistance,
      refreshAll,
      router,
    ]
  );

  const handleTouchCancel = useCallback(() => {
    swipeStartRef.current = null;
    setIsDragging(false);
    setDragOffsetX(0);
    setPullDistance(0);
  }, []);

  const swipePreviewTarget =
    isDragging && Math.abs(dragOffsetX) > 18
      ? dragOffsetX < 0
        ? nextNavItem
        : prevNavItem
      : null;
  const swipePreviewReady = Math.abs(dragOffsetX) >= 38;

  const displayName =
    profile?.full_name?.trim() || user?.email?.split("@")[0] || "";

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip">
      {/* Üst Gezinme Çubuğu (Modern Liquid Glass / Klasik) */}
      <header className="ios-glass-bar sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3.5 sm:px-6">
          <Link
            href="/panel"
            prefetch
            className="flex shrink-0 items-center gap-2"
          >
            <Image
              src="/icons/icon-192.png"
              alt={APP_CONFIG.name}
              width={30}
              height={30}
              className="rounded-[9px] shadow-xs"
            />
            <span className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
              {APP_CONFIG.name}
            </span>
          </Link>

          <nav
            aria-label="Ana Menü"
            className="hidden items-center gap-0.5 md:flex"
          >
            {activeNavItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors lg:text-sm ${
                    isActive
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={togglePrivacyMode}
              aria-label={privacyMode ? "Bakiyeleri Göster" : "Gizli Mod (Bakiyeleri Gizle)"}
              title={privacyMode ? "Gizli Mod Açık" : "Bakiyeleri Gizle"}
              className={`rounded-xl border p-2 transition-colors cursor-pointer ${
                privacyMode
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              {privacyMode ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Hızlı Arama"
              title="Hızlı Arama (⌘K)"
              className="rounded-xl border border-[var(--border-default)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
            </button>

            <NotificationCenter />

            <button
              id="btn-customize-shell"
              type="button"
              onClick={() => setCustomizeOpen(true)}
              aria-label="Sayfayı Özelleştir"
              title="Sayfayı Özelleştir & Sırala"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-default)] px-2 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] sm:px-2.5 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Özelleştir</span>
            </button>

            <Link
              href="/hakkinda"
              prefetch
              aria-label="Hakkında"
              title="Hakkında"
              className={`hidden rounded-xl border p-2 transition-colors sm:inline-flex ${
                pathname === "/hakkinda"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Info className="h-3.5 w-3.5" />
            </Link>

            <Link
              href="/profil"
              prefetch
              aria-label="Profil"
              title={displayName || "Profil ve Ayarlar"}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 ${
                pathname === "/profil"
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                  : "border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              {displayName && (
                <span className="hidden xl:inline">{displayName}</span>
              )}
            </Link>

            <button
              id="btn-quick-theme"
              type="button"
              onClick={handleQuickThemeToggle}
              aria-label="Tema değiştir"
              className="rounded-xl border border-[var(--border-default)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              id="btn-signout"
              type="button"
              onClick={() => void signOut()}
              title="Çıkış Yap"
              className="rounded-xl border border-[var(--border-default)] p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--danger)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <TopDutyBanner />

      {/* Çevrimdışı / Eşitleme Durum Çubuğu */}
      {(!isOnline || pendingOfflineCount > 0) && (
        <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-1.5 text-center text-xs font-medium text-amber-700 dark:text-amber-300">
          <div className="mx-auto flex max-w-5xl items-center justify-center gap-2">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>
              {!isOnline
                ? `Çevrimdışı mod${pendingOfflineCount > 0 ? ` · ${pendingOfflineCount} işlem kuyrukta` : ""}`
                : isSyncingOffline
                  ? `${pendingOfflineCount} çevrimdışı işlem eşitleniyor...`
                  : `${pendingOfflineCount} bekleyen çevrimdışı işlem`}
            </span>
            {isOnline && pendingOfflineCount > 0 && !isSyncingOffline && (
              <button
                type="button"
                onClick={() => void syncOfflineQueue()}
                className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-amber-500/30 cursor-pointer"
              >
                Şimdi Eşitle
              </button>
            )}
          </div>
        </div>
      )}

      {/* Aşağı Çekerek Yenileme (Pull-to-Refresh) Göstergesi */}
      {(pullDistance > 8 || isRefreshing) && (
        <div
          aria-live="polite"
          style={{
            height: `${Math.max(36, pullDistance)}px`,
          }}
          className="flex items-center justify-center gap-2 overflow-hidden text-xs font-medium text-[var(--accent)] transition-all duration-150 md:hidden"
        >
          <RefreshCw
            className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            style={
              isRefreshing
                ? undefined
                : { transform: `rotate(${Math.min(180, pullDistance * 3)}deg)` }
            }
          />
          <span>
            {isRefreshing
              ? "Veriler yenileniyor..."
              : pullDistance >= 60
                ? "Yenilemek için bırakın"
                : "Yenilemek için çekin"}
          </span>
        </div>
      )}

      {/* Kaydırma sırasında hedef sayfa göstergesi (Mobil) */}
      {swipePreviewTarget && (
        <div
          aria-hidden
          className={`pointer-events-none fixed top-20 z-40 flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-xl transition-all duration-150 md:hidden ${
            dragOffsetX < 0 ? "right-4" : "left-4"
          } ${
            swipePreviewReady
              ? "border-[var(--accent)]/50 bg-[var(--accent)] text-white scale-105"
              : "border-[var(--border-default)] bg-[var(--bg-surface)]/90 text-[var(--text-primary)]"
          }`}
        >
          {dragOffsetX > 0 && <ChevronLeft className="h-3.5 w-3.5" />}
          <swipePreviewTarget.icon className="h-3.5 w-3.5" />
          <span>{swipePreviewTarget.shortLabel}</span>
          {dragOffsetX < 0 && <ChevronRight className="h-3.5 w-3.5" />}
        </div>
      )}

      <main
        ref={mainRef}
        key={pathname}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        style={
          exitingDir
            ? {
                transform: `translate3d(${exitingDir === "left" ? "-38%" : "38%"}, 0, 0)`,
                opacity: 0.2,
                transition:
                  "transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease-out",
              }
            : isDragging
              ? {
                  transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                  opacity: Math.max(0.75, 1 - Math.abs(dragOffsetX) / 450),
                  transition: "none",
                }
              : dragOffsetX !== 0
                ? {
                    transform: "translate3d(0, 0, 0)",
                    opacity: 1,
                    transition:
                      "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease",
                  }
                : undefined
        }
        className={`${
          enterDir === "right"
            ? "swipe-enter-from-right"
            : enterDir === "left"
              ? "swipe-enter-from-left"
              : "ios-page-enter"
        } mx-auto w-full min-w-0 max-w-5xl flex-1 px-3.5 py-5 pb-8 sm:px-6 sm:py-6`}
      >
        {children}
      </main>

      {/* Alt Bilgi */}
      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface)]/70 py-4 pb-24 text-center text-xs text-[var(--text-muted)] md:pb-5">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4">
          <span>
            Sayfa Yapımcısı:{" "}
            <strong className="font-semibold text-[var(--text-primary)]">
              {APP_CONFIG.creator}
            </strong>
          </span>
          <span>·</span>
          <Link
            href="/hakkinda"
            prefetch
            className="font-medium text-[var(--accent)] hover:underline"
          >
            Hakkında
          </Link>
          <span>·</span>
          <Link
            href="/profil"
            prefetch
            className="font-medium text-[var(--text-secondary)] hover:underline"
          >
            Tema &amp; Ayarlar
          </Link>
        </div>
      </footer>

      {/* Mobil Sayfa Noktaları (Swipe Dots) */}
      {activeNavItems.length > 1 && currentNavIndex !== -1 && (
        <div
          aria-label="Sayfa sırası"
          className="fixed inset-x-0 bottom-[calc(3.65rem+env(safe-area-inset-bottom))] z-20 flex justify-center pointer-events-none md:hidden"
        >
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[var(--border-default)]/70 bg-[var(--bg-surface)]/80 px-2.5 py-1 shadow-xs backdrop-blur-md">
            {activeNavItems.map((item, idx) => {
              const isCurrent = idx === currentNavIndex;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  aria-label={item.label}
                  title={item.label}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    isCurrent
                      ? "w-4 bg-[var(--accent)]"
                      : "w-1.5 bg-[var(--text-muted)]/40 hover:bg-[var(--text-muted)]"
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Mobil Alt Gezinme Çubuğu (iPhone Safe-Area Uyumlu Liquid Glass Dock) */}
      <nav
        aria-label="Mobil Menü"
        style={{
          gridTemplateColumns: `repeat(${Math.max(mobileNavItems.length, 1)}, minmax(0, 1fr))`,
        }}
        className="ios-glass-bar fixed inset-x-0 bottom-0 z-30 grid touch-manipulation select-none border-t border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-1 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={(e) => {
                if (pathname === item.href) {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
              className={`flex min-w-0 touch-manipulation select-none flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors ${
                isActive
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="max-w-full truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      <CustomizePanelModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
      <QuickSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
      <QuickActionFab />
      <PinLockOverlay />
    </div>
  );
}
