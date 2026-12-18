/**
 * @page Écran 45 · Confirmation de suppression du compte (toutes les données ont été effacées).
 */
import { router } from 'expo-router';

import { ActionButton } from '@/components/flow/action-button';
import { WaveIcon } from '@/components/flow/icons';
import { Hero } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';

/** 45 · Compte supprimé */
export default function CompteSupprimeScreen() {
  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={WaveIcon} title="À bientôt, peut-être">
        Ton compte et tes profils enfants ont été supprimés. Ta famille n’apparaît plus au classement. Tu es déconnecté·e.
      </Hero>
      <ActionButton onPress={() => router.replace('/connexion')}>Retour à l’accueil</ActionButton>
    </Screen>
  );
}
