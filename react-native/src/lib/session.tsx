/**
 * Session de l'application : invité, compte (majeur / mineur) ou profil enfant.
 *
 * En profil enfant, l'API reçoit un jeton limité « child:{id} » : le serveur refuse
 * la création de vidéos, la messagerie et les réglages, même si l'interface était contournée.
 * Le jeton du compte parent reste dans le trousseau et n'est réutilisé qu'après le code de sortie.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, apiData, setApiToken, setUnauthorizedHandler } from './api';
import { getSecure, setSecure } from './storage';
import type { ChildProfile, Me } from './types';

const ACCOUNT_KEY = 'flow.token';
const CHILD_KEY = 'flow.child-token';

type Status = 'loading' | 'guest' | 'account' | 'child';

export type RegisterPayload = {
  email: string;
  password: string;
  pseudo: string;
  birthdate: string; // AAAA-MM-JJ
  themes: string[];
  parent_email?: string;
  /** Consentement RGPD explicite (conditions + politique de confidentialité). */
  accept_terms: boolean;
};

type SessionValue = {
  status: Status;
  user: Me | null;
  child: ChildProfile | null;
  /** Vrai si le compte peut publier des vidéos et des quiz (majeur ou mineur, jamais un enfant). */
  canCreate: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<'active' | 'pending_consent'>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: Me) => void;
  enterChild: (childId: number) => Promise<void>;
  exitChild: (code: string) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<Me | null>(null);
  const [child, setChild] = useState<ChildProfile | null>(null);

  const reset = useCallback(async () => {
    setApiToken(null);
    await Promise.all([setSecure(ACCOUNT_KEY, null), setSecure(CHILD_KEY, null)]);
    setUser(null);
    setChild(null);
    setStatus('guest');
  }, []);

  // Jeton expiré ou révoqué (y compris une session enfant) : retour à la connexion.
  useEffect(() => {
    setUnauthorizedHandler(() => void reset());
    return () => setUnauthorizedHandler(null);
  }, [reset]);

  // Restauration au démarrage.
  useEffect(() => {
    (async () => {
      const [accountToken, childToken] = await Promise.all([getSecure(ACCOUNT_KEY), getSecure(CHILD_KEY)]);
      try {
        if (accountToken && childToken) {
          setApiToken(childToken);
          const session = await apiData<{ child: ChildProfile }>('/child-session');
          setChild(session.child);
          setStatus('child');
          return;
        }
        if (accountToken) {
          setApiToken(accountToken);
          setUser(await apiData<Me>('/me'));
          setStatus('account');
          return;
        }
      } catch {
        // jeton invalide : on repart de zéro
      }
      await reset();
    })();
  }, [reset]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiData<{ token: string; user: Me }>('/auth/login', { method: 'POST', body: { email, password, device_name: 'flow-mobile' } });
    setApiToken(data.token);
    await setSecure(ACCOUNT_KEY, data.token);
    setUser(data.user);
    setStatus('account');
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await api<{ data: { token?: string; user?: Me; status?: string } }>('/auth/register', {
      method: 'POST',
      body: { ...payload, device_name: 'flow-mobile' },
    });
    if (res.data.status === 'pending_consent' || !res.data.token || !res.data.user) return 'pending_consent';
    setApiToken(res.data.token);
    await setSecure(ACCOUNT_KEY, res.data.token);
    setUser(res.data.user);
    setStatus('account');
    return 'active';
  }, []);

  const logout = useCallback(async () => {
    try {
      if (status === 'account') await api('/auth/logout', { method: 'POST' });
    } catch {
      // déjà déconnecté côté serveur
    }
    await reset();
  }, [status, reset]);

  const refresh = useCallback(async () => {
    if (status === 'account') setUser(await apiData<Me>('/me'));
  }, [status]);

  const enterChild = useCallback(async (childId: number) => {
    const data = await apiData<{ token: string; child: ChildProfile }>(`/children/${childId}/session`, { method: 'POST' });
    await setSecure(CHILD_KEY, data.token);
    setApiToken(data.token);
    setChild(data.child);
    setStatus('child');
  }, []);

  const exitChild = useCallback(async (code: string) => {
    await api('/child-session/exit', { method: 'POST', body: { code } });
    await setSecure(CHILD_KEY, null);
    const accountToken = await getSecure(ACCOUNT_KEY);
    setApiToken(accountToken);
    setChild(null);
    if (!accountToken) return reset();
    setUser(await apiData<Me>('/me'));
    setStatus('account');
  }, [reset]);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      user,
      child,
      canCreate: status === 'account' && !!user?.can_create,
      login,
      register,
      logout,
      refresh,
      setUser,
      enterChild,
      exitChild,
    }),
    [status, user, child, login, register, logout, refresh, enterChild, exitChild],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession doit être utilisé dans <SessionProvider>.');
  return ctx;
}
