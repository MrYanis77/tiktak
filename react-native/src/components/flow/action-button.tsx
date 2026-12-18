import { Button } from 'heroui-native';
import type { ReactNode } from 'react';

import type { IconComponent } from './icons';
import { useColors, type ColorName } from './tokens';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

type ActionButtonProps = {
  children: ReactNode;
  onPress?: () => void;
  /**
   * primary : encre (noir en clair, blanc en sombre) — l'action principale, une par écran.
   * secondary : gris clair. outline : filet. danger : rouge. ghost : texte seul.
   */
  variant?: Variant;
  /** Conservé pour compatibilité. */
  ink?: boolean;
  isDisabled?: boolean;
  className?: string;
  /** Icône à gauche du libellé. */
  icon?: IconComponent;
  /** Hauteur réduite (40 px). */
  compact?: boolean;
  /** Libellé lu par les lecteurs d'écran quand le texte visible ne suffit pas. */
  accessibilityLabel?: string;
};

const ROOT: Record<Variant, string> = {
  primary: 'bg-ink',
  secondary: 'bg-surface',
  outline: 'bg-transparent border border-border',
  danger: 'bg-danger-soft',
  ghost: 'bg-transparent',
};

const LABEL: Record<Variant, string> = {
  primary: 'text-ink-foreground',
  secondary: 'text-foreground',
  outline: 'text-foreground',
  danger: 'text-danger',
  ghost: 'text-muted',
};

const ICON: Record<Variant, ColorName> = {
  primary: 'inkForeground',
  secondary: 'foreground',
  outline: 'foreground',
  danger: 'danger',
  ghost: 'muted',
};

/** Bouton d'action : 50 px, coins 14 px. */
export function ActionButton({ children, onPress, variant = 'primary', isDisabled, className, icon: Icon, compact, accessibilityLabel }: ActionButtonProps) {
  // L'encre passe par la palette JS : elle suit aussi un thème local (<ScopedTheme>, Flux).
  const c = useColors();
  const primary = variant === 'primary';
  return (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      onPress={onPress}
      isDisabled={isDisabled}
      accessibilityLabel={accessibilityLabel}
      style={primary ? { backgroundColor: c.ink } : undefined}
      className={`${compact ? 'h-10 rounded-xl px-4' : 'h-[50px] rounded-[14px] px-5'} ${ROOT[variant]} ${className ?? ''}`}>
      {Icon ? <Icon size={compact ? 15 : 17} color={ICON[variant]} /> : null}
      <Button.Label
        style={primary ? { color: c.inkForeground } : undefined}
        className={`font-semibold ${compact ? 'text-[13px]' : 'text-[15px]'} ${LABEL[variant]}`}>
        {children}
      </Button.Label>
    </Button>
  );
}
