/**
 * @page Écran 41 · Confirmation de l’export de données.
 */
import { router, useLocalSearchParams } from 'expo-router';

import { ActionButton } from '@/components/flow/action-button';
import { DownloadIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';

/** 41 · Confirmation de l’export */
export default function ExportDemandeScreen() {
  const { format = 'JSON' } = useLocalSearchParams<{ format?: string }>();

  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={DownloadIcon} color="accent" title="Export prêt">
        {`Ton export ${format} a été généré. Range-le dans un endroit sûr.`}
      </Hero>
      <Note className="text-center">Il inclut les profils enfants rattachés. Ne le partage pas.</Note>
      <ActionButton onPress={() => router.replace('/profil/parametres')}>Retour aux paramètres</ActionButton>
    </Screen>
  );
}
