/**
 * @page Mes signalements et leur statut (Nouveau, En cours, Traité…). Données : GET /api/me/reports.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { ActivityIndicator, View } from 'react-native';

import { ContentRow, StatusChip } from '@/components/flow/bits';
import { FlagIcon } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import type { ColorName } from '@/components/flow/tokens';
import { useApi } from '@/lib/use-api';

type MyReport = {
  id: number;
  kind: string;
  title: string;
  content_id: string | null;
  reason: string;
  status: 'new' | 'in_progress' | 'resolved' | 'dismissed';
  status_label: string;
  resolution_note: string | null;
  created_at: string | null;
  handled_at: string | null;
};

const STATUS_COLOR: Record<MyReport['status'], ColorName> = {
  new: 'accent',
  in_progress: 'warning',
  resolved: 'success',
  dismissed: 'muted',
};

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '');

/** Mes signalements : ce que j'ai signalé et où en est son traitement par l'équipe de modération. */
export default function SignalementsScreen() {
  const { data, loading, error } = useApi<MyReport[]>('/me/reports');

  return (
    <Screen header={<ScreenHeader back title="Mes signalements" />}>
      <Lead>Chaque signalement est examiné par l’équipe Tik Tak. Tu retrouves ici son statut.</Lead>
      {loading && !data ? <ActivityIndicator /> : null}
      {error ? <Note>{error}</Note> : null}
      {data && data.length === 0 ? <Note>Tu n’as encore rien signalé.</Note> : null}

      <View className="gap-2">
        {(data ?? []).map((r) => (
          <View key={r.id} className="gap-1">
            <ContentRow
              icon={FlagIcon}
              iconColor={STATUS_COLOR[r.status]}
              title={r.title}
              meta={`${r.kind[0].toUpperCase()}${r.kind.slice(1)} · ${r.reason} · ${date(r.created_at)}`}
              onPress={r.content_id ? () => router.push({ pathname: '/flux/contenu', params: { id: r.content_id! } }) : undefined}
              trailing={<StatusChip color={STATUS_COLOR[r.status]}>{r.status_label}</StatusChip>}
            />
            {r.resolution_note ? <Typography className="ml-[66px] text-[13px] leading-[18px] text-muted">{`Réponse de l’équipe : ${r.resolution_note}`}</Typography> : null}
          </View>
        ))}
      </View>
    </Screen>
  );
}
