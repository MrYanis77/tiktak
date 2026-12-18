/**
 * @page Écran 28 · Créer un profil enfant (étape 1/2 : prénom et âge ; le code de sortie suit à l’étape 2).
 */
import { router } from 'expo-router';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { InfoCard } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FiltersIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';

/** 28 · Créer un profil enfant (étape 1/2 : prénom et âge ; le code est demandé à l'étape 2). */
export default function CreerProfilEnfantScreen() {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const ageValue = parseInt(age, 10);
  const valid = name.trim().length > 0 && ageValue > 0 && ageValue < 13;

  return (
    <Screen header={<ScreenHeader back eyebrow="Profils enfants · étape 1 sur 2" title="Nouveau profil enfant" />}>
      <Lead>Un profil sans compte ni e-mail, rattaché à ton compte et utilisé sur ton téléphone.</Lead>

      <Field label="Prénom" value={name} onChangeText={setName} maxLength={40} />
      <Field label="Âge" value={age} onChangeText={(v) => setAge(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" hint="Moins de 13 ans. Le prénom reste privé." />

      <InfoCard icon={FiltersIcon} title="Tu choisis ses découvertes">
        Thèmes, vidéos autorisées, blocages et limite quotidienne se règlent avant l’ouverture.
      </InfoCard>

      <ActionButton isDisabled={!valid} onPress={() => router.push({ pathname: '/profil/code-de-sortie', params: { name: name.trim(), age: String(ageValue) } })}>
        Continuer
      </ActionButton>
      {!valid && <Note className="text-center">Indique un prénom et un âge de moins de 13 ans.</Note>}
    </Screen>
  );
}
