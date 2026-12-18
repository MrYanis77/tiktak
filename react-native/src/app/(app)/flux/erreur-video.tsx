/**
 * @page Écran 39 · Problème de lecture vidéo, signalé à l’équipe. Données : POST /api/contents/{id}/playback-errors.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { WarningIcon } from '@/components/flow/icons';
import { Hero, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api } from '@/lib/api';

/** 39 · Erreur de lecture vidéo */
export default function ErreurVideoScreen() {
  const { id, title } = useLocalSearchParams<{ id?: string; title?: string }>();
  const [reported, setReported] = useState(false);

  const report = async () => {
    if (!id) return;
    await api(`/contents/${id}/playback-errors`, { method: 'POST', body: {} }).catch(() => {});
    setReported(true);
  };

  return (
    <Screen header={<ScreenHeader back />}>
      <Hero icon={WarningIcon} color="warning" title="Lecture impossible">
        {`${title ? `« ${title} » n’a` : 'Cette vidéo n’a'} pas pu être chargée. Vérifie ta connexion, puis réessaie.`}
      </Hero>
      <ActionButton onPress={() => (id ? router.replace({ pathname: '/flux/contenu', params: { id } }) : router.back())}>Réessayer</ActionButton>
      <ActionButton variant="secondary" onPress={() => router.replace('/')}>
        Revenir au flux
      </ActionButton>
      <ActionButton variant="ghost" isDisabled={reported || !id} onPress={report}>
        {reported ? 'Problème signalé, merci' : 'Signaler un problème de lecture'}
      </ActionButton>
      <Note className="text-center">Ta progression est conservée.</Note>
    </Screen>
  );
}
