/**
 * Préférences de lecture partagées par toutes les vidéos du flux, pour toute la session :
 * une fois le son activé, il reste activé en passant à la vidéo suivante.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

// Sur le web, les navigateurs imposent un premier démarrage sans le son (avant toute interaction).
let muted = Platform.OS === 'web';
const listeners = new Set<() => void>();

export function setMuted(value: boolean) {
  muted = value;
  listeners.forEach((l) => l());
}

export function getMuted() {
  return muted;
}

export function useMuted() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => muted,
  );
}
