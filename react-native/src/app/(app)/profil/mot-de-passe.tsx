/**
 * @page Changer de mot de passe (règles CNIL) ; les autres appareils sont déconnectés. Données : PUT /api/me/password.
 */
import { router } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Lead } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { PasswordRules } from '@/components/flow/password-rules';
import { api, errorMessage } from '@/lib/api';
import { isStrongPassword } from '@/lib/types';

/** Changer de mot de passe (les autres appareils sont déconnectés). */
export default function MotDePasseScreen() {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const save = async () => {
    setError(null);
    try {
      await api('/me/password', { method: 'PUT', body: { current_password: current, password, password_confirmation: confirm } });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Mot de passe" />}>
      <Lead>{done ? 'Mot de passe modifié. Tes autres appareils ont été déconnectés.' : 'Choisis un mot de passe que tu n’utilises nulle part ailleurs.'}</Lead>
      {!done && (
        <>
          <Field label="Mot de passe actuel" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
          <Field label="Nouveau mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <PasswordRules password={password} />
          <Field label="Confirmer" value={confirm} onChangeText={setConfirm} secureTextEntry />
          <FormError>{error}</FormError>
        </>
      )}
      <ActionButton isDisabled={!done && (!current || !isStrongPassword(password) || password !== confirm)} onPress={done ? () => router.back() : save}>
        {done ? 'Retour' : 'Enregistrer'}
      </ActionButton>
    </Screen>
  );
}
