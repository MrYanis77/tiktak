/**
 * @page Écran 03 · Inscription, étape 2/3 : date de naissance.
 * -13 ans → écran 24 (refus) ; 13–14 ans → accord parental (écran 25) ; sinon choix des thèmes.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ProgressTrack } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { draft } from '@/lib/registration';

/** Formate la saisie en « JJ / MM / AAAA ». */
function formatDate(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join(' / ');
}

/** « JJ / MM / AAAA » → { iso, age } si la date existe. */
function parseDate(value: string) {
  const [d, m, y] = value.split(' / ').map(Number);
  if (!d || !m || !y || String(y).length !== 4) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  const now = new Date();
  if (date > now || y < 1900) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return { iso: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, age };
}

const PROFILES = [
  ['18 ans et plus', 'Tous les contenus'],
  ['15 à 17 ans', 'Contenus adaptés'],
  ['13 et 14 ans', 'Accord parental requis'],
  ['Moins de 13 ans', 'Profil enfant créé par un majeur'],
];

/** 03 · Date de naissance (étape 2/3) */
export default function DateDeNaissanceScreen() {
  const [date, setDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onContinue = () => {
    const parsed = parseDate(date);
    if (!parsed) return setError('Cette date n’est pas valide.');
    setError(null);
    Object.assign(draft, { birthdate: parsed.iso, age: parsed.age });
    if (parsed.age < 13) return router.push('/inscription-refusee');
    if (parsed.age <= 14) return router.push('/accord-parental');
    router.push('/choix-des-themes');
  };

  return (
    <Screen header={<ScreenHeader back eyebrow="Étape 2 sur 3" title="Ta date de naissance" />}>
      <ProgressTrack value={2 / 3} color="foreground" />
      <Lead>Elle nous permet de te proposer des contenus adaptés. Elle reste privée.</Lead>

      <Field
        label="Date de naissance"
        placeholder="JJ / MM / AAAA"
        value={date}
        onChangeText={(v) => setDate(formatDate(v))}
        keyboardType="number-pad"
        maxLength={14}
        className="text-[17px] tracking-[1px]"
      />

      <View className="rounded-[18px] bg-surface px-4">
        {PROFILES.map(([age, detail], i) => (
          <View key={age} className={`flex-row justify-between py-3.5 ${i > 0 ? 'border-t border-border' : ''}`}>
            <Typography className="font-medium text-[14px] text-foreground">{age}</Typography>
            <Typography className="text-[14px] text-muted">{detail}</Typography>
          </View>
        ))}
      </View>
      <Note>Moins de 13 ans : pas de création de compte. Un majeur peut créer un profil enfant sur son téléphone.</Note>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={date.length < 14} onPress={onContinue}>
        Continuer
      </ActionButton>
    </Screen>
  );
}
