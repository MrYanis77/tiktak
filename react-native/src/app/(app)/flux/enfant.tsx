/**
 * @page Écran 32 · Flux d’un profil enfant : même présentation, sans j’aime, commentaires, partage ni abonnement.
 * Données : GET /api/child-session/feed (jeton limité « child:{id} »).
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/flow/action-button';
import { IconBadge, ProgressTrack } from '@/components/flow/bits';
import { FeedList } from '@/components/flow/feed-list';
import { EyeIcon, MoonIcon, SparklesIcon } from '@/components/flow/icons';
import { useTabBarHeight } from '@/components/flow/tab-bar';
import { useSession } from '@/lib/session';
import type { ChildProfile, Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type ChildFeed = { child: ChildProfile; limit_reached: boolean; items: Content[] };

function Panel({ height, children }: { height: number; children: React.ReactNode }) {
  const tabBar = useTabBarHeight();
  return (
    <View style={{ height, paddingBottom: tabBar }} className="items-center justify-center gap-2 bg-background px-8">
      {children}
    </View>
  );
}

/**
 * 32 · Flux enfant : même flux vertical plein écran que les comptes majeurs et mineurs,
 * sans messages, commentaires, partages ni abonnements. Uniquement des contenus « Tous publics »
 * des thèmes choisis par le parent.
 */
export default function FluxEnfantScreen() {
  const insets = useSafeAreaInsets();
  const { child: sessionChild } = useSession();
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const { data, loading, error, reload } = useApi<ChildFeed>('/child-session/feed', { query: { seed }, refreshOnFocus: false });
  const child = data?.child ?? sessionChild;
  const items = data && !data.limit_reached ? data.items : [];

  const empty = (height: number) => (
    <Panel height={height}>
      {loading ? (
        <ActivityIndicator />
      ) : data?.limit_reached ? (
        <>
          <IconBadge icon={MoonIcon} size={72} />
          <Typography accessibilityRole="header" className="mt-3 text-center font-semibold text-[22px] text-foreground">
            La pause du jour
          </Typography>
          <Typography className="text-center text-[15px] leading-[22px] text-muted">Tu as fait le plein de découvertes. À demain pour de nouvelles vidéos !</Typography>
        </>
      ) : (
        <>
          <Typography className="text-center text-[15px] leading-[22px] text-muted">{error ?? 'Pas encore de vidéo : demande à ton parent de choisir tes thèmes.'}</Typography>
          {error ? (
            <ActionButton variant="secondary" onPress={reload}>
              Réessayer
            </ActionButton>
          ) : null}
        </>
      )}
    </Panel>
  );

  const footer = (height: number) => (
    <Panel height={height}>
      <IconBadge icon={SparklesIcon} size={72} />
      <Typography accessibilityRole="header" className="mt-3 text-center font-semibold text-[22px] text-foreground">
        C’est tout pour aujourd’hui
      </Typography>
      <Typography className="mb-2 text-center text-[15px] leading-[22px] text-muted">Tes points rejoignent ceux de ta famille. Ton prénom n’apparaît pas dans le classement.</Typography>
      <ActionButton variant="secondary" className="self-stretch" onPress={() => router.push('/profil/sortie-code')}>
        Quitter le profil enfant
      </ActionButton>
    </Panel>
  );

  return (
    <FeedList
      child
      items={items}
      listKey={`enfant-${seed}`}
      empty={empty}
      footer={footer}
      overlay={
        <View className="absolute inset-x-4 gap-1.5" style={{ top: insets.top + 8 }} pointerEvents="none">
          <View className="flex-row items-center justify-between">
            <Typography className="font-semibold text-[15px] text-white">{child ? `Flux de ${child.name}` : 'Ton Flux'}</Typography>
            <View className="flex-row items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1">
              <EyeIcon size={13} color="white" />
              <Typography className="text-[12px] text-white">Ton parent voit ce que tu regardes</Typography>
            </View>
          </View>
          {child ? (
            <View className="w-28 gap-1">
              <ProgressTrack value={Math.min(1, child.used_min / Math.max(child.limit_min, 1))} color="white" />
              <Typography className="text-[11px] text-white/80">{`${child.used_min} / ${child.limit_min} min`}</Typography>
            </View>
          ) : null}
        </View>
      }
    />
  );
}
