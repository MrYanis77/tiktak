/**
 * @page Écran 37 · Exporter mes données (RGPD, droit à la portabilité) en JSON ou CSV. Données : GET /api/me/export.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ChoiceRow, SectionTitle } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { CheckIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';

const CONTENT = ['Compte et préférences', 'Historique et temps d’écran', 'Sauvegardes, quiz et points', 'Créations et commentaires', 'Profils enfants'];

/** 37 · Exporter mes données (RGPD) : fichier généré immédiatement par le serveur. */
export default function ExporterMesDonneesScreen() {
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    setBusy(true);
    setError(null);
    try {
      const text = await api<string>('/me/export', { query: { format }, raw: true });
      const name = `tiktak-export.${format}`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([text], { type: format === 'csv' ? 'text/csv' : 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // Menu de partage du téléphone : enregistrer dans Fichiers, envoyer par mail…
        await Share.share({ title: name, message: text });
      }
      router.replace({ pathname: '/profil/export-demande', params: { format: format.toUpperCase() } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Exporter mes données" />}>
      <Lead>Récupère une copie des données de ton compte.</Lead>

      <View className="gap-2.5">
        {CONTENT.map((c) => (
          <View key={c} className="flex-row items-center gap-3">
            <CheckIcon size={14} color="success" />
            <Typography className="text-[15px] text-foreground">{c}</Typography>
          </View>
        ))}
      </View>

      <View className="gap-2.5">
        <SectionTitle>Format</SectionTitle>
        <ChoiceRow label="JSON" description="Pour une autre application" selected={format === 'json'} onPress={() => setFormat('json')} />
        <ChoiceRow label="CSV" description="Pour un tableur" selected={format === 'csv'} onPress={() => setFormat('csv')} />
      </View>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={busy} onPress={exportData}>
        {busy ? 'Préparation…' : 'Exporter mes données'}
      </ActionButton>
      <Note className="text-center">Le fichier contient des données personnelles : ne le partage pas.</Note>
    </Screen>
  );
}
