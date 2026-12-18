/**
 * Client de l'API Laravel (routes/api.php).
 *
 * URL de base :
 *  - EXPO_PUBLIC_API_URL si elle est définie (serveur en ligne, ex. https://api.tiktak.app/api) ;
 *  - sinon, en développement, le serveur Metro lui-même : metro.config.js relaie /api vers
 *    Laravel (http://127.0.0.1:8000). Ça marche en local, sur le réseau et via `expo start --tunnel`.
 *
 * Aucune clé secrète ici : la clé YouTube reste sur le serveur.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

function defaultBaseUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  if (Platform.OS === 'web') return `${globalThis.location?.origin ?? 'http://localhost:8081'}/api`;
  // Adresse de Metro vue par le téléphone (IP du PC ou domaine du tunnel Expo).
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.linkingUri?.replace(/^exps?:\/\//, '').split('/')[0];
  if (!hostUri) return 'http://localhost:8081/api';
  const tunnel = /\.exp\.direct|ngrok/.test(hostUri);
  return `${tunnel ? 'https' : 'http'}://${hostUri.replace(/:443$|:80$/, '')}/api`;
}

export const API_URL = defaultBaseUrl();

/**
 * Les URL de médias (/storage/…) renvoyées par Laravel contiennent APP_URL (http://localhost:8000),
 * injoignable depuis un téléphone : on les réécrit vers l'adresse de l'API (relayée par Metro).
 */
const LARAVEL_URL = (process.env.EXPO_PUBLIC_LARAVEL_URL ?? 'http://localhost:8000').replace(/\/$/, '');
const API_ORIGIN = API_URL.replace(/\/api$/, '');

/** Page de connexion du back-office, servie à la même adresse que l'API (relais Metro en développement). */
export const BACK_OFFICE_LOGIN_URL = `${API_ORIGIN}/admin/login`;

function rewriteMedia(text: string) {
  if (API_ORIGIN === LARAVEL_URL) return text;
  const escaped = (s: string) => s.replace(/\//g, '\\/');
  return text.split(`${LARAVEL_URL}/storage/`).join(`${API_ORIGIN}/storage/`).split(escaped(`${LARAVEL_URL}/storage/`)).join(escaped(`${API_ORIGIN}/storage/`));
}

/** Erreur renvoyée par l'API, avec les messages de validation par champ. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors: Record<string, string[]> = {},
    public code?: string,
  ) {
    super(message);
  }

  /** Premier message d'erreur d'un champ. */
  field(name: string) {
    return this.errors[name]?.[0];
  }
}

let currentToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

/** Jeton envoyé dans l'en-tête Authorization (géré par la session). */
export function setApiToken(token: string | null) {
  currentToken = token;
}

/** Appelé quand l'API répond 401 (jeton expiré ou révoqué). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Query = Record<string, string | number | boolean | null | undefined>;

export async function api<T = unknown>(path: string, options: { method?: Method; body?: unknown; query?: Query; raw?: boolean } = {}): Promise<T> {
  const { method = 'GET', body, query } = options;
  const qs = query
    ? '?' +
      Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (currentToken) headers.Authorization = `Bearer ${currentToken}`;

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}${qs}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(`Impossible de joindre le serveur Tik Tak. Vérifie ta connexion.${__DEV__ ? ` (${API_URL})` : ''}`, 0);
  }

  if (options.raw) {
    if (!response.ok) throw new ApiError('Le téléchargement a échoué.', response.status);
    return (await response.text()) as T;
  }

  const json = await response
    .text()
    .then((t) => JSON.parse(rewriteMedia(t)))
    .catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && currentToken) onUnauthorized?.();
    const message =
      json.message && !/^The given data/.test(json.message)
        ? json.message
        : response.status === 429
          ? 'Trop de tentatives. Patiente une minute.'
          : 'Une erreur est survenue.';
    throw new ApiError(message, response.status, json.errors ?? {}, json.code);
  }

  return json as T;
}

/** Raccourci pour les réponses { data: … }. */
export async function apiData<T>(path: string, options?: Parameters<typeof api>[1]): Promise<T> {
  return (await api<{ data: T }>(path, options)).data;
}

/** Message lisible pour une erreur quelconque. */
export function errorMessage(e: unknown) {
  return e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : 'Une erreur est survenue.';
}
