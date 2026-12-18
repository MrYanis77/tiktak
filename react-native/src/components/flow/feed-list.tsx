import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { ScopedTheme } from 'uniwind';

import { FeedItem } from './feed-item';
import { useTabBarHeight } from './tab-bar';

import type { Content } from '@/lib/types';

type FeedListProps = {
  items: Content[];
  /** Change quand la liste est remplacée (autre onglet, rechargement) : retour au premier short. */
  listKey: string;
  /** Page affichée quand la liste est vide (chargement, erreur, digest terminé). */
  empty: (height: number) => ReactElement;
  /** Page affichée après le dernier short. */
  footer?: (height: number) => ReactElement;
  /** Éléments posés par-dessus le flux (onglets, recherche…). */
  overlay?: ReactNode;
  /** Profil enfant : actions sociales masquées. */
  child?: boolean;
};

/**
 * Flux vertical plein écran (toujours en thème sombre), commun aux comptes et aux profils enfants :
 * un short par page, seul le short affiché joue, rien ne joue quand on quitte l'onglet.
 */
export function FeedList({ items, listKey, empty, footer, overlay, child }: FeedListProps) {
  const window = useWindowDimensions();
  const tabBar = useTabBarHeight();

  // Hauteur réelle de la zone du flux (sur Android elle diffère de la hauteur de la fenêtre) :
  // chaque short fait exactement cette hauteur, sinon le défilement « page par page » se décale.
  const [measured, setMeasured] = useState(0);
  const height = measured || window.height;

  const [active, setActive] = useState({ key: listKey, index: 0 });
  const activeIndex = active.key === listKey ? active.index : 0;
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.y / height);
    if (index !== activeIndex) setActive({ key: listKey, index });
  };

  return (
    <ScopedTheme theme="dark">
      <View className="flex-1 bg-black" onLayout={(e) => setMeasured(Math.round(e.nativeEvent.layout.height))}>
        <FlatList
          key={`${listKey}-${height}`}
          data={items}
          keyExtractor={(v) => v.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={height}
          snapToAlignment="start"
          disableIntervalMomentum
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          onScroll={onScroll}
          scrollEventThrottle={32}
          ListEmptyComponent={empty(height)}
          windowSize={3}
          renderItem={({ item, index }) => <FeedItem content={item} height={height} bottomInset={tabBar} active={focused && index === activeIndex} child={child} />}
          ListFooterComponent={items.length > 0 && footer ? footer(height) : undefined}
        />
        {overlay}
      </View>
    </ScopedTheme>
  );
}
