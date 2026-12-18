/**
 * @page Écran 38 · Supprimer mon compte (droit à l’effacement), mot de passe vérifié par le serveur. Données : DELETE /api/me.
 */
import { router } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { CardText, Note, ResultCard } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';

const CONFIRM_WORD = 'SUPPRIMER';

/** 38 · Supprimer mon compte (mot de passe vérifié par le serveur) */
export default function SupprimerMonCompteScreen() {
  const { logout } = useSession();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canDelete = password.length > 0 && confirm.trim() === CONFIRM_WORD;

  const destroy = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/me', { method: 'DELETE', body: { password } });
      await logout();
      router.replace('/compte-supprime');
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Supprimer mon compte" />}>
      <ResultCard title="Cette action est définitive" tone="danger" danger>
        <CardText>Ton compte, tes vidéos, tes sauvegardes, ton historique, tes points et tes profils enfants seront supprimés. Ta famille sera retirée du classement.</CardText>
      </ResultCard>

      <ActionButton variant="outline" onPress={() => router.push('/profil/exporter-mes-donnees')}>
        Exporter mes données d’abord
      </ActionButton>

      <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry />
      <Field label={`Saisis ${CONFIRM_WORD} pour confirmer`} placeholder={CONFIRM_WORD} value={confirm} onChangeText={setConfirm} autoCapitalize="characters" />

      <FormError>{error}</FormError>
      <ActionButton variant="danger" isDisabled={!canDelete || busy} onPress={destroy}>
        Supprimer définitivement
      </ActionButton>
      <ActionButton variant="ghost" onPress={() => router.back()}>
        Garder mon compte
      </ActionButton>
      <Note className="text-center">Les profils enfants ne peuvent pas supprimer le compte du majeur.</Note>
    </Screen>
  );
}
