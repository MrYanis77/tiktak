/**
 * @page Écran 22 · Mot de passe oublié. Données : POST /api/auth/forgot-password (e-mail avec lien).
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { InfoCard } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { MailIcon } from '@/components/flow/icons';
import { CardText, Lead } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';

/** 22 · Mot de passe oublié */
export default function MotDePasseOublieScreen() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim() } });
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Mot de passe oublié" />}>
      <Lead>Indique l’e-mail de ton compte pour recevoir un lien de réinitialisation.</Lead>
      <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <FormError>{error}</FormError>
      <ActionButton isDisabled={!email || busy} onPress={send}>
        Envoyer le lien
      </ActionButton>

      {sent && (
        <InfoCard icon={MailIcon} iconColor="accent" title="Vérifie ta boîte mail">
          <CardText>Si un compte correspond à cet e-mail, tu recevras un lien. Pense aux courriers indésirables.</CardText>
          <Typography className="font-medium text-[14px] text-accent" onPress={() => router.push({ pathname: '/nouveau-mot-de-passe', params: { email: email.trim() } })}>
            J’ai reçu le lien
          </Typography>
        </InfoCard>
      )}
    </Screen>
  );
}
