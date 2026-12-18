import { Typography } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { IconBadge } from './bits';
import { CheckCircleIcon, InfoIcon, WarningIcon, type IconComponent } from './icons';
import type { ColorName } from './tokens';

const TONES: Record<'teal' | 'accent' | 'danger', { color: ColorName; icon: IconComponent }> = {
  teal: { color: 'success', icon: CheckCircleIcon },
  accent: { color: 'accent', icon: InfoIcon },
  danger: { color: 'danger', icon: WarningIcon },
};

type ResultCardProps = {
  title: string;
  tone?: keyof typeof TONES;
  /** Fond rouge pâle (écran « Avant de partir »). */
  danger?: boolean;
  icon?: IconComponent;
  children?: ReactNode;
  className?: string;
};

/** Carte de message (confirmation, erreur, information). */
export function ResultCard({ title, tone = 'teal', danger, icon, children, className }: ResultCardProps) {
  const t = TONES[tone];
  return (
    <View className={`gap-2.5 rounded-[18px] p-4 ${danger ? 'bg-danger-soft' : 'bg-surface'} ${className ?? ''}`}>
      <View className="flex-row items-center gap-3">
        <IconBadge icon={icon ?? t.icon} color={t.color} size={34} />
        <Typography className="flex-1 font-semibold text-[16px] leading-[21px] text-foreground">{title}</Typography>
      </View>
      {children}
    </View>
  );
}

/** Grand visuel centré des écrans d'état (fin, pause, erreur, succès). */
export function Hero({ icon, color = 'foreground', title, children }: { icon: IconComponent; color?: ColorName | (string & {}); title: string; children?: ReactNode }) {
  return (
    <View className="items-center gap-3 px-2 py-8">
      <IconBadge icon={icon} color={color} size={72} />
      <Typography className="mt-2 text-center font-semibold text-[22px] leading-[28px] tracking-[-0.5px] text-foreground">{title}</Typography>
      {typeof children === 'string' ? (
        <Typography className="text-center text-[15px] leading-[22px] text-muted">{children}</Typography>
      ) : (
        children
      )}
    </View>
  );
}

/** Paragraphe gris des cartes. */
export function CardText({ children, className }: { children: ReactNode; className?: string }) {
  return <Typography className={`text-[14px] leading-[20px] text-muted ${className ?? ''}`}>{children}</Typography>;
}

/** Petite note grise (bas d'écran). */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return <Typography className={`text-[13px] leading-[18px] text-muted ${className ?? ''}`}>{children}</Typography>;
}

/** Texte d'introduction sous l'en-tête. */
export function Lead({ children }: { children: ReactNode }) {
  return <Typography className="text-[15px] leading-[22px] text-muted">{children}</Typography>;
}
