/**
 * @page Écran 44 · Confirmation du retrait du classement. Données : DELETE /api/leaderboard/membership.
 */
import { router } from 'expo-router';

import { ActionButton } from '@/components/flow/action-button';
import { UserCheckIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api } from '@/lib/api';

/** 44 · Retrait du classement */
export default function RetraitClassementScreen() {
  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={UserCheckIcon} color="success" title="Tu n’apparais plus au classement">
        Ton pseudonyme et ta famille ont été retirés. Les profils enfants ne sont jamais affichés individuellement.
      </Hero>
      <Note className="text-center">Tes points et ceux des enfants restent conservés.</Note>
      <ActionButton onPress={() => router.replace('/profil')}>Retour à mon profil</ActionButton>
      <ActionButton
        variant="ghost"
        onPress={async () => {
          await api('/leaderboard/membership', { method: 'POST' }).catch(() => {});
          router.replace('/profil/classement');
        }}>
        Rejoindre à nouveau le classement
      </ActionButton>
    </Screen>
  );
}
