/**
 * @page Ma création : statut à jour, motif de la décision de l’équipe et historique des interventions.
 * Données : GET /api/me/contents/{id} (historique issu du journal du back-office), DELETE pour supprimer.
 */
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { InfoCard, SectionTitle, StatusChip } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { ShieldCheckIcon, WarningIcon } from '@/components/flow/icons';
import { CardText, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { compact, statusColor, type Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Creation = Content & {
  submitted_at: string | null;
  history: { action: string; reason: string | null; at: string | null }[];
  quiz: { questions: unknown[] } | null;
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

const EXPLAIN: Record<Content['status'], string> = {
  pending: 'L’équipe Tik Tak vérifie ta vidéo, ses sources et sa classe d’âge. Tu recevras une notification dès qu’une décision est prise.',
  published: 'Ta vidéo est visible dans le Flux et l’Explorer.',
  rejected: 'Ta vidéo n’a pas été publiée. Corrige-la selon le motif ci-dessous puis crée-la de nouveau.',
  hidden: 'Ta vidéo a été retirée de l’application par l’équipe Tik Tak.',
};

/** Une de mes créations : statut à jour, motif de la décision et historique des interventions de l'équipe. */
export default function CreationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, error } = useApi<Creation>(id ? `/me/contents/${id}` : null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading && !data) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!data) {
    return (
      <Screen header={<ScreenHeader back title="Ma création" />}>
        <Note>{error ?? 'Cette vidéo n’existe plus. Elle a peut-être été supprimée : consulte tes notifications pour le motif.'}</Note>
      </Screen>
    );
  }

  const remove = async () => {
    try {
      await api(`/me/contents/${data.id}`, { method: 'DELETE' });
      router.back();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Ma création" />}>
      <View className="flex-row gap-3">
        {data.thumbnail_url ? <Image source={{ uri: data.thumbnail_url }} style={{ width: 96, height: 128, borderRadius: 12 }} accessibilityIgnoresInvertColors /> : null}
        <View className="flex-1 gap-2">
          <StatusChip color={statusColor(data.status)}>{data.status_label}</StatusChip>
          <Typography className="font-semibold text-[18px] leading-[23px] text-foreground">{data.title}</Typography>
          <Typography className="text-[13px] text-muted">{`${data.audience_label} · ${data.duration}${data.quiz ? ` · quiz de ${data.quiz.questions.length} question(s)` : ''}`}</Typography>
          {data.status === 'published' ? <Typography className="text-[13px] text-muted">{`${compact(data.stats.views)} vues · ${compact(data.stats.likes)} j’aime`}</Typography> : null}
        </View>
      </View>

      <InfoCard icon={data.status === 'published' ? ShieldCheckIcon : WarningIcon} iconColor={statusColor(data.status)} title={data.status_label}>
        <CardText>{EXPLAIN[data.status]}</CardText>
        {data.rejection_reason && data.status !== 'published' ? (
          <Typography className="text-[14px] leading-[20px] text-foreground">{`Motif : ${data.rejection_reason}`}</Typography>
        ) : null}
      </InfoCard>

      <View className="gap-3">
        <SectionTitle>Historique</SectionTitle>
        {data.history.map((h, i) => (
          <View key={i} className="flex-row gap-3">
            <View className="mt-1.5 size-2 rounded-full bg-foreground" />
            <View className="flex-1 gap-0.5">
              <Typography className="font-medium text-[14px] text-foreground">{h.action}</Typography>
              {h.reason ? <Typography className="text-[13px] leading-[18px] text-muted">{`Motif : ${h.reason}`}</Typography> : null}
              <Typography className="text-[12px] text-muted">{when(h.at)}</Typography>
            </View>
          </View>
        ))}
        <View className="flex-row gap-3">
          <View className="mt-1.5 size-2 rounded-full bg-surface-tertiary" />
          <View className="flex-1 gap-0.5">
            <Typography className="font-medium text-[14px] text-foreground">Envoyée en relecture</Typography>
            <Typography className="text-[12px] text-muted">{when(data.submitted_at)}</Typography>
          </View>
        </View>
      </View>

      <FormError>{actionError}</FormError>
      {data.status === 'published' ? <ActionButton onPress={() => router.push({ pathname: '/flux/contenu', params: { id: data.id } })}>Voir la vidéo</ActionButton> : null}
      <ActionButton variant="ghost" onPress={remove}>
        Supprimer cette vidéo
      </ActionButton>
    </Screen>
  );
}
