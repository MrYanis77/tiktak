/**
 * @page Profil public d’un créateur : vidéos publiées, S’abonner, Message, Signaler, Bloquer.
 * Données : GET /api/users/{id} ; POST/DELETE …/follow et …/block ; POST /api/conversations.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { FormError } from '@/components/flow/form-error';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { VideoGrid } from '@/components/flow/video-grid';
import { apiData, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { compact, type Content, type PublicUser } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Creator = PublicUser & { likes_count: number; is_blocked?: boolean; contents: Content[] };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 items-center gap-0.5">
      <Typography className="font-semibold text-[17px] text-foreground">{value}</Typography>
      <Typography className="text-[12px] text-muted">{label}</Typography>
    </View>
  );
}

/** Profil public d'un créateur : vidéos publiées, suivre, écrire. */
export default function CreateurScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const { data, setData, loading, error } = useApi<Creator>(id ? `/users/${id}` : null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading && !data) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!data) {
    return (
      <Screen header={<ScreenHeader back />}>
        <Note>{error ?? 'Profil introuvable.'}</Note>
      </Screen>
    );
  }

  const isMe = user?.id === data.id;

  const follow = async () => {
    const on = !data.is_following;
    try {
      const res = await apiData<{ followers_count: number }>(`/users/${data.id}/follow`, { method: on ? 'POST' : 'DELETE' });
      setData({ ...data, is_following: on, followers_count: res.followers_count });
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  const message = async () => {
    setActionError(null);
    try {
      const conv = await apiData<{ id: number }>('/conversations', { method: 'POST', body: { user_id: data.id } });
      router.push({ pathname: '/messages/[id]', params: { id: String(conv.id) } });
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  // Formulaire de signalement (motif + précisions), partagé avec la messagerie.
  const report = () => router.push({ pathname: '/flux/signaler', params: { id: String(data.id), title: data.pseudo, target: 'user' } });

  const toggleBlock = async () => {
    try {
      const res = await apiData<{ blocked: boolean; message: string }>(`/users/${data.id}/block`, { method: data.is_blocked ? 'DELETE' : 'POST' });
      setData({ ...data, is_blocked: res.blocked, is_following: res.blocked ? false : data.is_following });
      setActionError(res.message);
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  return (
    <Screen header={<ScreenHeader back title={`@${data.pseudo}`} />} contentClassName="gap-6">
      <View className="items-center gap-3">
        <Avatar uri={data.avatar_url} name={data.pseudo} size={88} />
        {data.bio ? <Typography className="text-center text-[14px] leading-[20px] text-muted">{data.bio}</Typography> : null}
      </View>
      <View className="flex-row">
        <Stat value={compact(data.following_count ?? 0)} label="Abonnements" />
        <Stat value={compact(data.followers_count ?? 0)} label="Abonnés" />
        <Stat value={compact(data.likes_count)} label="J’aime" />
      </View>
      {!isMe && (
        <View className="flex-row gap-2">
          <ActionButton variant={data.is_following ? 'secondary' : 'primary'} className="flex-1" onPress={follow}>
            {data.is_following ? 'Suivi' : 'Suivre'}
          </ActionButton>
          <ActionButton variant="secondary" className="flex-1" onPress={message}>
            Message
          </ActionButton>
        </View>
      )}
      <FormError>{actionError}</FormError>
      <View className="-mx-5">
        <VideoGrid items={data.contents} empty="Aucune vidéo publiée." />
      </View>
      {!isMe && (
        <View className="flex-row gap-2">
          <ActionButton variant="ghost" className="flex-1" onPress={report}>
            Signaler ce compte
          </ActionButton>
          <ActionButton variant={data.is_blocked ? 'secondary' : 'ghost'} className="flex-1" onPress={toggleBlock}>
            {data.is_blocked ? 'Débloquer' : 'Bloquer'}
          </ActionButton>
        </View>
      )}
    </Screen>
  );
}
