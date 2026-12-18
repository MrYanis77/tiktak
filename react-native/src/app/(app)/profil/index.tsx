/**
 * @page Écran 11 · Profil : statistiques, quota de vidéos (avec messages de prévention), notifications,
 * abonnements, signalements, et grilles Créées / Vues / Gardées / Aimées.
 * Données : GET /api/me, PATCH /api/me/settings (quota), GET /api/me/contents|history|saved|liked.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { ProgressTrack, RowGroup, SettingRow } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { BellIcon, BookmarkIcon, FamilyIcon, FlagIcon, FlameIcon, GridIcon, HeartIcon, SendIcon, SettingsIcon, TrophyIcon, UsersIcon } from '@/components/flow/icons';
import { SafeAreaView } from '@/components/flow/screen';
import { IconButton } from '@/components/flow/screen-header';
import { UnderlineTabs } from '@/components/flow/segmented';
import { VideoGrid } from '@/components/flow/video-grid';
import { VideoQuota } from '@/components/flow/video-quota';
import { apiData, errorMessage } from '@/lib/api';
import { useUnreadNotifications } from '@/lib/notifications';
import { useSession } from '@/lib/session';
import { compact, type ChildProfile, type Content, type Me, type ScreenTime } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Tab = 'creations' | 'vues' | 'sauvegardes' | 'aimees';
type Profile = Me & {
  followers_count: number;
  following_count: number;
  likes_received: number;
  likes_given: number;
  videos_today: number;
  contents_count: number;
  children: ChildProfile[];
  screen_time: ScreenTime;
  weekly: { contents: number; quizzes: number; total_minutes: number; points: number };
  leaderboard: { points: number; rank: number | null };
};

const TAB_PATH: Record<Tab, string> = { creations: '/me/contents', vues: '/me/history', sauvegardes: '/me/saved', aimees: '/me/liked' };

function Stat({ value, label, onPress, hint }: { value: string; label: string; onPress?: () => void; hint?: string }) {
  return (
    <PressableFeedback
      onPress={onPress}
      isDisabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${value} ${label}`}
      accessibilityHint={hint}
      className="flex-1 items-center gap-0.5 py-1">
      <Typography className="font-semibold text-[17px] tracking-[-0.3px] text-foreground">{value}</Typography>
      <Typography className={`text-[12px] ${onPress ? 'text-foreground' : 'text-muted'}`}>{label}</Typography>
    </PressableFeedback>
  );
}

/** 11 · Profil */
export default function ProfilScreen() {
  const { refresh } = useSession();
  const notifications = useUnreadNotifications();
  const { data: me, setData, loading } = useApi<Profile>('/me');
  const [tab, setTab] = useState<Tab>('creations');
  const list = useApi<Content[]>(TAB_PATH[tab]);
  const [error, setError] = useState<string | null>(null);

  if (loading && !me) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!me) return null;

  const st = me.screen_time;
  const childrenNames = me.children.map((c) => c.name).join(' et ');

  const setQuota = async (quota: number) => {
    const before = me.daily_video_quota;
    setData({ ...me, daily_video_quota: quota });
    setError(null);
    try {
      const s = await apiData<{ daily_video_quota: number }>('/me/settings', { method: 'PATCH', body: { daily_video_quota: quota } });
      setData((current) => (current ? { ...current, daily_video_quota: s.daily_video_quota } : current));
      void refresh();
    } catch (e) {
      setData((current) => (current ? { ...current, daily_video_quota: before } : current));
      setError(errorMessage(e));
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <View className="h-12 flex-row items-center justify-between px-5">
        <Typography accessibilityRole="header" className="font-semibold text-[16px] text-foreground">{`@${me.pseudo}`}</Typography>
        <View className="-mr-2.5 flex-row">
          <IconButton
            accessibilityLabel={notifications ? `Notifications, ${notifications} non lue${notifications > 1 ? 's' : ''}` : 'Notifications'}
            onPress={() => router.push('/profil/notifications')}>
            <View>
              <BellIcon size={21} />
              {notifications > 0 ? (
                <View className="absolute -right-2 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-danger px-1">
                  <Typography className="font-bold text-[9px] leading-[11px] text-white">{notifications > 9 ? '9+' : String(notifications)}</Typography>
                </View>
              ) : null}
            </View>
          </IconButton>
          <IconButton accessibilityLabel="Classement" onPress={() => router.push('/profil/classement')}>
            <TrophyIcon size={20} />
          </IconButton>
          <IconButton accessibilityLabel="Paramètres" onPress={() => router.push('/profil/parametres')}>
            <SettingsIcon size={21} />
          </IconButton>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-6 px-5 pb-32 pt-4">
        <View className="items-center gap-3">
          <Avatar uri={me.avatar_url} name={me.pseudo} size={88} />
          <View className="items-center gap-1">
            <Typography className="font-semibold text-[22px] tracking-[-0.5px] text-foreground">{me.name ?? me.pseudo}</Typography>
            <Typography className="text-center text-[14px] leading-[20px] text-muted">{me.bio ?? `${me.profile} · ${me.points} points`}</Typography>
            {me.contents_count > 0 ? (
              <Typography className="text-[13px] text-muted">{`${compact(me.likes_received)} j’aime reçus sur tes vidéos`}</Typography>
            ) : null}
          </View>
        </View>

        <View className="flex-row">
          <Stat value={compact(me.following_count)} label="Abonnements" hint="Voir les comptes que tu suis" onPress={() => router.push('/profil/abonnements')} />
          <Stat value={compact(me.followers_count)} label="Abonnés" />
          <Stat value={compact(me.likes_given)} label="J’aime" hint="Voir les vidéos que tu as aimées" onPress={() => setTab('aimees')} />
        </View>

        <ActionButton variant="secondary" onPress={() => router.push('/profil/modifier')}>
          Modifier le profil
        </ActionButton>

        <PressableFeedback onPress={() => router.push('/flux/fin-de-digest')} className="gap-3 rounded-[18px] bg-surface p-4">
          <View className="flex-row items-center gap-3">
            <FlameIcon size={22} solid color="warning" />
            <View className="flex-1">
              <Typography className="font-semibold text-[15px] text-foreground">{`${me.streak_days} jour${me.streak_days > 1 ? 's' : ''} de suite`}</Typography>
              <Typography className="text-[13px] text-muted">{`+${me.weekly.points} points cette semaine · ${me.weekly.quizzes} quiz`}</Typography>
            </View>
            <Typography className="font-medium text-[13px] text-muted">{`${st.used_min} / ${st.limit_min} min`}</Typography>
          </View>
          <ProgressTrack value={Math.min(1, st.used_min / Math.max(st.limit_min, 1))} />
        </PressableFeedback>

        <VideoQuota quota={me.daily_video_quota} max={me.max_video_quota} seenToday={me.videos_today} teen={me.role === 'teen'} onChange={setQuota} />
        <FormError>{error}</FormError>

        <RowGroup>
          <SettingRow icon={UsersIcon} title="Abonnements" description={`${me.following_count} compte${me.following_count > 1 ? 's' : ''} suivi${me.following_count > 1 ? 's' : ''}`} onPress={() => router.push('/profil/abonnements')} />
          {me.can_have_children && (
            <SettingRow icon={FamilyIcon} title="Profils enfants" description={childrenNames || 'Aucun profil'} onPress={() => router.push('/profil/profils-enfants')} />
          )}
          <SettingRow
            icon={TrophyIcon}
            title="Classement"
            description={me.leaderboard.rank ? `${me.leaderboard.points.toLocaleString('fr-FR')} points · ${me.leaderboard.rank}e` : 'Tu n’apparais pas au classement'}
            onPress={() => router.push('/profil/classement')}
          />
          <SettingRow
            icon={BellIcon}
            title="Notifications"
            description={notifications ? `${notifications} non lue${notifications > 1 ? 's' : ''}` : 'Messages, commentaires, décisions de l’équipe'}
            onPress={() => router.push('/profil/notifications')}
          />
          <SettingRow icon={FlagIcon} title="Mes signalements" description="Contenus signalés et leur statut" onPress={() => router.push('/profil/signalements')} />
          <SettingRow icon={SendIcon} title="Messages" onPress={() => router.navigate('/messages')} />
        </RowGroup>

        <View className="-mx-5">
          <View className="px-5">
            <UnderlineTabs
              stretch
              value={tab}
              onChange={setTab}
              items={[
                { value: 'creations', label: 'Créées', icon: GridIcon },
                { value: 'vues', label: 'Vues', icon: FlameIcon },
                { value: 'sauvegardes', label: 'Gardées', icon: BookmarkIcon },
                { value: 'aimees', label: 'Aimées', icon: HeartIcon },
              ]}
            />
          </View>
          <View className="pt-[3px]">
            {list.loading && !list.data ? (
              <ActivityIndicator className="py-8" />
            ) : (
              <VideoGrid
                items={list.data ?? []}
                empty="Rien à afficher pour l’instant."
                // Mes créations : statut, motif et historique (même si la vidéo n'est pas publiée).
                onOpen={tab === 'creations' ? (item) => router.push({ pathname: '/profil/creation', params: { id: item.id } }) : undefined}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
