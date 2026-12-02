"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ThemePreference } from "@/core/types/database";

export type UiStylePreference = "ios" | "classic";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  setTheme: (next: ThemePreference) => void;
  uiStyle: UiStylePreference;
  setUiStyle: (next: UiStylePreference) => void;
}

const STORAGE_KEY = "yasampanelim_theme";
const UI_STYLE_KEY = "aura_ui_style";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "light" || preference === "dark") {
    return preference;
  }
  if (typeof window !== "undefined") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

function applyThemeToDocument(preference: ThemePreference) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (preference === "system") {
    const resolved = resolveTheme("system");
    root.setAttribute("data-theme", resolved);
  } else {
    root.setAttribute("data-theme", preference);
  }
}

function applyUiStyleToDocument(style: UiStylePreference) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-ui-style", style);
}

export function ThemeProvider({
  children,
  initialTheme,
}: {
  children: React.ReactNode;
  initialTheme?: ThemePreference;
}) {
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    if (initialTheme) return initialTheme;
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        return saved;
      }
    }
    return "system";
  });

  const [uiStyle, setUiStyleState] = useState<UiStylePreference>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(UI_STYLE_KEY);
      if (saved === "ios" || saved === "classic") {
        return saved;
      }
    }
    return "ios";
  });

  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveTheme(theme)
  );

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
    applyThemeToDocument(next);
    setResolvedTheme(resolveTheme(next));
  }, []);

  const setUiStyle = useCallback((next: UiStylePreference) => {
    setUiStyleState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(UI_STYLE_KEY, next);
    }
    applyUiStyleToDocument(next);
  }, []);

  useEffect(() => {
    if (initialTheme) {
      applyThemeToDocument(initialTheme);
      window.localStorage.setItem(STORAGE_KEY, initialTheme);
    } else {
      applyThemeToDocument(theme);
    }
  }, [initialTheme, theme]);

  useEffect(() => {
    applyUiStyleToDocument(uiStyle);
  }, [uiStyle]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      if (theme === "system") {
        applyThemeToDocument("system");
        setResolvedTheme(media.matches ? "dark" : "light");
      }
    };
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, setTheme, uiStyle, setUiStyle }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme yalnızca ThemeProvider içinde kullanılabilir.");
  }
  return ctx;
}
