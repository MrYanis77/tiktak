/**
 * @page Écran 40 · Confirmation d’un signalement (motif rappelé).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ShieldCheckIcon } from '@/components/flow/icons';
import { Hero } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { useSession } from '@/lib/session';

/** 40 · Confirmation du signalement */
export default function SignalementEnvoyeScreen() {
  const { motif = 'Contenu inadapté à l’âge' } = useLocalSearchParams<{ motif?: string }>();
  const { status, user } = useSession();
  const home = status === 'child' ? '/flux/enfant' : '/flux';

  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={ShieldCheckIcon} color="success" title="Merci pour ton aide">
        L’équipe Tik Tak va examiner ce contenu et sa classe d’âge. Ton signalement reste confidentiel.
      </Hero>

      <View className="flex-row justify-between rounded-[14px] bg-surface px-4 py-3.5">
        <Typography className="text-[14px] text-muted">Motif</Typography>
        <Typography className="font-medium text-[14px] text-foreground">{motif}</Typography>
      </View>

      <ActionButton onPress={() => router.replace(home)}>Retour au Flux</ActionButton>
      {status === 'account' && user?.can_have_children && (
        <ActionButton variant="ghost" onPress={() => router.push('/profil/profils-enfants')}>
          Bloquer ce contenu pour mon enfant
        </ActionButton>
      )}
    </Screen>
  );
}
