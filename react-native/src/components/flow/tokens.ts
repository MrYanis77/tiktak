import { useUniwind } from 'uniwind';


/** Couleurs de Tik Tak pour le code (icônes, dégradés). Alignées sur src/global.css. */
export const palettes = {
  light: {
    background: '#ffffff',
    surface: '#f5f5f3',
    surfaceSecondary: '#ececea',
    border: '#e8e8e5',
    foreground: '#111111',
    muted: '#737373',
    placeholder: '#a3a3a3',
    accent: '#2453ff',
    ink: '#111111',
    inkForeground: '#ffffff',
    success: '#12a150',
    warning: '#d98a00',
    danger: '#e5484d',
    white: '#ffffff',
  },
  dark: {
    background: '#0e0e10',
    surface: '#18181b',
    surfaceSecondary: '#222226',
    border: '#26262b',
    foreground: '#f4f4f5',
    muted: '#9a9aa3',
    placeholder: '#6b6b73',
    accent: '#6d8bff',
    ink: '#f4f4f5',
    inkForeground: '#0e0e10',
    success: '#3fcf7f',
    warning: '#f0b23c',
    danger: '#ff6b6f',
    white: '#ffffff',
  },
} as const;

export type ColorName = keyof (typeof palettes)['light'];
export type Palette = Record<ColorName, string>;

/** Palette du thème courant (ou du thème local d'un <ScopedTheme>). */
export function useColors(): Palette {
  const { theme } = useUniwind();
  return theme === 'dark' ? palettes.dark : palettes.light;
}

/** Nom de couleur (`'muted'`, `'accent'`…) ou couleur brute (`'#fff'`) → couleur. */
export function useColor(color: ColorName | (string & {}) | undefined, fallback: ColorName = 'foreground') {
  const p = useColors();
  if (!color) return p[fallback];
  return color in p ? p[color as ColorName] : color;
}

/** Teinte translucide d'une couleur hexadécimale #rrggbb. */
export const tint = (hex: string, alpha = 0.12) =>
  `${hex}${Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0')}`;

export type ThemeId = 'sciences' | 'histoire' | 'actus' | 'tech' | 'philo' | 'eco' | 'sante' | 'nature' | 'art';

// Les thèmes (libellés, icônes, couleurs) sont dans themes.ts (évite un cycle d'imports avec icons.tsx).
