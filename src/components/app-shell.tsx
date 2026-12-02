"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { APP_CONFIG } from "@/core/config/app";
import type { AppModuleId } from "@/core/config/modules";
import { useTheme } from "@/components/theme-provider";
import { useAppData } from "@/core/store/app-data-provider";
import { CustomizePanelModal } from "@/components/customize-panel-modal";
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { user, profile, visibleModules, moduleOrder, updateTheme, signOut } =
    useAppData();
  const [customizeOpen, setCustomizeOpen] = useState(false);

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
              className={`rounded-xl border p-2 transition-colors ${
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

      <main
        key={pathname}
        className="ios-page-enter mx-auto w-full min-w-0 max-w-5xl flex-1 px-3.5 py-5 pb-8 sm:px-6 sm:py-6"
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

      {/* Mobil Alt Gezinme Çubuğu (iPhone Safe-Area Uyumlu Liquid Glass Dock) */}
      <nav
        aria-label="Mobil Menü"
        style={{
          gridTemplateColumns: `repeat(${Math.max(mobileNavItems.length, 1)}, minmax(0, 1fr))`,
        }}
        className="ios-glass-bar fixed inset-x-0 bottom-0 z-30 grid border-t border-[var(--border-default)] bg-[var(--bg-surface)]/95 px-1 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden"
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
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors ${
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
    </div>
  );
}
