/**
 * @page Écran 06 · Bilan de fin de digest : vidéos vues, points du jour, série, rappel de temps.
 * Données : GET /api/feed/summary.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { StatTile } from '@/components/flow/bits';
import { CheckCircleIcon } from '@/components/flow/icons';
import { Hero } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { TimeReminder } from '@/components/flow/time-reminder';
import type { ScreenTime } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Summary = { digest: { position: number; size: number }; points_today: number; streak_days: number; screen_time: ScreenTime };

/** 06 · Fin de digest */
export default function FinDeDigestScreen() {
  const { data } = useApi<Summary>('/feed/summary');
  const [showReminder, setShowReminder] = useState(true);

  return (
    <Screen header={<ScreenHeader back />}>
      <Hero icon={CheckCircleIcon} color="success" title="Digest terminé">
        Garde l’essentiel, laisse le reste infuser.
      </Hero>

      <View className="flex-row gap-2">
        <StatTile value={data ? `${data.digest.position}/${data.digest.size}` : '…'} label="contenus vus" />
        <StatTile value={data ? `+${data.points_today}` : '…'} label="points aujourd’hui" color="accent" />
        <StatTile value={data ? `${data.streak_days} j` : '…'} label="de suite" />
      </View>

      <View className="flex-row gap-2">
        <ActionButton variant="secondary" className="flex-1" onPress={() => router.replace('/flux')}>
          Continuer
        </ActionButton>
        <ActionButton className="flex-1" onPress={() => router.replace('/profil')}>
          À demain
        </ActionButton>
      </View>

      {showReminder && data && data.screen_time.used_min >= data.screen_time.limit_min - data.screen_time.reminder_before_min && (
        <TimeReminder used={data.screen_time.used_min} limit={data.screen_time.limit_min} onClose={() => setShowReminder(false)} />
      )}
    </Screen>
  );
}
