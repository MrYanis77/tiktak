import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { PlayIcon } from './icons';

import { useContentState } from '@/lib/content-state';
import { compact, type Content } from '@/lib/types';

const GAP = 3;

/** Vues à jour (cache partagé avec le flux et la fiche contenu). */
function ViewCount({ item }: { item: Content }) {
  const { views } = useContentState(item);
  return <Typography className="font-medium text-[11px] text-white">{compact(views)}</Typography>;
}

/** Grille régulière en trois colonnes, vignettes 3:4 avec nombre de vues. Un clic ouvre la fiche contenu. */
export function VideoGrid({ items, empty, onOpen }: { items: Content[]; empty?: string; onOpen?: (item: Content) => void }) {
  const [width, setWidth] = useState(0);
  const tile = width ? Math.floor((width - GAP * 2) / 3) : 0;

  if (items.length === 0 && empty) {
    return <Typography className="px-5 py-8 text-center text-[14px] text-muted">{empty}</Typography>;
  }

  return (
    <View className="flex-row flex-wrap" style={{ gap: GAP }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {tile > 0 &&
        items.map((item) => (
          <PressableFeedback
            key={item.id}
            accessibilityLabel={item.title}
            onPress={() => (onOpen ? onOpen(item) : router.push({ pathname: '/flux/contenu', params: { id: item.id } }))}
            className="overflow-hidden bg-surface"
            style={{ width: tile, height: Math.round((tile * 4) / 3) }}>
            {item.thumbnail_url ? <Image source={{ uri: item.thumbnail_url }} contentFit="cover" style={{ position: 'absolute', inset: 0 }} /> : null}
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.55)']} locations={[0.5, 1]} style={{ position: 'absolute', inset: 0 }} />
            <View className="absolute inset-x-2 bottom-1.5 gap-0.5">
              <Typography numberOfLines={2} className="font-medium text-[11px] leading-[14px] text-white">
                {item.title}
              </Typography>
              <View className="flex-row items-center gap-1">
                <PlayIcon size={9} solid color="white" />
                <ViewCount item={item} />
              </View>
            </View>
            {item.status !== 'published' ? (
              <View className="absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5">
                <Typography className="text-[10px] font-semibold text-white">{item.status_label}</Typography>
              </View>
            ) : null}
          </PressableFeedback>
        ))}
    </View>
  );
}
