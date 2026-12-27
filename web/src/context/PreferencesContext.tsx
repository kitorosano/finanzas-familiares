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
import { isPinnableSection } from '../lib/navigation';
import type { PinnableSection } from '../types/models';

export type ThemeMode = 'system' | 'light' | 'dark';

export type BottomNavSlot = PinnableSection | null;

export type BottomNavSlots = [BottomNavSlot, BottomNavSlot, BottomNavSlot];

export const DEFAULT_BOTTOM_NAV_SLOTS: BottomNavSlots = [
  'historics',
  'transactions',
  'accounts',
];

const THEME_STORAGE_KEY = 'finanzas:theme';
const PRIVACY_STORAGE_KEY = 'finanzas:privacy';
const NAV_SLOTS_STORAGE_KEY = 'finanzas:nav-slots';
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
  bottomNavSlots: BottomNavSlots;
  pinnedBottomNavSections: PinnableSection[];
  setBottomNavSlot: (index: 0 | 1 | 2, section: BottomNavSlot) => void;
  resetBottomNavSlots: () => void;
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

function readStoredBottomNavSlots(): BottomNavSlots {
  try {
    const raw = window.localStorage.getItem(NAV_SLOTS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        Array.isArray(parsed) &&
        parsed.length === 3 &&
        parsed.every(
          (item): item is BottomNavSlot =>
            item === null || (typeof item === 'string' && isPinnableSection(item)),
        )
      ) {
        const nonNull = parsed.filter(
          (item): item is PinnableSection => item !== null,
        );
        if (new Set(nonNull).size === nonNull.length) {
          return [parsed[0], parsed[1], parsed[2]];
        }
      }
    }
  } catch {
    // Ignore storage or JSON errors
  }
  return [...DEFAULT_BOTTOM_NAV_SLOTS] as BottomNavSlots;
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
  const [bottomNavSlots, setBottomNavSlotsState] = useState<BottomNavSlots>(
    readStoredBottomNavSlots,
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

  const setBottomNavSlot = useCallback(
    (index: 0 | 1 | 2, section: BottomNavSlot) => {
      if (section !== null && !isPinnableSection(section)) return;
      setBottomNavSlotsState((prev) => {
        if (prev[index] === section) return prev;
        const next: BottomNavSlots = [...prev] as BottomNavSlots;
        if (section === null) {
          next[index] = null;
        } else {
          const existingIndex = next.indexOf(section);
          if (existingIndex !== -1) {
            // Swap automatically if the section is already pinned in another slot
            next[existingIndex] = prev[index];
          }
          next[index] = section;
        }
        try {
          window.localStorage.setItem(NAV_SLOTS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [],
  );

  const resetBottomNavSlots = useCallback(() => {
    const next: BottomNavSlots = [...DEFAULT_BOTTOM_NAV_SLOTS] as BottomNavSlots;
    setBottomNavSlotsState(next);
    try {
      window.localStorage.setItem(NAV_SLOTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const pinnedBottomNavSections = useMemo<PinnableSection[]>(
    () =>
      bottomNavSlots.filter((s): s is PinnableSection => s !== null),
    [bottomNavSlots],
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
      bottomNavSlots,
      pinnedBottomNavSections,
      setBottomNavSlot,
      resetBottomNavSlots,
    }),
    [
      themeMode,
      resolvedTheme,
      setThemeMode,
      cycleTheme,
      privacyMode,
      setPrivacyMode,
      togglePrivacyMode,
      bottomNavSlots,
      pinnedBottomNavSections,
      setBottomNavSlot,
      resetBottomNavSlots,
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
