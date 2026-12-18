/**
 * @page Écran 23 · Nouveau mot de passe (lien reçu par e-mail). Règles CNIL vérifiées en direct.
 * Données : POST /api/auth/reset-password.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { CheckCircleIcon } from '@/components/flow/icons';
import { PasswordRules } from '@/components/flow/password-rules';
import { Lead } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { isStrongPassword } from '@/lib/types';

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <CheckCircleIcon size={15} solid={ok} color={ok ? 'success' : 'muted'} />
      <Typography className={`text-[13px] ${ok ? 'text-foreground' : 'text-muted'}`}>{children}</Typography>
    </View>
  );
}

/** 23 · Nouveau mot de passe — ouvert par le lien tiktak://nouveau-mot-de-passe?token=…&email=… */
export default function NouveauMotDePasseScreen() {
  const params = useLocalSearchParams<{ token?: string; email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [token, setToken] = useState(params.token ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const long = isStrongPassword(password);
  const same = password.length > 0 && password === confirm;

  const save = async () => {
    setError(null);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, email, password, password_confirmation: confirm } });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Nouveau mot de passe" />}>
      <Lead>{done ? 'Ton mot de passe est enregistré. Tu peux te connecter.' : 'Choisis un mot de passe que tu n’utilises nulle part ailleurs.'}</Lead>
      {!done && (
        <>
          {!params.email && <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />}
          {!params.token && <Field label="Code reçu par e-mail" value={token} onChangeText={setToken} autoCapitalize="none" />}
          <Field label="Nouveau mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <Field label="Confirmer" value={confirm} onChangeText={setConfirm} secureTextEntry />
          <View className="gap-1.5">
            <PasswordRules password={password} />
            <Rule ok={same}>Les deux saisies sont identiques</Rule>
          </View>
          <FormError>{error}</FormError>
        </>
      )}
      <ActionButton isDisabled={!done && !(long && same && token && email)} onPress={done ? () => router.replace('/connexion') : save}>
        {done ? 'Se connecter' : 'Enregistrer'}
      </ActionButton>
      {!done && (
        <Typography className="text-center text-[14px] text-muted" onPress={() => router.replace('/mot-de-passe-oublie')}>
          Lien expiré ? <Typography className="font-medium text-[14px] text-foreground">Demander un nouveau lien</Typography>
        </Typography>
      )}
    </Screen>
  );
}
