import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { setPrivacyMasked } from '../lib/format';

export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'finanzas:theme';
const PRIVACY_STORAGE_KEY = 'finanzas:privacy';
const LIGHT_THEME_COLOR = '#ffffff';
const DARK_THEME_COLOR = '#102a41';

export interface PreferencesContextValue {
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  cycleTheme: () => void;
  privacyMode: boolean;
  setPrivacyMode: (masked: boolean) => void;
  togglePrivacyMode: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function readStoredThemeMode(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing)
  }
  return 'system';
}

function readSystemPrefersDark(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  } catch {
    return false;
  }
}

function readStoredPrivacyMode(): boolean {
  let masked = false;
  try {
    masked = window.localStorage.getItem(PRIVACY_STORAGE_KEY) === 'true';
  } catch {
    masked = false;
  }
  setPrivacyMasked(masked);
  return masked;
}

function applyDocumentTheme(resolved: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const isDark = resolved === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR);
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(readStoredThemeMode);
  const [systemDark, setSystemDark] = useState<boolean>(readSystemPrefersDark);
  const [privacyMode, setPrivacyModeState] = useState<boolean>(
    readStoredPrivacyMode,
  );

  // Keep formatMoney's module flag synchronously in sync before children render
  setPrivacyMasked(privacyMode);

  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    applyDocumentTheme(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    setSystemDark(media.matches);
    media.addEventListener('change', handleChange);
    return () => {
      media.removeEventListener('change', handleChange);
    };
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeModeState((prev) => {
      const next: ThemeMode =
        prev === 'system' ? 'light' : prev === 'light' ? 'dark' : 'system';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const setPrivacyMode = useCallback((masked: boolean) => {
    setPrivacyMasked(masked);
    setPrivacyModeState(masked);
    try {
      window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(masked));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyModeState((prev) => {
      const next = !prev;
      setPrivacyMasked(next);
      try {
        window.localStorage.setItem(PRIVACY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
    }),
    [
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences debe usarse dentro de PreferencesProvider');
  }
  return ctx;
}
