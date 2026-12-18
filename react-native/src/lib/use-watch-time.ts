import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { api } from './api';

/** Une vue compte après 3 s de lecture (une fois par jour et par spectateur, côté serveur). */
const FIRST = 3;
const TICK = 15;

type Progress = { limit_reached: boolean; views: number };

/**
 * Envoie le temps passé sur un contenu (historique, temps d'écran, limite quotidienne, vues).
 * Premier envoi après 3 s (la vue est comptée), puis toutes les 15 s tant que `active` est vrai
 * et que l'application est au premier plan. `onViews` reçoit le compteur de vues à jour ;
 * `onLimit` est appelé quand la limite du jour est atteinte.
 */
export function useWatchTime(contentId: string | undefined, active: boolean, durationSeconds: number, onLimit?: () => void, onViews?: (views: number) => void) {
  const total = useRef(0);
  const callbacks = useRef({ onLimit, onViews });
  useEffect(() => {
    callbacks.current = { onLimit, onViews };
  });

  useEffect(() => {
    if (!contentId || !active) return;
    const send = (seconds: number) =>
      api<{ data: Progress }>(`/contents/${contentId}/progress`, {
        method: 'POST',
        body: { seconds, completed: total.current >= Math.max(durationSeconds * 0.8, 1) },
      })
        .then((r) => {
          callbacks.current.onViews?.(r.data.views);
          if (r.data.limit_reached) callbacks.current.onLimit?.();
        })
        .catch(() => {});

    const tick = (seconds: number) => {
      if (AppState.currentState !== 'active') return;
      total.current += seconds;
      void send(seconds);
    };

    let timer: ReturnType<typeof setInterval> | undefined;
    // Reprise après une pause : la vue est déjà comptée, on repart directement sur des envois de 15 s.
    const first = setTimeout(
      () => {
        if (total.current === 0) tick(FIRST);
        timer = setInterval(() => tick(TICK), TICK * 1000);
      },
      total.current === 0 ? FIRST * 1000 : 0,
    );

    return () => {
      clearTimeout(first);
      if (timer) clearInterval(timer);
    };
  }, [contentId, active, durationSeconds]);
}
