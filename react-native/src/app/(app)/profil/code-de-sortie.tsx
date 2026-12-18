/**
 * @page Écran 29 · Code de sortie à 4 chiffres d’un profil enfant. Données : POST /api/children, PUT /api/children/{id}/exit-code.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { CodeInput } from '@/components/flow/code-boxes';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, apiData, errorMessage } from '@/lib/api';
import type { ChildProfile } from '@/lib/types';

const Label = ({ children }: { children: string }) => <Typography className="font-medium text-[13px] text-foreground">{children}</Typography>;

/**
 * 29 · Code de sortie.
 * Création (?name=&age=) : crée le profil avec son code. Modification (?id=) : mot de passe du majeur requis.
 */
export default function CodeDeSortieScreen() {
  const params = useLocalSearchParams<{ id?: string; name?: string; age?: string }>();
  const editing = !!params.id;
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^\d{4}$/.test(code) && code === confirm && (!editing || password.length > 0);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        await api(`/children/${params.id}/exit-code`, { method: 'PUT', body: { exit_code: code, exit_code_confirmation: confirm, password } });
        router.back();
      } else {
        const child = await apiData<ChildProfile>('/children', {
          method: 'POST',
          body: { name: params.name, age: Number(params.age), exit_code: code, exit_code_confirmation: confirm },
        });
        router.replace({ pathname: '/profil/selection-enfant', params: { id: String(child.id) } });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back eyebrow={editing ? 'Profils enfants' : 'Profils enfants · étape 2 sur 2'} title="Code de sortie" />}>
      <Lead>Ce code protège le retour vers ton profil et l’accès aux réglages parentaux. Ne le communique pas à l’enfant.</Lead>

      <View className="gap-2">
        <Label>Code à 4 chiffres</Label>
        <CodeInput value={code} onChange={setCode} />
      </View>
      <View className="gap-2">
        <Label>Confirmer le code</Label>
        <CodeInput value={confirm} onChange={setConfirm} />
      </View>
      {editing && <Field label="Ton mot de passe" value={password} onChangeText={setPassword} secureTextEntry />}
      <Note>Les deux saisies doivent être identiques. Évite 1234 ou ta date de naissance.</Note>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={!valid || busy} onPress={save}>
        Enregistrer le code
      </ActionButton>
    </Screen>
  );
}
