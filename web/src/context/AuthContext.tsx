import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  setAuthClearedHandler,
  type AuthHousehold,
  type AuthResponse,
  type AuthUser,
} from '../lib/api';

export interface AuthContextValue {
  user: AuthUser | null;
  household: AuthHousehold | null;
  loading: boolean;
  login: (email: string, password: string, householdId?: string) => Promise<void>;
  establishSession: (res: AuthResponse) => void;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateUserContext: (patch: Partial<AuthUser>) => void;
  updateHouseholdContext: (patch: Partial<AuthHousehold>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [household, setHousehold] = useState<AuthHousehold | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setAuthClearedHandler(() => {
      setUser(null);
      setHousehold(null);
    });
    return () => {
      setAuthClearedHandler(null);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.refresh();
        if (!cancelled && res) {
          setUser(res.user);
          setHousehold(res.household);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setHousehold(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string, householdId?: string) => {
      const res = await api.login(email, password, householdId);
      setUser(res.user);
      setHousehold(res.household);
    },
    [],
  );

  const establishSession = useCallback((res: AuthResponse) => {
    setUser(res.user);
    setHousehold(res.household);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setHousehold(null);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const res = await api.me();
    setUser(res.user);
    setHousehold(res.household);
  }, []);

  const updateUserContext = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const updateHouseholdContext = useCallback((patch: Partial<AuthHousehold>) => {
    setHousehold((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      household,
      loading,
      login,
      establishSession,
      logout,
      refreshMe,
      updateUserContext,
      updateHouseholdContext,
    }),
    [
      user,
      household,
      loading,
      login,
      establishSession,
      logout,
      refreshMe,
      updateUserContext,
      updateHouseholdContext,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
