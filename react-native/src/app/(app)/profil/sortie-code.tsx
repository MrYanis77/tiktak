/**
 * @page Écran 33 · Sortir du profil enfant avec le code du parent (verrouillage après 5 erreurs). Données : POST /api/child-session/exit.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { CodeBoxes } from '@/components/flow/code-boxes';
import { BackspaceIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'effacer'];

/** 33 · Sortie par code : vérifiée par le serveur (verrouillage après 5 erreurs). */
export default function SortieCodeScreen() {
  const { exitChild, status } = useSession();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const press = async (key: string) => {
    if (busy) return;
    if (key === 'effacer') return setCode((c) => c.slice(0, -1));
    setError(null);
    const next = (code + key).slice(0, 4);
    setCode(next);
    if (next.length === 4) {
      setBusy(true);
      try {
        await exitChild(next);
        router.replace('/profil');
      } catch (e) {
        setError(errorMessage(e));
        setCode('');
      } finally {
        setBusy(false);
      }
    }
  };

  if (status !== 'child') {
    return (
      <Screen header={<ScreenHeader back title="Profil enfant" />}>
        <Lead>Aucun profil enfant n’est ouvert.</Lead>
        <ActionButton onPress={() => router.replace('/profil')}>Retour</ActionButton>
      </Screen>
    );
  }

  return (
    <Screen header={<ScreenHeader eyebrow="Espace parent" title="Revenir à ton profil" />}>
      <Lead>Demande à ton parent de saisir son code à 4 chiffres.</Lead>

      <CodeBoxes value={code} error={!!error} />
      {error ? <Typography className="text-[13px] text-danger">{error}</Typography> : null}

      <View className="flex-row flex-wrap">
        {KEYS.map((key, i) =>
          key === '' ? (
            <View key={`vide-${i}`} className="h-16 w-1/3" />
          ) : (
            <PressableFeedback key={key} accessibilityLabel={key} onPress={() => press(key)} className="h-16 w-1/3 items-center justify-center rounded-[14px]">
              {key === 'effacer' ? <BackspaceIcon size={22} /> : <Typography className="font-medium text-[26px] text-foreground">{key}</Typography>}
            </PressableFeedback>
          ),
        )}
      </View>

      <ActionButton variant="secondary" onPress={() => router.replace('/flux/enfant')}>
        Rester dans le profil enfant
      </ActionButton>
      <Note className="text-center">Code oublié ? Le majeur peut se reconnecter avec son mot de passe et le réinitialiser.</Note>
    </Screen>
  );
}
