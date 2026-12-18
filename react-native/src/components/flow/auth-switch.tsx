import { router } from 'expo-router';

import { Segmented } from './segmented';

type AuthSwitchProps = { value: 'connexion' | 'inscription' };

/** Onglets « Connexion / Inscription » du composant « flow/Auth ». */
export function AuthSwitch({ value }: AuthSwitchProps) {
  return (
    <Segmented
      value={value}
      onChange={(next) => {
        if (next !== value) router.replace(next === 'connexion' ? '/connexion' : '/inscription');
      }}
      items={[
        { value: 'connexion', label: 'Connexion' },
        { value: 'inscription', label: 'Inscription' },
      ]}
    />
  );
}
