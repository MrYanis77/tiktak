/**
 * Notifications de l'espace personnel : compteur de non-lues partagé (pastille de l'onglet Profil,
 * cloche du profil, écran Notifications), relevé automatiquement sans recharger l'écran.
 */
import { router, type Href } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { api, apiData } from './api';

export type AppNotification = {
  id: string;
  kind: 'moderation' | 'account' | 'message' | 'comment' | 'reply' | 'follower' | 'report' | string;
  title: string;
  body: string | null;
  reason: string | null;
  link: { type: string; id?: string | number | null } | null;
  read: boolean;
  created_at: string | null;
};

/** Relevé du compteur : toutes les 20 s tant que l'application est ouverte. */
const POLL_MS = 20_000;

let unread = 0;
const listeners = new Set<() => void>();

export function setUnread(n: number) {
  if (n === unread) return;
  unread = n;
  listeners.forEach((l) => l());
}

export function useUnreadNotifications() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => unread,
  );
}

export async function refreshUnread() {
  try {
    setUnread((await apiData<{ unread: number }>('/me/notifications/unread-count')).unread);
  } catch {
    // Hors ligne ou session expirée : on garde la dernière valeur.
  }
}

/** Active le relevé périodique (compte connecté uniquement) ; `trigger` force un relevé (changement d'écran). */
export function useNotificationPolling(enabled: boolean, trigger?: string) {
  useEffect(() => {
    if (!enabled) return;
    void refreshUnread();
    const timer = setInterval(() => AppState.currentState === 'active' && void refreshUnread(), POLL_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refreshUnread());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled, trigger]);
}

export async function markRead(n: AppNotification, read = true) {
  await api(`/me/notifications/${n.id}/read`, { method: read ? 'POST' : 'DELETE' });
  void refreshUnread();
}

export async function markAllRead() {
  await api('/me/notifications/read-all', { method: 'POST' });
  setUnread(0);
}

/** Écran à ouvrir pour une notification (vidéo, création, conversation, profil…). */
export function notificationHref(n: AppNotification): Href | null {
  const id = n.link?.id != null ? String(n.link.id) : '';
  switch (n.link?.type) {
    case 'content':
      return { pathname: '/flux/contenu', params: { id } };
    case 'creation':
      return { pathname: '/profil/creation', params: { id } };
    case 'conversation':
      return { pathname: '/messages/[id]', params: { id } };
    case 'creator':
      return { pathname: '/catalogue/createur', params: { id } };
    case 'reports':
      return '/profil/signalements';
    case 'children':
      return '/profil/profils-enfants';
    case 'profile':
      return '/profil';
    default:
      return null;
  }
}

export function openNotification(n: AppNotification) {
  const href = notificationHref(n);
  if (!n.read) void markRead(n);
  if (href) router.push(href);
}
