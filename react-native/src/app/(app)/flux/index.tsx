/**
 * @page Écran 05 · Flux : vidéos verticales plein écran (« Pour toi » / « Abonnements »).
 * Données : GET /api/feed?feed=…&seed=… (ordre varié, limité au quota de vidéos du jour).
 * Quand le quota est atteint, le digest est terminé : plus aucune vidéo jusqu’au lendemain.
 */
import { router, useFocusEffect } from 'expo-router';
import { Typography } from 'heroui-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/flow/action-button';
import { IconBadge, ProgressTrack } from '@/components/flow/bits';
import { FeedList } from '@/components/flow/feed-list';
import { HourglassIcon, SearchIcon, SparklesIcon } from '@/components/flow/icons';
import { IconButton } from '@/components/flow/screen-header';
import { UnderlineTabs } from '@/components/flow/segmented';
import { useTabBarHeight } from '@/components/flow/tab-bar';
import type { Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Feed = 'pour-toi' | 'abonnements';
type Digest = { position: number; size: number; remaining: number; finished: boolean };
type FeedResponse = { data: Content[]; digest: Digest };

const FEEDS: { value: Feed; label: string }[] = [
  { value: 'abonnements', label: 'Abonnements' },
  { value: 'pour-toi', label: 'Pour toi' },
];

const newSeed = () => Math.floor(Math.random() * 1_000_000_000);

/** Page plein écran sombre (vide, erreur, fin de digest). */
function Panel({ height, children }: { height: number; children: React.ReactNode }) {
  const tabBar = useTabBarHeight();
  return (
    <View style={{ height, paddingBottom: tabBar }} className="items-center justify-center gap-2 bg-background px-8">
      {children}
    </View>
  );
}

/** Le digest du jour est terminé : plus de vidéo jusqu'à demain (ou jusqu'à une hausse du quota). */
function DigestDone({ height, digest }: { height: number; digest?: Digest }) {
  return (
    <Panel height={height}>
      <IconBadge icon={SparklesIcon} size={72} />
      <Typography accessibilityRole="header" className="mt-3 text-center font-semibold text-[22px] tracking-[-0.5px] text-foreground">
        Digest terminé
      </Typography>
      {digest ? (
        <View className="w-full gap-1.5 py-2">
          <ProgressTrack value={1} color="foreground" />
          <Typography className="text-center text-[13px] text-muted">{`${digest.position} vidéo${digest.position > 1 ? 's' : ''} sur ${digest.size} aujourd’hui`}</Typography>
        </View>
      ) : null}
      <Typography className="mb-4 text-center text-[15px] leading-[22px] text-muted">
        Ton quota de vidéos du jour est atteint. Garde l’essentiel, laisse le reste infuser : un nouveau déclic t’attend demain.
      </Typography>
      <ActionButton className="self-stretch" onPress={() => router.push('/flux/fin-de-digest')}>
        Voir mon bilan
      </ActionButton>
      <ActionButton variant="ghost" className="self-stretch" onPress={() => router.navigate('/profil')}>
        Ajuster mon quota
      </ActionButton>
    </Panel>
  );
}

/** 05 · Flux — le digest du jour : contenus verticaux plein écran, ordre varié, limité au quota de vidéos. */
export default function FluxScreen() {
  const insets = useSafeAreaInsets();
  const [feed, setFeed] = useState<Feed>('pour-toi');
  const [seed, setSeed] = useState(newSeed);
  const { data, loading, error, reload } = useApi<FeedResponse>('/feed', { query: { feed, seed }, unwrap: false, refreshOnFocus: false });
  const items = data?.data ?? [];
  const digest = data?.digest;

  // De retour sur le Flux après la fin du digest : le quota a peut-être été augmenté.
  const finished = !!digest?.finished;
  useFocusEffect(
    useCallback(() => {
      if (finished) reload();
    }, [finished, reload]),
  );

  const changeFeed = (next: Feed) => {
    setSeed(newSeed());
    setFeed(next);
  };

  const empty = (height: number) =>
    loading ? (
      <Panel height={height}>
        <ActivityIndicator />
      </Panel>
    ) : digest?.finished ? (
      <DigestDone height={height} digest={digest} />
    ) : (
      <Panel height={height}>
        <Typography className="text-center text-[15px] leading-[22px] text-muted">
          {error ?? (feed === 'abonnements' ? 'Les vidéos des créateurs que tu suis apparaîtront ici. Touche « + » sur une vidéo pour suivre son créateur.' : 'Aucun contenu pour tes thèmes pour le moment.')}
        </Typography>
        <ActionButton variant="secondary" onPress={error ? reload : () => router.navigate('/catalogue')}>
          {error ? 'Réessayer' : 'Explorer'}
        </ActionButton>
      </Panel>
    );

  const footer = (height: number) =>
    digest && items.length >= digest.remaining ? (
      <DigestDone height={height} digest={{ ...digest, position: digest.size }} />
    ) : (
      <Panel height={height}>
        <IconBadge icon={HourglassIcon} size={64} />
        <Typography className="mt-2 text-center text-[15px] leading-[22px] text-muted">Tu as tout vu pour le moment. Reviens plus tard ou explore d’autres thèmes.</Typography>
        <ActionButton
          variant="secondary"
          onPress={() => {
            setSeed(newSeed());
            reload();
          }}>
          Recharger
        </ActionButton>
      </Panel>
    );

  return (
    <FeedList
      items={items}
      listKey={`${feed}-${seed}`}
      empty={empty}
      footer={footer}
      overlay={
        <View className="absolute inset-x-0 flex-row items-center justify-center" style={{ top: insets.top + 4 }} pointerEvents="box-none">
          <UnderlineTabs value={feed} onChange={changeFeed} items={FEEDS} onMedia />
          <View className="absolute right-2">
            <IconButton accessibilityLabel="Rechercher" onPress={() => router.navigate('/catalogue')}>
              <SearchIcon size={22} color="white" />
            </IconButton>
          </View>
        </View>
      }
    />
  );
}
