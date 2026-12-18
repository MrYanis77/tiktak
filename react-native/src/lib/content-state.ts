/**
 * État « J'aime » / « Sauvegardé » partagé entre le flux, la fiche contenu et le profil.
 *
 * Les cartes du flux sont démontées puis recréées au défilement : sans ce cache, un j'aime
 * revenait à sa valeur initiale (celle du chargement du flux) en revenant sur la vidéo.
 */
import { useSyncExternalStore } from 'react';

import { api } from './api';
import type { Content } from './types';

export type ContentState = { liked: boolean; likes: number; saved: boolean; saves: number; views: number };

const states = new Map<string, ContentState>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

type Source = Pick<Content, 'id' | 'liked' | 'saved' | 'stats'>;

const initial = (c: Source): ContentState => ({ liked: !!c.liked, likes: c.stats.likes, saved: !!c.saved, saves: c.stats.saves, views: c.stats.views });

/** Compteur de vues renvoyé par le serveur après un visionnage (mis à jour partout où la vidéo s'affiche). */
export function setViews(content: Source, views: number) {
  const current = states.get(content.id) ?? initial(content);
  if (current.views === views) return;
  states.set(content.id, { ...current, views });
  emit();
}

/** État courant d'un contenu (cache local, sinon valeurs reçues de l'API). */
export function useContentState(content: Source): ContentState {
  const cached = useSyncExternalStore(subscribe, () => states.get(content.id));
  return cached ?? initial(content);
}

/** Bascule j'aime / sauvegarde : mise à jour immédiate, puis compteur renvoyé par le serveur. */
export async function toggleContent(content: Source, kind: 'like' | 'save') {
  const before = states.get(content.id) ?? initial(content);
  const on = kind === 'like' ? !before.liked : !before.saved;
  const optimistic: ContentState =
    kind === 'like'
      ? { ...before, liked: on, likes: Math.max(0, before.likes + (on ? 1 : -1)) }
      : { ...before, saved: on, saves: Math.max(0, before.saves + (on ? 1 : -1)) };
  states.set(content.id, optimistic);
  emit();

  try {
    const res = await api<{ data: { active: boolean; count: number } }>(`/contents/${content.id}/${kind}`, { method: on ? 'POST' : 'DELETE' });
    const current = states.get(content.id) ?? optimistic;
    states.set(content.id, kind === 'like' ? { ...current, liked: res.data.active, likes: res.data.count } : { ...current, saved: res.data.active, saves: res.data.count });
  } catch {
    states.set(content.id, before);
  }
  emit();
}
