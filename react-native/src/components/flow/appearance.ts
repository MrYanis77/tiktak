import { useSyncExternalStore } from 'react';
import { Uniwind } from 'uniwind';

export type Appearance = 'clair' | 'sombre' | 'systeme';

/** Apparence par défaut de Tik Tak : claire (le Flux vidéo reste toujours sombre). */
let current: Appearance = 'clair';
const listeners = new Set<() => void>();

const UNIWIND_THEME = { clair: 'light', sombre: 'dark', systeme: 'system' } as const;

/** Applique l'apparence choisie dans Paramètres (non persistée : pas encore de stockage local). */
export function setAppearance(next: Appearance) {
  current = next;
  Uniwind.setTheme(UNIWIND_THEME[next]);
  listeners.forEach((l) => l());
}

export function useAppearance() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

setAppearance(current);
