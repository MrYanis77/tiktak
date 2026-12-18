/**
 * @page Écran 12 · Mes sauvegardes (« Gardées »). Données : GET /api/me/saved, DELETE /api/contents/{id}/save.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { ContentRow, FilterChip, IconBadge } from '@/components/flow/bits';
import { BookmarkIcon } from '@/components/flow/icons';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { themeFromApi } from '@/components/flow/themes';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** 12 · Mes sauvegardes */
export default function SauvegardesScreen() {
  const { data, setData, loading } = useApi<Content[]>('/me/saved');
  const [filter, setFilter] = useState<string | null>(null);
  const items = data ?? [];
  const themes = [...new Map(items.filter((i) => i.theme).map((i) => [i.theme!.id, i.theme!])).values()];
  const visible = items.filter((i) => !filter || i.theme?.id === filter);

  const unsave = async (id: string) => {
    setData(items.filter((i) => i.id !== id));
    await api(`/contents/${id}/save`, { method: 'DELETE' }).catch(() => {});
  };

  return (
    <Screen header={<ScreenHeader back title="Sauvegardes" />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-5" className="-mx-5">
        <FilterChip label={`Tout · ${items.length}`} active={!filter} onPress={() => setFilter(null)} />
        {themes.map((t) => (
          <FilterChip key={t.id} label={t.label} dot={themeFromApi(t)?.color} active={filter === t.id} onPress={() => setFilter(t.id)} />
        ))}
      </ScrollView>

      {loading && !data ? <ActivityIndicator /> : null}
      <View className="gap-1">
        {visible.map((item) => (
          <ContentRow
            key={item.id}
            title={item.title}
            meta={`${item.source?.name ?? item.author ?? item.format_label} · ${item.format_label} · ${item.duration}`}
            theme={themeFromApi(item.theme)}
            onPress={() => router.push({ pathname: '/flux/contenu', params: { id: item.id } })}
            trailing={
              <PressableFeedback accessibilityLabel="Retirer des sauvegardes" onPress={() => unsave(item.id)} className="size-10 items-center justify-center">
                <BookmarkIcon size={20} solid />
              </PressableFeedback>
            }
          />
        ))}
      </View>

      {data && visible.length === 0 && (
        <View className="items-center gap-3 py-10">
          <IconBadge icon={BookmarkIcon} size={56} />
          <Typography className="text-[15px] text-muted">Rien de sauvegardé ici pour l’instant.</Typography>
        </View>
      )}
    </Screen>
  );
}
