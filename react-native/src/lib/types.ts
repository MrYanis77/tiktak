/** Types des réponses de l'API Laravel (app/Http/Resources). */
import type { ThemeId } from '@/components/flow/tokens';

export type Theme = { id: ThemeId; label: string; color: string; icon: string | null; description: string | null };

export type PublicUser = {
  id: number;
  pseudo: string;
  bio: string | null;
  avatar_url: string | null;
  is_teen: boolean;
  followers_count?: number;
  following_count?: number;
  contents_count?: number;
  is_following?: boolean;
};

export type Source = { id: string; name: string; description: string | null; website: string | null; logo_url: string | null; selected_by_flow: boolean };

export type Content = {
  id: string;
  title: string;
  summary: string | null;
  body?: string | null;
  format: 'video' | 'article';
  format_label: string;
  provider: 'youtube' | 'upload' | 'none';
  youtube_id: string | null;
  video_url: string | null;
  embed_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number;
  duration: string;
  /** Format court (vidéo de 3 minutes maximum). */
  is_short: boolean;
  audience: 'all' | '13' | '18';
  audience_label: string;
  status: 'pending' | 'published' | 'rejected' | 'hidden';
  status_label: string;
  rejection_reason?: string | null;
  author: string | null;
  origin?: 'user' | 'import' | 'admin';
  /** Vidéo importée ou publiée par l'équipe : la source affichée est « Admin ». */
  by_admin?: boolean;
  /** Vidéo de l'équipe : le compte est-il abonné à « Admin » ? */
  team_followed?: boolean;
  theme: Theme | null;
  source: Source | null;
  creator: PublicUser | null;
  cited_sources: { label: string; url?: string | null }[];
  comments_enabled: boolean;
  has_quiz?: boolean;
  quiz_points?: number | null;
  stats: { views: number; likes: number; saves: number; shares: number; comments: number };
  liked?: boolean;
  saved?: boolean;
  published_at: string | null;
};

export type ContentDetail = Content & { recommended: Content[]; quota_reached?: boolean };

export type Me = {
  id: number;
  pseudo: string;
  name: string | null;
  email: string;
  birthdate: string | null;
  age: number | null;
  role: 'adult' | 'teen';
  profile: string;
  status: string;
  bio: string | null;
  avatar_url: string | null;
  points: number;
  streak_days: number;
  leaderboard_opt_in: boolean;
  appearance: 'clair' | 'sombre' | 'system';
  daily_limit_min: number;
  reminder_before_min: number;
  /** Nombre de vidéos par jour avant la fin du digest. */
  daily_video_quota: number;
  max_video_quota: number;
  allow_messages: boolean;
  /** Abonné à « Admin » (vidéos de l'équipe Tik Tak). */
  follows_team?: boolean;
  can_create: boolean;
  can_have_children: boolean;
  themes?: ThemeId[];
};

export type ChildProfile = {
  id: number;
  name: string;
  age: number;
  points: number;
  limit_min: number;
  used_min: number;
  has_exit_code: boolean;
  themes?: ThemeId[];
  allowed_contents?: { id: string; title: string }[];
  blocked_contents?: { id: string; title: string }[];
};

export type ScreenTime = { used_min: number; limit_min: number; reminder_before_min: number };

export type Paginated<T> = { data: T[]; meta: { page: number; last_page: number; total: number } };

/** Couleur du statut d'une création (publiée, en relecture, refusée, masquée). */
export function statusColor(status: Content['status']) {
  return status === 'published' ? 'success' : status === 'rejected' || status === 'hidden' ? 'danger' : 'warning';
}

/** Nom affiché pour l'auteur d'un contenu : « Admin » pour les vidéos importées par l'équipe. */
export function contentAuthor(c: Pick<Content, 'by_admin' | 'creator' | 'source' | 'author'>) {
  if (c.by_admin) return 'Admin';
  return c.creator?.pseudo ?? c.source?.name ?? c.author ?? 'Tik Tak';
}

/** Règles du mot de passe (recommandation CNIL, vérifiées aussi par le serveur). */
export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: '12 caractères minimum', test: (p) => p.length >= 12 },
  { label: 'Une majuscule', test: (p) => /\p{Lu}/u.test(p) },
  { label: 'Une minuscule', test: (p) => /\p{Ll}/u.test(p) },
  { label: 'Un chiffre', test: (p) => /\p{N}/u.test(p) },
  { label: 'Un caractère spécial (!?@#…)', test: (p) => /[\p{P}\p{S}\p{Z}]/u.test(p) },
];

export const isStrongPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p));

/** Nombre compact « 1,2K ». */
export function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',').replace(',0', '')}K`;
  return String(n);
}
