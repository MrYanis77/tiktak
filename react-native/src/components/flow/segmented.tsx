import { PressableFeedback, Tabs, Typography } from 'heroui-native';
import { View } from 'react-native';

import type { IconComponent } from './icons';

type Item<T extends string> = { value: T; label: string; icon?: IconComponent };

type SegmentedProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  items: Item<T>[];
};

/** Sélecteur à segments : piste gris clair, segment actif blanc. */
export function Segmented<T extends string>({ value, onChange, items }: SegmentedProps<T>) {
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)}>
      <Tabs.List className="w-full self-stretch rounded-xl bg-surface p-1">
        <Tabs.Indicator className="rounded-[9px] bg-segment shadow-sm" />
        {items.map((item) => (
          <Tabs.Trigger key={item.value} value={item.value} className="h-9 flex-1 rounded-[9px]">
            <Tabs.Label className={`font-medium text-[13px] ${item.value === value ? 'text-foreground' : 'text-muted'}`}>{item.label}</Tabs.Label>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}

/**
 * Onglets texte soulignés.
 * `onMedia` : textes blancs translucides pour une pose sur vidéo ; `stretch` : pleine largeur avec filet.
 */
export function UnderlineTabs<T extends string>({ value, onChange, items, onMedia, stretch }: SegmentedProps<T> & { onMedia?: boolean; stretch?: boolean }) {
  return (
    <View className={`flex-row ${stretch ? 'border-b border-border' : 'gap-5'}`}>
      {items.map((item) => {
        const active = item.value === value;
        const Icon = item.icon;
        const color = onMedia ? (active ? 'text-white' : 'text-white/60') : active ? 'text-foreground' : 'text-muted';
        return (
          <PressableFeedback
            key={item.value}
            onPress={() => onChange(item.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            className={`items-center ${stretch ? 'flex-1' : ''}`}>
            <View className="h-10 flex-row items-center gap-1.5">
              {Icon ? <Icon size={16} solid={active} color={active ? 'foreground' : 'muted'} /> : null}
              <Typography className={`font-semibold text-[15px] ${color}`}>{item.label}</Typography>
            </View>
            <View
              className={`h-[2px] rounded-full ${stretch ? 'w-full' : 'w-4'} ${
                active ? (onMedia ? 'bg-white' : 'bg-ink') : 'bg-transparent'
              }`}
            />
          </PressableFeedback>
        );
      })}
    </View>
  );
}
