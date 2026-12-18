import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, errorMessage } from './api';

type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * Charge une ressource de l'API ({ data: … } déballé par défaut).
 * Rechargée silencieusement au retour sur l'écran (refreshOnFocus) et via reload().
 */
export function useApi<T>(path: string | null, { query, unwrap = true, refreshOnFocus = true }: { query?: Query; unwrap?: boolean; refreshOnFocus?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [version, setVersion] = useState(0);
  const key = path ? `${path}?${JSON.stringify(query ?? {})}` : null;
  const firstFocus = useRef(true);

  // Abonnement à la requête : l'état n'est mis à jour que dans les callbacks de la promesse.
  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<{ data: T } & Record<string, unknown>>(path, { query })
      .then((res) => {
        if (!alive) return;
        setData((unwrap ? res.data : res) as T);
        setError(null);
      })
      .catch((e) => alive && setError(errorMessage(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [key, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (refreshOnFocus) setVersion((v) => v + 1);
    }, [refreshOnFocus]),
  );

  return { data, setData, error, loading, reload };
}
