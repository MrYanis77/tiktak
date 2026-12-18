/**
 * @page Écran 13 · Paramètres : apparence, thèmes, limite quotidienne, classement, messages, compte et confidentialité.
 * Données : GET/PATCH /api/me/settings, PUT /api/me/themes.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { setAppearance, useAppearance } from '@/components/flow/appearance';
import { RowGroup, SettingRow } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { ChatIcon, DownloadIcon, ExitIcon, FiltersIcon, HourglassIcon, KeyIcon, MinusIcon, MoonIcon, PlusIcon, ShieldCheckIcon, TrashIcon, TrophyIcon } from '@/components/flow/icons';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { Segmented } from '@/components/flow/segmented';
import { ThemeGrid } from '@/components/flow/theme-tile';
import { Toggle } from '@/components/flow/toggle';
import { type ThemeId } from '@/components/flow/tokens';
import { THEMES } from '@/components/flow/themes';
import { apiData, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

type Settings = { appearance: string; themes: ThemeId[]; daily_limit_min: number; reminder_before_min: number; leaderboard_opt_in: boolean; allow_messages: boolean };

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Typography className="px-1 font-medium text-[13px] text-muted">{title}</Typography>
      {children}
    </View>
  );
}

/** 13 · Paramètres (enregistrés sur le serveur) */
export default function ParametresScreen() {
  const appearance = useAppearance();
  const { logout, refresh } = useSession();
  const { data, setData } = useApi<Settings>('/me/settings', { refreshOnFocus: false });
  const [editThemes, setEditThemes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patch = async (changes: Partial<Settings>) => {
    if (!data) return;
    setData({ ...data, ...changes });
    try {
      setData(await apiData<Settings>('/me/settings', { method: 'PATCH', body: changes }));
      void refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const toggleTheme = async (id: ThemeId) => {
    if (!data) return;
    const themes = data.themes.includes(id) ? data.themes.filter((t) => t !== id) : [...data.themes, id];
    if (themes.length === 0) return;
    setData({ ...data, themes });
    try {
      await apiData('/me/themes', { method: 'PUT', body: { themes } });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const limit = data?.daily_limit_min ?? 45;

  return (
    <Screen header={<ScreenHeader back title="Paramètres" />} contentClassName="gap-6">
      <Group title="Apparence">
        <Segmented
          value={appearance}
          onChange={(v) => {
            setAppearance(v);
            void patch({ appearance: v === 'systeme' ? 'system' : v });
          }}
          items={[
            { value: 'clair', label: 'Clair' },
            { value: 'sombre', label: 'Sombre' },
            { value: 'systeme', label: 'Système' },
          ]}
        />
      </Group>

      <Group title="Mon expérience">
        <RowGroup>
          <SettingRow icon={FiltersIcon} title="Mes thèmes" description={data ? `${data.themes.length} thème(s) dans ton Flux` : ''} onPress={() => setEditThemes(!editThemes)} />
          <SettingRow
            icon={HourglassIcon}
            title="Limite quotidienne"
            description={`${limit} min par jour`}
            trailing={
              <View className="flex-row items-center gap-1">
                <PressableFeedback accessibilityLabel="Réduire" onPress={() => patch({ daily_limit_min: Math.max(5, limit - 5) })} className="size-9 items-center justify-center rounded-full bg-background">
                  <MinusIcon size={16} />
                </PressableFeedback>
                <PressableFeedback accessibilityLabel="Augmenter" onPress={() => patch({ daily_limit_min: Math.min(600, limit + 5) })} className="size-9 items-center justify-center rounded-full bg-background">
                  <PlusIcon size={16} />
                </PressableFeedback>
              </View>
            }
          />
          <SettingRow
            icon={TrophyIcon}
            title="Apparaître au classement"
            description="Pseudonyme seul, sans photo"
            trailing={<Toggle value={!!data?.leaderboard_opt_in} onChange={(v) => patch({ leaderboard_opt_in: v })} accessibilityLabel="Apparaître au classement" />}
          />
          <SettingRow
            icon={ChatIcon}
            title="Messages privés"
            description="Uniquement avec tes abonnements mutuels"
            trailing={<Toggle value={!!data?.allow_messages} onChange={(v) => patch({ allow_messages: v })} accessibilityLabel="Messages privés" />}
          />
        </RowGroup>
        {editThemes && data && (
          <View className="gap-2 pt-2">
            <ThemeGrid themes={THEMES} selected={data.themes} onToggle={toggleTheme} />
            <Typography className="px-1 text-[12px] text-muted">Touche un thème pour l’ajouter ou le retirer de ton Flux (1 minimum).</Typography>
          </View>
        )}
      </Group>
      <FormError>{error}</FormError>

      <Group title="Compte et confidentialité">
        <RowGroup>
          <SettingRow icon={DownloadIcon} title="Exporter mes données" description="CSV ou JSON" onPress={() => router.push('/profil/exporter-mes-donnees')} />
          <SettingRow icon={KeyIcon} title="Changer de mot de passe" onPress={() => router.push('/profil/mot-de-passe')} />
          <SettingRow icon={MoonIcon} title="Faire une pause maintenant" onPress={() => router.push('/pause')} />
          <SettingRow icon={ShieldCheckIcon} title="Confidentialité et accessibilité" description="Tes données, tes droits (RGPD)" onPress={() => router.push('/confidentialite')} />
        </RowGroup>
      </Group>

      <RowGroup>
        <SettingRow
          icon={ExitIcon}
          title="Se déconnecter"
          onPress={async () => {
            await logout();
            router.replace('/connexion');
          }}
        />
        <SettingRow icon={TrashIcon} danger title="Supprimer mon compte" onPress={() => router.push('/profil/supprimer-mon-compte')} />
      </RowGroup>

      <Typography onPress={() => Linking.openURL('https://www.flaticon.com/uicons')} className="text-center text-[12px] leading-[18px] text-muted">
        Tik Tak · version 1.0{'\n'}Icônes : Uicons by Flaticon (Magnific)
      </Typography>
    </Screen>
  );
}
