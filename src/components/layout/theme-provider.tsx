"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME,
  isTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "@/lib/theme";

const THEME_EVENT = "content-hub:theme-change";
const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

// Applies the saved theme before the browser paints the hydrated tree. On the
// server the no-op effect is used; CSS `light-dark()` tokens already follow
// the OS preference for the very first paint, so no inline script is needed.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

type ResolvedTheme = "light" | "dark";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(SYSTEM_DARK_QUERY);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_EVENT, onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_EVENT, onChange);
    media.removeEventListener("change", onChange);
  };
}

function readStoredTheme(): Theme {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function readSystemTheme(): ResolvedTheme {
  return window.matchMedia(SYSTEM_DARK_QUERY).matches ? "dark" : "light";
}

// Snapshot used on the server and during hydration. Components that display
// theme-dependent output wait for a mounted flag before trusting it.
function getServerTheme(): Theme {
  return DEFAULT_THEME;
}

function getServerSystemTheme(): ResolvedTheme {
  return "light";
}

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribe, readStoredTheme, getServerTheme);
  const systemTheme = useSyncExternalStore(
    subscribe,
    readSystemTheme,
    getServerSystemTheme
  );
  const resolvedTheme: ResolvedTheme =
    theme === "system" ? systemTheme : theme;

  // Keep <html> in sync as soon as the stored preference is known, and on
  // every later change (the switcher, another tab, or an OS theme change).
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback((next: Theme) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode, blocked cookies); the
      // choice still applies for the current page through the event below.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
}
