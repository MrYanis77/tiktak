/**
 * Les thèmes (catégories) de Tik Tak : libellé, icône et couleur.
 *
 * Fichier séparé de tokens.ts : les icônes importent tokens.ts (couleurs) ; si tokens.ts importait
 * à son tour les icônes, Metro signalait un cycle d'imports (« Require cycles are allowed… »).
 */
import { BankIcon, ChartIcon, HeartRateIcon, LeafIcon, MicrochipIcon, NewspaperIcon, PaletteIcon, PhysicsIcon, ThoughtIcon, type IconComponent } from './icons';
import type { ThemeId } from './tokens';

export type { ThemeId };

export type FlowTheme = {
  id: ThemeId;
  label: string;
  icon: IconComponent;
  /** Teinte moyenne, lisible sur fond clair comme sombre. */
  color: string;
};

/** Les 9 thèmes de Tik Tak. */
export const THEMES: FlowTheme[] = [
  { id: 'sciences', label: 'Sciences', icon: PhysicsIcon, color: '#139e8a' },
  { id: 'histoire', label: 'Histoire', icon: BankIcon, color: '#c07a2c' },
  { id: 'actus', label: 'Actus vérifiées', icon: NewspaperIcon, color: '#3b7dd8' },
  { id: 'tech', label: 'Tech', icon: MicrochipIcon, color: '#7c5cdb' },
  { id: 'philo', label: 'Philo', icon: ThoughtIcon, color: '#b15cc0' },
  { id: 'eco', label: 'Éco', icon: ChartIcon, color: '#a88a14' },
  { id: 'sante', label: 'Santé', icon: HeartRateIcon, color: '#df5459' },
  { id: 'nature', label: 'Nature', icon: LeafIcon, color: '#3f9d4e' },
  { id: 'art', label: 'Art', icon: PaletteIcon, color: '#cf4f8a' },
];

export const themeById = (id: ThemeId) => THEMES.find((t) => t.id === id)!;

/**
 * Thème reçu de l'API → thème d'affichage. Les catégories créées dans le back-office
 * (hors des 9 de départ) gardent leur libellé et leur couleur, avec une icône générique.
 */
export const themeFromApi = (t: { id: string; label: string; color: string } | null | undefined): FlowTheme | undefined =>
  t ? (THEMES.find((x) => x.id === t.id) ?? { id: t.id as ThemeId, label: t.label, color: t.color, icon: PhysicsIcon }) : undefined;
