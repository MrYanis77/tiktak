/**
 * @page Écran 34 · Bilan d’un enfant sur 7 jours. Données : GET /api/children/{id}/report.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ProgressTrack, RowGroup, SectionTitle, SettingRow, StatTile } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { BanIcon, FiltersIcon, HistoryIcon, KeyIcon, TrashIcon } from '@/components/flow/icons';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import type { ChildProfile } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Report = {
  child: ChildProfile;
  week: { contents: number; minutes: number; screen_time: string; quizzes: number; points: number };
};

/** 34 · Bilan enfant (7 derniers jours) */
export default function BilanEnfantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useApi<Report>(id ? `/children/${id}/report` : null);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!data) return <ActivityIndicator style={{ flex: 1 }} />;
  const { child, week } = data;
  const params = { id: String(child.id) };

  const remove = async () => {
    setError(null);
    try {
      await api(`/children/${child.id}`, { method: 'DELETE', body: { password } });
      router.replace('/profil/profils-enfants');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back eyebrow={`${child.age} ans · réservé au majeur`} title={child.name} />} contentClassName="gap-6">
      <View className="gap-3">
        <View className="flex-row items-baseline justify-between">
          <Typography className="font-semibold text-[32px] tracking-[-1px] text-foreground">{`${child.used_min} min`}</Typography>
          <Typography className="text-[13px] text-muted">{`sur ${child.limit_min} aujourd’hui`}</Typography>
        </View>
        <ProgressTrack value={Math.min(1, child.used_min / Math.max(child.limit_min, 1))} color="foreground" />
        <Note>{`Il reste ${Math.max(0, child.limit_min - child.used_min)} min. La pause s’active à ${child.limit_min} minutes.`}</Note>
      </View>

      <View className="gap-3">
        <SectionTitle>7 derniers jours</SectionTitle>
        <View className="flex-row gap-2">
          <StatTile value={String(week.contents)} label="contenus" />
          <StatTile value={week.screen_time} label="d’écran" />
        </View>
        <View className="flex-row gap-2">
          <StatTile value={String(week.quizzes)} label="quiz terminés" color="success" />
          <StatTile value={String(week.points)} label="points gagnés" color="accent" />
        </View>
        <Note>{`Les points de ${child.name} rejoignent le total familial.`}</Note>
      </View>

      <RowGroup>
        <SettingRow icon={HistoryIcon} title="Historique" onPress={() => router.push({ pathname: '/profil/historique-enfant', params })} />
        <SettingRow icon={FiltersIcon} title="Thèmes, limite et contenus" description={`${child.limit_min} min par jour`} onPress={() => router.push({ pathname: '/profil/selection-enfant', params })} />
        <SettingRow icon={BanIcon} title="Contenus bloqués" onPress={() => router.push({ pathname: '/profil/selection-enfant', params })} />
        <SettingRow icon={KeyIcon} title="Changer le code de sortie" onPress={() => router.push({ pathname: '/profil/code-de-sortie', params })} />
        <SettingRow icon={TrashIcon} danger title="Supprimer ce profil" onPress={() => setDeleting(!deleting)} />
      </RowGroup>

      {deleting && (
        <View className="gap-3">
          <Field label="Ton mot de passe pour confirmer" value={password} onChangeText={setPassword} secureTextEntry />
          <FormError>{error}</FormError>
          <ActionButton variant="danger" isDisabled={!password} onPress={remove}>
            {`Supprimer le profil de ${child.name}`}
          </ActionButton>
        </View>
      )}

      <ActionButton onPress={() => router.push({ pathname: '/profil/ouvrir-profil-enfant', params })}>{`Ouvrir le profil de ${child.name}`}</ActionButton>
    </Screen>
  );
}
