/**
 * @page Écran 24 · Inscription refusée (moins de 13 ans) : explique le profil enfant créé par un parent.
 */
import { router } from 'expo-router';

import { ActionButton } from '@/components/flow/action-button';
import { HourglassIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';

/** 24 · Inscription refusée · -13 ans */
export default function InscriptionRefuseeScreen() {
  return (
    <Screen header={<ScreenHeader />}>
      <Hero icon={HourglassIcon} title="Encore un peu de patience">
        Il faut avoir 13 ans pour créer un compte Tik Tak. Un majeur peut te créer un profil enfant sur son téléphone, sans compte ni e-mail.
      </Hero>
      <ActionButton onPress={() => router.replace('/connexion')}>Retour à l’accueil</ActionButton>
      <ActionButton variant="ghost" onPress={() => router.replace('/date-de-naissance')}>
        Corriger ma date de naissance
      </ActionButton>
      <Note className="text-center">Aucun compte n’a été créé.</Note>
    </Screen>
  );
}
