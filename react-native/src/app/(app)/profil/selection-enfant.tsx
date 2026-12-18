/**
 * @page Écran 30 · Réglages d’un enfant : thèmes, contenus autorisés / bloqués, limite quotidienne. Données : GET/PATCH /api/children/{id}.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { SectionTitle } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { BanIcon, CheckIcon, MinusIcon, PlusIcon } from '@/components/flow/icons';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { ThemeTile } from '@/components/flow/theme-tile';
import { type ThemeId } from '@/components/flow/tokens';
import { THEMES } from '@/components/flow/themes';
import { apiData, errorMessage } from '@/lib/api';
import type { ChildProfile } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** 30 · Sélection enfant : thèmes, contenus autorisés / bloqués, limite quotidienne. */
export default function SelectionEnfantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: child, loading } = useApi<ChildProfile>(id ? `/children/${id}` : null, { refreshOnFocus: false });

  if (loading || !child) return <ActivityIndicator style={{ flex: 1 }} />;
  return <SelectionForm key={child.id} child={child} />;
}

function SelectionForm({ child }: { child: ChildProfile }) {
  const [themes, setThemes] = useState<ThemeId[]>(child.themes ?? []);
  const [limit, setLimit] = useState(child.limit_min);
  const [blocked, setBlocked] = useState<{ id: string; title: string }[]>(child.blocked_contents ?? []);
  const [error, setError] = useState<string | null>(null);

  const toggle = (t: ThemeId) => setThemes((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]));

  const save = async () => {
    setError(null);
    try {
      await apiData(`/children/${child.id}`, {
        method: 'PATCH',
        body: { themes, daily_limit_min: limit, blocked_contents: blocked.map((b) => b.id) },
      });
      router.replace({ pathname: '/profil/ouvrir-profil-enfant', params: { id: String(child.id) } });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back eyebrow={`${child.name} · ${child.age} ans`} title="Ses découvertes" />} contentClassName="gap-7">
      <View className="gap-3">
        <SectionTitle>Thèmes</SectionTitle>
        {[THEMES.slice(0, 3), THEMES.slice(3, 6), THEMES.slice(6, 9)].map((row, i) => (
          <View key={i} className="flex-row gap-2">
            {row.map((t) => (
              <ThemeTile key={t.id} theme={t} selected={themes.includes(t.id)} onPress={() => toggle(t.id)} />
            ))}
          </View>
        ))}
        <Note>Seuls les contenus « Tous publics » de ces thèmes apparaissent · jamais de 13+ ni de 18+.</Note>
      </View>

      {(child.allowed_contents?.length ?? 0) > 0 && (
        <View className="gap-3">
          <SectionTitle>Vidéos autorisées en plus</SectionTitle>
          {child.allowed_contents!.map((c) => (
            <View key={c.id} className="flex-row items-center gap-3">
              <CheckIcon size={14} color="success" />
              <Typography className="flex-1 text-[15px] text-foreground">{c.title}</Typography>
            </View>
          ))}
        </View>
      )}

      <View className="gap-3">
        <SectionTitle>Contenus bloqués</SectionTitle>
        {blocked.map((c) => (
          <View key={c.id} className="flex-row items-center gap-3">
            <BanIcon size={14} color="danger" />
            <Typography className="flex-1 text-[15px] text-foreground">{c.title}</Typography>
            <Typography className="text-[13px] text-accent" onPress={() => setBlocked(blocked.filter((b) => b.id !== c.id))}>
              Débloquer
            </Typography>
          </View>
        ))}
        {blocked.length === 0 ? <Note>Aucun. Tu peux bloquer une vidéo depuis son historique.</Note> : null}
      </View>

      <View className="gap-3">
        <SectionTitle>Limite quotidienne</SectionTitle>
        <View className="flex-row items-center rounded-[18px] bg-surface p-2">
          <PressableFeedback accessibilityLabel="Réduire" onPress={() => setLimit((l) => Math.max(5, l - 5))} className="size-12 items-center justify-center rounded-[14px] bg-background">
            <MinusIcon size={18} />
          </PressableFeedback>
          <Typography className="flex-1 text-center font-semibold text-[20px] text-foreground">{`${limit} min / jour`}</Typography>
          <PressableFeedback accessibilityLabel="Augmenter" onPress={() => setLimit((l) => Math.min(240, l + 5))} className="size-12 items-center justify-center rounded-[14px] bg-background">
            <PlusIcon size={18} />
          </PressableFeedback>
        </View>
        <Note>Lecture interrompue à la limite, reprise possible le lendemain.</Note>
      </View>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={themes.length === 0} onPress={save}>
        Enregistrer
      </ActionButton>
    </Screen>
  );
}
