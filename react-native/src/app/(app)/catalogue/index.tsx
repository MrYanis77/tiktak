/**
 * @page Écran 08 · Explorer : recherche, tableau des thèmes, créateurs, tendances et résultats.
 * Données : GET /api/catalogue?q=…&theme=… (un profil enfant ne voit que ce que son parent autorise).
 */
import { router } from 'expo-router';
import { Input, PressableFeedback, TextField, Typography } from 'heroui-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { Avatar } from '@/components/flow/avatar';
import { FilterChip, SectionTitle } from '@/components/flow/bits';
import { SearchIcon } from '@/components/flow/icons';
import { ResponsiveGrid } from '@/components/flow/theme-tile';
import { SafeAreaView } from '@/components/flow/screen';
import { ScreenTitle } from '@/components/flow/screen-header';
import { tint } from '@/components/flow/tokens';
import { themeFromApi } from '@/components/flow/themes';
import { VideoGrid } from '@/components/flow/video-grid';
import { useSession } from '@/lib/session';
import type { Content, PublicUser, Theme } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Catalogue = { suggestions: string[]; themes: Theme[]; results: Content[]; trending: boolean };

/** 08 · Explorer — recherche, thèmes, créateurs, tendances. */
export default function CatalogueScreen() {
  const { status } = useSession();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [theme, setTheme] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const { data, loading, error } = useApi<Catalogue>('/catalogue', { query: { q: debounced, theme } });

  // Créateurs présents dans les résultats (comptes uniquement, pas en profil enfant).
  const creators: PublicUser[] =
    status === 'account' ? [...new Map((data?.results ?? []).filter((c) => c.creator).map((c) => [c.creator!.id, c.creator!])).values()].slice(0, 10) : [];

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-7 pb-32 pt-4" keyboardShouldPersistTaps="handled">
        <View className="gap-4 px-5">
          <ScreenTitle>Explorer</ScreenTitle>
          <TextField>
            <View className="h-12 flex-row items-center gap-2.5 rounded-[14px] bg-surface px-4">
              <SearchIcon size={18} color="muted" />
              <Input
                value={query}
                onChangeText={setQuery}
                placeholder="Un sujet, une source, un créateur"
                accessibilityLabel="Rechercher un sujet, une source ou un créateur"
                returnKeyType="search"
                placeholderTextColorClassName="accent-field-placeholder"
                className="min-h-0 flex-1 border-0 bg-transparent px-0 text-[15px] text-foreground shadow-none"
              />
            </View>
          </TextField>
        </View>

        {/* Filtres : renvoyés à la ligne sur toute la largeur (pas de défilement horizontal). */}
        {theme || debounced ? (
          <View className="flex-row flex-wrap gap-2 px-5">
            <FilterChip label="Tout" active={theme === null} onPress={() => setTheme(null)} />
            {(data?.themes ?? []).map((t) => (
              <FilterChip key={t.id} label={t.label} dot={themeFromApi(t)?.color} active={theme === t.id} onPress={() => setTheme(theme === t.id ? null : t.id)} />
            ))}
          </View>
        ) : null}

        {creators.length > 0 && (
          <View className="gap-3">
            <View className="px-5">
              <SectionTitle>Créateurs</SectionTitle>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-5 px-5">
              {creators.map((c) => (
                <PressableFeedback key={c.id} onPress={() => router.push({ pathname: '/catalogue/createur', params: { id: String(c.id) } })} className="w-[80px] items-center gap-2">
                  <Avatar uri={c.avatar_url} name={c.pseudo} size={64} />
                  <Typography numberOfLines={1} className="font-medium text-[12px] text-foreground">
                    {c.pseudo}
                  </Typography>
                </PressableFeedback>
              ))}
            </ScrollView>
          </View>
        )}

        {!theme && !debounced && (
          <View className="gap-3 px-5">
            <SectionTitle>Parcourir les thèmes</SectionTitle>
            {/* Tableau sur toute la largeur : 2 colonnes sur téléphone, plus sur tablette. */}
            <ResponsiveGrid
              items={data?.themes ?? []}
              minTile={150}
              keyOf={(t) => t.id}
              renderItem={(t) => {
                const ft = themeFromApi(t)!;
                const Icon = ft.icon;
                return (
                  <PressableFeedback
                    onPress={() => setTheme(t.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Thème ${t.label}${t.description ? `, ${t.description}` : ''}`}
                    className="min-h-[112px] flex-1 justify-between gap-2 rounded-[16px] p-3.5"
                    style={{ backgroundColor: tint(ft.color, 0.1) }}>
                    <View className="size-9 items-center justify-center rounded-full" style={{ backgroundColor: tint(ft.color, 0.16) }}>
                      <Icon size={18} color={ft.color} />
                    </View>
                    <View className="gap-0.5">
                      <Typography numberOfLines={1} className="font-semibold text-[15px] text-foreground">
                        {t.label}
                      </Typography>
                      {t.description ? (
                        <Typography numberOfLines={2} className="text-[12px] leading-[16px] text-muted">
                          {t.description}
                        </Typography>
                      ) : null}
                    </View>
                  </PressableFeedback>
                );
              }}
            />
          </View>
        )}

        <View className="gap-3">
          <View className="px-5">
            <SectionTitle>{data?.trending ? 'Tendances' : `Résultats${data ? ` · ${data.results.length}` : ''}`}</SectionTitle>
          </View>
          {loading && !data ? <ActivityIndicator /> : null}
          {error ? <Typography className="px-5 text-[14px] text-danger">{error}</Typography> : null}
          <VideoGrid items={data?.results ?? []} empty={data ? 'Aucun contenu ne correspond.' : undefined} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
