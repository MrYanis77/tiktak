/**
 * @page Écran 35 · Historique d’un enfant, avec blocage direct d’un contenu. Données : GET …/history, POST/DELETE …/blocked-contents.
 */
import { useLocalSearchParams } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Segmented } from '@/components/flow/segmented';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api } from '@/lib/api';
import type { Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Entry = { content: Content; minutes: number; date: string; blocked: boolean };

/** 35 · Historique enfant, avec blocage direct d'un contenu. */
export default function HistoriqueEnfantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [days, setDays] = useState<'1' | '7'>('1');
  const { data, setData, loading } = useApi<Entry[]>(id ? `/children/${id}/history` : null, { query: { days } });

  const toggle = async (entry: Entry) => {
    setData((data ?? []).map((e) => (e.content.id === entry.content.id ? { ...e, blocked: !e.blocked } : e)));
    await (entry.blocked
      ? api(`/children/${id}/blocked-contents/${entry.content.id}`, { method: 'DELETE' })
      : api(`/children/${id}/blocked-contents`, { method: 'POST', body: { content: entry.content.id } })
    ).catch(() => {});
  };

  return (
    <Screen header={<ScreenHeader back title="Historique" />}>
      <Segmented
        value={days}
        onChange={setDays}
        items={[
          { value: '1', label: 'Aujourd’hui' },
          { value: '7', label: '7 jours' },
        ]}
      />
      {loading && !data ? <ActivityIndicator /> : null}
      <View>
        {(data ?? []).map((item, i) => (
          <View key={`${item.content.id}-${item.date}`} className={`flex-row items-center gap-3 py-3.5 ${i > 0 ? 'border-t border-border' : ''}`}>
            <View className="flex-1 gap-0.5">
              <Typography numberOfLines={2} className={`font-medium text-[15px] leading-[20px] ${item.blocked ? 'text-muted line-through' : 'text-foreground'}`}>
                {item.content.title}
              </Typography>
              <Typography className="text-[13px] text-muted">{`${item.content.source?.name ?? item.content.author ?? ''} · ${item.minutes} min · ${item.date}`}</Typography>
            </View>
            <PressableFeedback onPress={() => toggle(item)} className={`h-8 justify-center rounded-full px-3 ${item.blocked ? 'bg-surface' : 'bg-danger-soft'}`}>
              <Typography className={`font-medium text-[13px] ${item.blocked ? 'text-foreground' : 'text-danger'}`}>{item.blocked ? 'Débloquer' : 'Bloquer'}</Typography>
            </PressableFeedback>
          </View>
        ))}
        {data && data.length === 0 ? <Note>Rien de regardé sur cette période.</Note> : null}
      </View>
      <Note>Historique visible uniquement par le majeur. Le prénom de l’enfant n’est jamais public.</Note>
    </Screen>
  );
}
