'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  ApiClientError,
  type MeResponse,
  type UserHouseholdSummary,
  type UserProfile,
  ZenQuaApiClient,
} from './api-client';
import type { UnderwaterMode } from '../components/underwater/water-shader';
import {
  loadStoredSession,
  refreshAuthSession,
  saveStoredSession,
  signOutAuth,
  type AuthSession,
} from './supabase-auth';

const ACTIVE_HOUSEHOLD_KEY = 'zenqua.activeHouseholdId.v1';
const POWER_SAVER_KEY = 'zenqua.powerSaver.v1';
const POWER_SAVER_EVENT = 'zenqua-power-saver-change';

// Module-scoped bearer token slot read lazily by the stable ZenQuaApiClient instance (PERF-W-4)
let currentBearerToken: string | null = null;
const sharedApiClient = new ZenQuaApiClient(() => currentBearerToken);

function isSessionExpiringSoon(session: AuthSession): boolean {
  const nowSec = Math.floor(Date.now() / 1000);
  return session.expiresAt <= nowSec + 90;
}

function readPowerSaverClient(): boolean {
  try {
    const saved = window.localStorage.getItem(POWER_SAVER_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function subscribePowerSaver(callback: () => void): () => void {
  const onChange = () => callback();
  window.addEventListener(POWER_SAVER_EVENT, onChange);
  window.addEventListener('storage', onChange);
  const mq =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  mq?.addEventListener?.('change', onChange);
  return () => {
    window.removeEventListener(POWER_SAVER_EVENT, onChange);
    window.removeEventListener('storage', onChange);
    mq?.removeEventListener?.('change', onChange);
  };
}

function writePowerSaver(enabled: boolean): void {
  try {
    window.localStorage.setItem(POWER_SAVER_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(POWER_SAVER_EVENT));
}

interface AuthContextValue {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  session: AuthSession | null;
  profile: UserProfile | null;
  households: UserHouseholdSummary[];
  activeHousehold: UserHouseholdSummary | null;
  api: ZenQuaApiClient;
  authError: string | null;
  powerSaver: boolean;
  setPowerSaver: (enabled: boolean) => void;
  togglePowerSaver: () => void;
  waterMode: UnderwaterMode;
  setWaterMode: (mode: UnderwaterMode) => void;
  setActiveHouseholdId: (householdId: string) => void;
  applySession: (session: AuthSession) => Promise<MeResponse | null>;
  refreshMe: () => Promise<MeResponse | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [households, setHouseholds] = useState<UserHouseholdSummary[]>([]);
  const [activeHouseholdId, setActiveHouseholdIdState] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [waterMode, setWaterMode] = useState<UnderwaterMode>('fallback');

  const powerSaver = useSyncExternalStore(subscribePowerSaver, readPowerSaverClient, () => false);

  useEffect(() => {
    document.body.classList.toggle('power-saver', powerSaver);
  }, [powerSaver]);

  useEffect(() => {
    currentBearerToken = session?.accessToken ?? null;
  }, [session?.accessToken]);
  const api = sharedApiClient;

  const setPowerSaver = useCallback((enabled: boolean) => {
    writePowerSaver(enabled);
  }, []);

  const togglePowerSaver = useCallback(() => {
    writePowerSaver(!readPowerSaverClient());
  }, []);

  const syncHouseholdSelection = useCallback((list: UserHouseholdSummary[]) => {
    setHouseholds(list);
    let preferredId: string | null = null;
    try {
      preferredId = window.localStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
    } catch {
      preferredId = null;
    }
    const found = list.find((h) => h.householdId === preferredId);
    const nextId = found ? found.householdId : (list[0]?.householdId ?? null);
    setActiveHouseholdIdState(nextId);
    if (nextId) {
      try {
        window.localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, nextId);
      } catch {
        // ignore
      }
    }
  }, []);

  const setActiveHouseholdId = useCallback((householdId: string) => {
    setActiveHouseholdIdState(householdId);
    try {
      window.localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, householdId);
    } catch {
      // ignore
    }
  }, []);

  const fetchMeWithToken = useCallback(
    async (activeSession: AuthSession): Promise<MeResponse | null> => {
      const client = new ZenQuaApiClient(() => activeSession.accessToken);
      try {
        const me = await client.getMe();
        setProfile(me.profile);
        syncHouseholdSelection(me.households);
        setAuthError(null);
        setStatus('authenticated');
        return me;
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          saveStoredSession(null);
          setSession(null);
          setProfile(null);
          setHouseholds([]);
          setActiveHouseholdIdState(null);
          setStatus('unauthenticated');
          return null;
        }
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Data profil gagal dimuat. Periksa internet Anda, lalu coba lagi.',
        );
        setStatus('authenticated');
        return null;
      }
    },
    [syncHouseholdSelection],
  );

  const applySession = useCallback(
    async (nextSession: AuthSession): Promise<MeResponse | null> => {
      currentBearerToken = nextSession.accessToken;
      saveStoredSession(nextSession);
      setSession(nextSession);
      setStatus('loading');
      return fetchMeWithToken(nextSession);
    },
    [fetchMeWithToken],
  );

  const refreshMe = useCallback(async (): Promise<MeResponse | null> => {
    if (!session) return null;
    return fetchMeWithToken(session);
  }, [fetchMeWithToken, session]);

  const signOut = useCallback(async () => {
    const token = session?.accessToken;
    currentBearerToken = null;
    saveStoredSession(null);
    try {
      window.localStorage.removeItem(ACTIVE_HOUSEHOLD_KEY);
    } catch {
      // ignore
    }
    setSession(null);
    setProfile(null);
    setHouseholds([]);
    setActiveHouseholdIdState(null);
    setAuthError(null);
    setStatus('unauthenticated');
    await signOutAuth(token);
  }, [session]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const stored = loadStoredSession();
      if (!stored) {
        if (active) setStatus('unauthenticated');
        return;
      }

      let usable = stored;
      if (isSessionExpiringSoon(stored) && stored.refreshToken) {
        const refreshed = await refreshAuthSession(stored.refreshToken);
        if (!refreshed) {
          saveStoredSession(null);
          if (active) setStatus('unauthenticated');
          return;
        }
        usable = refreshed;
      }

      if (!active) return;
      currentBearerToken = usable.accessToken;
      setSession(usable);
      await fetchMeWithToken(usable);
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [fetchMeWithToken]);

  const activeHousehold = useMemo(
    () => households.find((h) => h.householdId === activeHouseholdId) ?? households[0] ?? null,
    [households, activeHouseholdId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      profile,
      households,
      activeHousehold,
      api,
      authError,
      powerSaver,
      setPowerSaver,
      togglePowerSaver,
      waterMode,
      setWaterMode,
      setActiveHouseholdId,
      applySession,
      refreshMe,
      signOut,
    }),
    [
      status,
      session,
      profile,
      households,
      activeHousehold,
      api,
      authError,
      powerSaver,
      setPowerSaver,
      togglePowerSaver,
      waterMode,
      setWaterMode,
      setActiveHouseholdId,
      applySession,
      refreshMe,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
