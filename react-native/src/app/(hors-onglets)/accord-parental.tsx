/**
 * @page Écran 25 · Accord parental (13–14 ans) : e-mail du parent, qui reçoit un lien pour accepter ou refuser.
 * Données : POST /api/parental-consents (renvoi de la demande) ; l’e-mail part via le service configuré (Brevo).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { InfoCard } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { HourglassIcon } from '@/components/flow/icons';
import { CardText, Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { draft } from '@/lib/registration';

/**
 * 25 · Accord parental · 13–14 ans.
 * Avant l'envoi : saisie de l'e-mail du parent, puis choix des thèmes (création du compte inactif).
 * Après l'envoi (?pending=1) : attente, avec possibilité de renvoyer la demande.
 */
export default function AccordParentalScreen() {
  const pending = useLocalSearchParams<{ pending?: string }>().pending === '1';
  const [email, setEmail] = useState(draft.parentEmail);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const next = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Indique une adresse e-mail valide.');
    if (email.trim().toLowerCase() === draft.email) return setError('L’e-mail du parent doit être différent du tien.');
    draft.parentEmail = email.trim().toLowerCase();
    router.push('/choix-des-themes');
  };

  const resend = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/parental-consents', { method: 'POST', body: { email: draft.email, password: draft.password, parent_email: email.trim().toLowerCase() } });
      setSent('Nouvelle demande envoyée.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back={!pending} eyebrow="Inscription" title="L’accord de ton parent" />}>
      <Lead>Tu as 13 ou 14 ans : l’accord d’un parent est nécessaire avant d’activer ton compte.</Lead>

      <Field label="E-mail de ton parent" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <FormError>{error}</FormError>

      {pending ? (
        <InfoCard icon={HourglassIcon} iconColor="warning" title="En attente de son accord">
          <CardText>Ton parent reçoit un lien pour accepter ou refuser. Tu pourras te connecter une fois son accord reçu.</CardText>
          {sent ? <CardText>{sent}</CardText> : null}
          <ActionButton variant="outline" compact isDisabled={busy || !draft.password} onPress={resend}>
            Renvoyer la demande
          </ActionButton>
          <ActionButton variant="ghost" compact onPress={() => router.replace('/connexion')}>
            Retour à la connexion
          </ActionButton>
        </InfoCard>
      ) : (
        <ActionButton isDisabled={!email} onPress={next}>
          Continuer
        </ActionButton>
      )}

      <Note className="text-center">15 à 17 ans : profil mineur, contenus adaptés, aucun accès aux contenus 18+.</Note>
    </Screen>
  );
}
