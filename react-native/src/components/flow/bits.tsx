import { PressableFeedback, Typography } from 'heroui-native';
import { Children, type ReactNode } from 'react';
import { View } from 'react-native';

import { CheckIcon, ChevronRightIcon, type IconComponent } from './icons';
import { tint, useColor, type ColorName } from './tokens';
import { type FlowTheme } from './themes';

type Tone = ColorName | (string & {});

/** Titre de section avec action facultative à droite (« Tout voir »). */
export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Typography className="flex-1 font-semibold text-[17px] leading-[22px] tracking-[-0.3px] text-foreground">{children}</Typography>
      {action ? (
        <Typography onPress={onAction} className="font-medium text-[14px] text-muted">
          {action}
        </Typography>
      ) : null}
    </View>
  );
}

/** Petite étiquette teintée (statut, format…). */
export function StatusChip({ children, color = 'accent', className }: { children: string; color?: Tone; className?: string }) {
  const c = useColor(color);
  return (
    <View className={`self-start rounded-md px-2 py-1 ${className ?? ''}`} style={{ backgroundColor: tint(c, 0.12) }}>
      <Typography className="font-semibold text-[11px]" style={{ color: c }}>
        {children}
      </Typography>
    </View>
  );
}

/** Thème : point de couleur + libellé, sur fond gris clair. */
export function ThemeChip({ theme, size = 'md' }: { theme: FlowTheme; size?: 'sm' | 'md' }) {
  return (
    <View className={`flex-row items-center self-start rounded-full bg-surface ${size === 'sm' ? 'h-6 gap-1.5 px-2.5' : 'h-7 gap-1.5 px-3'}`}>
      <View className="size-1.5 rounded-full" style={{ backgroundColor: theme.color }} />
      <Typography className={`font-medium text-foreground ${size === 'sm' ? 'text-[11px]' : 'text-[12px]'}`}>{theme.label}</Typography>
    </View>
  );
}

/** Pastille ronde d'icône, teintée de la couleur donnée. */
export function IconBadge({ icon: Icon, color = 'foreground', size = 40, solid }: { icon: IconComponent; color?: Tone; size?: number; solid?: boolean }) {
  const c = useColor(color);
  return (
    <View
      className="items-center justify-center rounded-full"
      style={{ width: size, height: size, backgroundColor: solid ? c : tint(c, color === 'foreground' ? 0.06 : 0.12) }}>
      <Icon size={Math.round(size * 0.45)} color={solid ? 'background' : c} />
    </View>
  );
}

/** Barre de progression fine. */
export function ProgressTrack({ value, color = 'accent', className }: { value: number; color?: Tone; className?: string }) {
  const c = useColor(color);
  return (
    <View className={`h-1 w-full overflow-hidden rounded-full bg-surface-secondary ${className ?? ''}`}>
      <View className="h-1 rounded-full" style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, backgroundColor: c }} />
    </View>
  );
}

/** Carte : fond gris clair, coins 18 px, sans bordure. */
export function InfoCard({
  title,
  icon,
  iconColor,
  children,
  className,
}: {
  title?: string;
  icon?: IconComponent;
  iconColor?: Tone;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <View className={`gap-2.5 rounded-[18px] bg-surface p-4 ${className ?? ''}`}>
      {title || icon ? (
        <View className="flex-row items-center gap-3">
          {icon ? <IconBadge icon={icon} color={iconColor} size={34} /> : null}
          {title ? <Typography className="flex-1 font-semibold text-[15px] leading-[20px] text-foreground">{title}</Typography> : null}
        </View>
      ) : null}
      {typeof children === 'string' ? <Typography className="text-[14px] leading-[20px] text-muted">{children}</Typography> : children}
    </View>
  );
}

/** Chiffre clé (valeur + libellé). */
export function StatTile({ value, label, color }: { value: string; label: string; color?: Tone }) {
  const c = useColor(color);
  return (
    <View className="flex-1 gap-0.5 rounded-2xl bg-surface px-3.5 py-3">
      <Typography className="font-semibold text-[20px] leading-[25px] tracking-[-0.4px]" style={{ color: c }}>
        {value}
      </Typography>
      <Typography className="text-[12px] leading-[16px] text-muted">{label}</Typography>
    </View>
  );
}

type ContentRowProps = {
  title: string;
  meta: string;
  theme?: FlowTheme;
  icon?: IconComponent;
  iconColor?: Tone;
  onPress?: () => void;
  /** Remplace le chevron de droite. */
  trailing?: ReactNode;
};

/** Ligne de contenu : vignette teintée + titre + méta. */
export function ContentRow({ title, meta, theme, icon, iconColor, onPress, trailing }: ContentRowProps) {
  const Icon = theme?.icon ?? icon;
  const c = useColor(theme?.color ?? iconColor ?? 'accent');
  return (
    <PressableFeedback onPress={onPress} className="flex-row items-center gap-3.5 py-1.5">
      {Icon ? (
        <View className="size-[52px] items-center justify-center rounded-[14px]" style={{ backgroundColor: tint(c, 0.12) }}>
          <Icon size={22} color={c} />
        </View>
      ) : null}
      <View className="flex-1 gap-0.5">
        <Typography numberOfLines={2} className="font-medium text-[15px] leading-[20px] text-foreground">
          {title}
        </Typography>
        <Typography className="text-[13px] leading-[18px] text-muted">{meta}</Typography>
      </View>
      {trailing ?? <ChevronRightIcon size={18} color="muted" />}
    </PressableFeedback>
  );
}

/** Ligne de réglage : icône + libellé + description + élément à droite. */
export function SettingRow({
  title,
  description,
  icon: Icon,
  iconColor = 'foreground',
  trailing,
  onPress,
  danger,
}: {
  title: string;
  description?: string;
  icon?: IconComponent;
  iconColor?: Tone;
  trailing?: ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <PressableFeedback onPress={onPress} isDisabled={!onPress} className="min-h-[56px] flex-row items-center gap-3.5 py-3">
      {Icon ? <Icon size={20} color={danger ? 'danger' : iconColor} /> : null}
      <View className="flex-1 gap-0.5">
        <Typography className={`font-medium text-[15px] leading-[20px] ${danger ? 'text-danger' : 'text-foreground'}`}>{title}</Typography>
        {description ? <Typography className="text-[13px] leading-[18px] text-muted">{description}</Typography> : null}
      </View>
      {trailing ?? (onPress ? <ChevronRightIcon size={18} color="muted" /> : null)}
    </PressableFeedback>
  );
}

/** Groupe de lignes sur fond gris clair, séparées par un filet. */
export function RowGroup({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View className="rounded-[18px] bg-surface px-4">
      {items.map((child, i) => (
        <View key={i} className={i > 0 ? 'border-t border-border' : ''}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** Option sélectionnable : rond (choix unique) ou case (choix multiple) à droite. */
export function ChoiceRow({
  label,
  description,
  selected,
  onPress,
  multiple,
}: {
  label: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  multiple?: boolean;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: selected }}
      className={`min-h-[56px] flex-row items-center gap-3 rounded-[14px] border-[1.5px] bg-surface px-4 py-3 ${
        selected ? 'border-ink' : 'border-transparent'
      }`}>
      <View className="flex-1 gap-0.5">
        <Typography className="font-medium text-[15px] leading-[20px] text-foreground">{label}</Typography>
        {description ? <Typography className="text-[13px] leading-[18px] text-muted">{description}</Typography> : null}
      </View>
      <View
        className={`size-[22px] items-center justify-center ${multiple ? 'rounded-md' : 'rounded-full'} ${
          selected ? 'bg-ink' : 'border-[1.5px] border-surface-tertiary bg-background'
        }`}>
        {selected ? <CheckIcon size={12} color="inkForeground" /> : null}
      </View>
    </PressableFeedback>
  );
}

/** Puce de filtre : encre si active, gris clair sinon. */
export function FilterChip({
  label,
  active,
  onPress,
  icon: Icon,
  dot,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: IconComponent;
  /** Petit point de couleur devant le libellé. */
  dot?: string;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityState={{ selected: active }}
      className={`h-9 flex-row items-center gap-1.5 rounded-full px-3.5 ${active ? 'bg-ink' : 'bg-surface'}`}>
      {Icon ? <Icon size={14} color={active ? 'inkForeground' : 'foreground'} /> : null}
      {dot && !active ? <View className="size-1.5 rounded-full" style={{ backgroundColor: dot }} /> : null}
      <Typography className={`font-medium text-[13px] ${active ? 'text-ink-foreground' : 'text-foreground'}`}>{label}</Typography>
    </PressableFeedback>
  );
}
