/**
 * @page Écran 43 · Réponse du parent (lien profond tiktak://accord-du-parent?token=…).
 * Données : GET /api/parental-consents/{token}, POST …/accept ou …/refuse.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ChoiceRow } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { CheckIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { useApi } from '@/lib/use-api';

const POINTS = [
  'Un espace adapté aux 13–17 ans, vidéos classées par âge',
  'Aucun contenu 18+',
  'Pseudonyme public sans photo, retrait possible à tout moment',
];

type Consent = { teen: { pseudo: string; age: number | null }; status: string };

/** 43 · Accord du parent (lien profond tiktak://accord-du-parent?token=…) */
export default function AccordDuParentScreen() {
  const token = useLocalSearchParams<{ token?: string }>().token ?? '';
  const { data, error: loadError, loading } = useApi<Consent>(token ? `/parental-consents/${encodeURIComponent(token)}` : null, { refreshOnFocus: false });
  const [legalGuardian, setLegalGuardian] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const answer = async (decision: 'accept' | 'refuse') => {
    setError(null);
    try {
      const res = await api<{ message: string }>(`/parental-consents/${encodeURIComponent(token)}/${decision}`, { method: 'POST', body: { legal_guardian: legalGuardian } });
      setResult(res.message);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
  const pseudo = data?.teen.pseudo ?? '…';
  const open = data?.status === 'pending' && !result;

  return (
    <Screen header={<ScreenHeader eyebrow="Accord du parent" title={`Autoriser le compte de ${pseudo}`} />}>
      {!token || loadError ? (
        <Lead>{loadError ?? 'Lien invalide.'}</Lead>
      ) : !open ? (
        <Lead>{result ?? (data?.status === 'accepted' ? 'Votre accord a déjà été donné.' : 'Ce lien a expiré ou a déjà été utilisé.')}</Lead>
      ) : (
        <>
          <Lead>{`${pseudo}, ${data?.teen.age ?? '?'} ans, souhaite utiliser Tik Tak et t’a demandé ton accord.`}</Lead>
          <View className="gap-3">
            {POINTS.map((p) => (
              <View key={p} className="flex-row gap-3">
                <CheckIcon size={14} color="success" style={{ marginTop: 3 }} />
                <Typography className="flex-1 text-[15px] leading-[21px] text-foreground">{p}</Typography>
              </View>
            ))}
          </View>
          <ChoiceRow multiple label="Je suis son représentant légal" selected={legalGuardian} onPress={() => setLegalGuardian(!legalGuardian)} />
          <FormError>{error}</FormError>
          <ActionButton isDisabled={!legalGuardian} onPress={() => answer('accept')}>
            Donner mon accord
          </ActionButton>
          <ActionButton variant="ghost" onPress={() => answer('refuse')}>
            Refuser la demande
          </ActionButton>
        </>
      )}
      <ActionButton variant="secondary" onPress={() => router.replace('/connexion')}>
        Retour à l’accueil
      </ActionButton>
      <Note className="text-center">Sans accord, le compte reste inactif.</Note>
    </Screen>
  );
}
