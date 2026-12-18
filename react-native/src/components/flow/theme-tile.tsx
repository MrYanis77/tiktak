import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { CheckIcon } from './icons';
import type { FlowTheme } from './themes';

type ThemeTileProps = {
  theme: FlowTheme;
  selected?: boolean;
  onPress?: () => void;
};

/** Tuile de thème : icône colorée, libellé, coche si choisie (contour encre). */
export function ThemeTile({ theme, selected, onPress }: ThemeTileProps) {
  const Icon = theme.icon;
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityLabel={theme.label}
      accessibilityState={{ checked: !!selected }}
      className={`h-[96px] flex-1 justify-between rounded-[18px] border-[1.5px] bg-surface p-3 ${selected ? 'border-ink' : 'border-transparent'}`}>
      <View className="flex-row items-start justify-between">
        <Icon size={22} color={theme.color} />
        {selected ? (
          <View className="size-5 items-center justify-center rounded-full bg-ink">
            <CheckIcon size={10} color="inkForeground" />
          </View>
        ) : null}
      </View>
      <Typography numberOfLines={2} className="font-medium text-[13px] leading-[16px] text-foreground">
        {theme.label}
      </Typography>
    </PressableFeedback>
  );
}

const GAP = 8;

/** Nombre de colonnes selon la largeur disponible : 2 sur petit téléphone, 3 sur téléphone, 4+ sur tablette. */
export function gridColumns(width: number, minTile = 104) {
  return Math.max(2, Math.min(5, Math.floor((width + GAP) / (minTile + GAP))));
}

/**
 * Tableau de thèmes : grille régulière qui occupe toute la largeur, sans débordement ni tuile coupée.
 * `renderItem` reçoit chaque élément ; les cases de la dernière ligne gardent la même largeur.
 */
export function ResponsiveGrid<T>({ items, renderItem, minTile, keyOf }: { items: T[]; renderItem: (item: T) => React.ReactNode; minTile?: number; keyOf: (item: T) => string }) {
  const [width, setWidth] = useState(0);
  const columns = gridColumns(width, minTile);
  const tile = width ? (width - GAP * (columns - 1)) / columns : 0;

  return (
    <View className="flex-row flex-wrap" style={{ gap: GAP }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tile > 0 &&
        items.map((item) => (
          <View key={keyOf(item)} style={{ width: tile }} className="flex-row">
            {renderItem(item)}
          </View>
        ))}
    </View>
  );
}

/** Tableau de tuiles de thèmes sélectionnables (inscription, paramètres). */
export function ThemeGrid({ themes, selected, onToggle }: { themes: FlowTheme[]; selected: string[]; onToggle: (id: FlowTheme['id']) => void }) {
  return (
    <ResponsiveGrid
      items={themes}
      keyOf={(t) => t.id}
      renderItem={(t) => <ThemeTile theme={t} selected={selected.includes(t.id)} onPress={() => onToggle(t.id)} />}
    />
  );
}
