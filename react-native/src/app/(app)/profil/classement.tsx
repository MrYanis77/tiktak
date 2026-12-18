/**
 * @page Écran 26 · Classement des familles (pseudonymes seuls). Données : GET /api/leaderboard, POST/DELETE …/membership.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { SectionTitle } from '@/components/flow/bits';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { apiData } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

type Leaderboard = {
  opted_in: boolean;
  family: { points: number; rank: number | null; adult_points: number; children_points: number };
  ranking: { rank: number; family: string; points: number; is_me: boolean }[];
};

const fr = (n: number) => n.toLocaleString('fr-FR');

/** 26 · Classement */
export default function ClassementScreen() {
  const { user } = useSession();
  const { data, reload } = useApi<Leaderboard>('/leaderboard');

  if (!data) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <Screen header={<ScreenHeader back title="Classement" />} contentClassName="gap-6">
      <View className="gap-4 rounded-[18px] bg-surface p-5">
        <Typography className="text-[13px] text-muted">{`Famille ${user?.pseudo ?? ''}${data.family.rank ? ` · ${data.family.rank}e au classement` : ' · hors classement'}`}</Typography>
        <View className="flex-row items-baseline gap-1.5">
          <Typography className="font-semibold text-[40px] leading-[44px] tracking-[-1.5px] text-foreground">{fr(data.family.points)}</Typography>
          <Typography className="text-[15px] text-muted">points</Typography>
        </View>
        <View className="flex-row border-t border-border pt-3">
          <View className="flex-1 gap-0.5">
            <Typography className="font-semibold text-[15px] text-foreground">{fr(data.family.adult_points)}</Typography>
            <Typography className="text-[12px] text-muted">{user?.pseudo}</Typography>
          </View>
          {user?.can_have_children && (
            <View className="flex-1 gap-0.5">
              <Typography className="font-semibold text-[15px] text-foreground">{fr(data.family.children_points)}</Typography>
              <Typography className="text-[12px] text-muted">Profils enfants</Typography>
            </View>
          )}
        </View>
      </View>

      <View className="gap-1">
        <SectionTitle>Familles</SectionTitle>
        {data.ranking.map((row) => (
          <View key={row.rank} className={`h-14 flex-row items-center gap-4 rounded-[14px] px-3 ${row.is_me ? 'bg-accent-soft' : ''}`}>
            <Typography className={`w-6 text-center font-semibold text-[15px] ${row.rank <= 3 ? 'text-foreground' : 'text-muted'}`}>{String(row.rank)}</Typography>
            <Typography className={`flex-1 text-[15px] text-foreground ${row.is_me ? 'font-semibold' : 'font-medium'}`}>{row.is_me ? `${row.family} (toi)` : row.family}</Typography>
            <Typography className={`text-[15px] ${row.is_me ? 'font-semibold text-accent' : 'text-muted'}`}>{fr(row.points)}</Typography>
          </View>
        ))}
      </View>

      <Note>Pseudonymes uniquement, sans photo. Les enfants participent avec leur famille : ni leur prénom ni leur profil ne sont publics.</Note>
      {data.opted_in ? (
        <ActionButton
          variant="outline"
          onPress={async () => {
            await apiData('/leaderboard/membership', { method: 'DELETE' }).catch(() => {});
            router.push('/profil/retrait-classement');
          }}>
          Me retirer du classement
        </ActionButton>
      ) : (
        <ActionButton
          onPress={async () => {
            await apiData('/leaderboard/membership', { method: 'POST' }).catch(() => {});
            void reload();
          }}>
          Rejoindre le classement
        </ActionButton>
      )}
    </Screen>
  );
}
