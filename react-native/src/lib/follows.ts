/**
 * Abonnements partagés entre le flux, la fiche contenu et les profils :
 * s'abonner depuis une vidéo met à jour toutes les autres vidéos du même créateur (ou d'« Admin »).
 * Clé « team » = l'équipe Tik Tak (vidéos affichées « Admin ») ; sinon l'id du compte suivi.
 */
import { useSyncExternalStore } from 'react';

import { api } from './api';
import type { Content } from './types';

type Key = 'team' | number;

const state = new Map<Key, boolean>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Qui suivre pour ce contenu : un créateur, « Admin » (équipe Tik Tak), ou personne. */
export function followTarget(content: Pick<Content, 'by_admin' | 'creator' | 'team_followed'>, myId?: number): { key: Key; initial: boolean } | null {
  if (content.by_admin) return { key: 'team', initial: !!content.team_followed };
  if (content.creator && content.creator.id !== myId) return { key: content.creator.id, initial: !!content.creator.is_following };
  return null;
}

export function useFollowing(key: Key | undefined, initial: boolean) {
  const cached = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => (key === undefined ? undefined : state.get(key)),
  );
  return cached ?? initial;
}

/** S'abonner / se désabonner : mise à jour immédiate, annulée si le serveur refuse. */
export async function toggleFollow(key: Key, current: boolean) {
  const next = !current;
  state.set(key, next);
  emit();
  try {
    await api(key === 'team' ? '/team/follow' : `/users/${key}/follow`, { method: next ? 'POST' : 'DELETE' });
  } catch (e) {
    state.set(key, current);
    emit();
    throw e;
  }
}
