/**
 * @page Écran 31 · Ouvrir un profil enfant : bascule l’app en mode enfant (jeton limité). Données : POST /api/children/{id}/session.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ProgressTrack, ThemeChip } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { ChildIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { THEMES } from '@/components/flow/themes';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { ChildProfile } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** 31 · Ouvrir un profil enfant : bascule l'application en mode enfant (jeton limité). */
export default function OuvrirProfilEnfantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { enterChild } = useSession();
  const { data: child, loading } = useApi<ChildProfile>(id ? `/children/${id}` : null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading || !child) return <ActivityIndicator style={{ flex: 1 }} />;

  const open = async () => {
    setBusy(true);
    setError(null);
    try {
      await enterChild(child.id);
      router.replace('/flux/enfant');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back />}>
      <Hero icon={ChildIcon} title={`${child.name}, ${child.age} ans`}>
        <View className="flex-row flex-wrap justify-center gap-2">
          {THEMES.filter((t) => child.themes?.includes(t.id)).map((t) => (
            <ThemeChip key={t.id} theme={t} size="sm" />
          ))}
        </View>
      </Hero>

      <View className="gap-2.5 rounded-[18px] bg-surface p-4">
        <View className="flex-row justify-between">
          <Typography className="text-[14px] text-muted">Aujourd’hui</Typography>
          <Typography className="font-medium text-[14px] text-foreground">{`${child.used_min} / ${child.limit_min} min`}</Typography>
        </View>
        <ProgressTrack value={Math.min(1, child.used_min / Math.max(child.limit_min, 1))} color="foreground" />
        <Note>Vidéos Tous publics choisies par toi. Pas de création, pas de messages.</Note>
      </View>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={busy || !child.has_exit_code} onPress={open}>{`Ouvrir le profil de ${child.name}`}</ActionButton>
      {!child.has_exit_code && (
        <ActionButton variant="secondary" onPress={() => router.push({ pathname: '/profil/code-de-sortie', params: { id: String(child.id) } })}>
          Définir le code de sortie
        </ActionButton>
      )}
      <ActionButton variant="secondary" onPress={() => router.push({ pathname: '/profil/selection-enfant', params: { id: String(child.id) } })}>
        Modifier sa sélection
      </ActionButton>
      <Note className="text-center">La sortie et les réglages restent protégés par ton code.</Note>
    </Screen>
  );
}
