/**
 * @page Écran 09 · Fiche source (partenaire) et ses contenus. Données : GET /api/sources/{id}.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { ActivityIndicator, Linking, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { ContentRow, SectionTitle, StatusChip } from '@/components/flow/bits';
import { ArrowUpRightIcon, BadgeCheckIcon, InfoIcon } from '@/components/flow/icons';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { themeFromApi } from '@/components/flow/themes';
import type { Content, Source } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** 09 · Fiche source */
export default function FicheSourceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: source, loading, error } = useApi<Source & { contents: Content[] }>(id ? `/sources/${id}` : null, { refreshOnFocus: false });

  if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!source) {
    return (
      <Screen header={<ScreenHeader back />}>
        <Note>{error ?? 'Source introuvable.'}</Note>
      </Screen>
    );
  }

  return (
    <Screen header={<ScreenHeader back />} contentClassName="gap-6">
      <View className="gap-4">
        <Avatar uri={source.logo_url} name={source.name} size={72} />
        <View className="gap-2">
          <View className="flex-row items-center gap-1.5">
            <Typography className="flex-shrink font-semibold text-[24px] tracking-[-0.5px] text-foreground">{source.name}</Typography>
            {source.selected_by_flow ? <BadgeCheckIcon size={18} solid color="accent" /> : null}
          </View>
          {source.selected_by_flow ? <StatusChip color="success">Source sélectionnée par Tik Tak</StatusChip> : null}
        </View>
        {source.description ? <Typography className="text-[15px] leading-[22px] text-muted">{source.description}</Typography> : null}
        <Typography className="text-[14px] text-muted">{`${source.contents.length} contenu${source.contents.length > 1 ? 's' : ''}`}</Typography>
        {source.website ? (
          <ActionButton variant="secondary" icon={ArrowUpRightIcon} onPress={() => Linking.openURL(source.website!)}>
            Site web
          </ActionButton>
        ) : null}
      </View>

      <View className="gap-2">
        <SectionTitle>Contenus</SectionTitle>
        {source.contents.map((c) => (
          <ContentRow
            key={c.id}
            title={c.title}
            meta={`${c.format_label} · ${c.duration} · ${c.audience_label}`}
            theme={themeFromApi(c.theme)}
            onPress={() => router.push({ pathname: '/flux/contenu', params: { id: c.id } })}
          />
        ))}
        {source.contents.length === 0 ? <Note>Aucun contenu disponible pour ton profil.</Note> : null}
      </View>

      <View className="flex-row gap-2.5">
        <InfoIcon size={16} color="muted" />
        <Typography className="flex-1 text-[13px] leading-[18px] text-muted">
          « Source sélectionnée par Tik Tak » est une sélection éditoriale, pas un label de certification.
        </Typography>
      </View>
    </Screen>
  );
}
