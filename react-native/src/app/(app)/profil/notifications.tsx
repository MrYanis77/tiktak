/**
 * @page Notifications de l’espace personnel : décisions de l’équipe (avec motif), messages, commentaires, réponses, abonnés.
 * Données : GET /api/me/notifications (actualisé toutes les 15 s), POST …/{id}/read, POST …/read-all.
 */
import { PressableFeedback, Typography } from 'heroui-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { IconBadge } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { BellIcon, ChatIcon, CommentIcon, FlagIcon, ShieldAlertIcon, UserAddIcon, UserIcon, type IconComponent } from '@/components/flow/icons';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { markAllRead, markRead, notificationHref, openNotification, setUnread, type AppNotification } from '@/lib/notifications';

type Response = { data: AppNotification[]; meta: { unread: number } };

/** Les notifications se rafraîchissent seules tant que l'écran est ouvert. */
const REFRESH_MS = 15_000;

const ICONS: Record<string, { icon: IconComponent; color: string }> = {
  moderation: { icon: ShieldAlertIcon, color: 'warning' },
  account: { icon: UserIcon, color: 'accent' },
  message: { icon: ChatIcon, color: 'accent' },
  comment: { icon: CommentIcon, color: 'success' },
  reply: { icon: CommentIcon, color: 'success' },
  follower: { icon: UserAddIcon, color: 'accent' },
  report: { icon: FlagIcon, color: 'foreground' },
};

const ago = (iso: string | null) => {
  if (!iso) return '';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  if (min < 60 * 24) return `il y a ${Math.round(min / 60)} h`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

/** Profil › Notifications : décisions de l'équipe, messages, commentaires, réponses, abonnés. */
export default function NotificationsScreen() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  // Chargement puis actualisation automatique (aucun rechargement manuel nécessaire).
  useEffect(() => {
    let alive = true;
    const load = () =>
      api<Response>('/me/notifications')
        .then((r) => {
          if (!alive) return;
          setItems(r.data);
          setUnread(r.meta.unread);
          setError(null);
        })
        .catch((e) => alive && setError(errorMessage(e)));
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [version]);

  const unread = items?.filter((n) => !n.read).length ?? 0;
  const setRead = (n: AppNotification, read: boolean) => setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, read } : x)) ?? list);

  const toggle = async (n: AppNotification) => {
    setRead(n, !n.read);
    try {
      await markRead(n, !n.read);
    } catch (e) {
      setRead(n, n.read);
      setError(errorMessage(e));
    }
  };

  const readAll = async () => {
    setItems((list) => list?.map((x) => ({ ...x, read: true })) ?? list);
    try {
      await markAllRead();
    } catch (e) {
      setError(errorMessage(e));
      setVersion((v) => v + 1);
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Notifications" />}>
      <View className="flex-row items-center justify-between gap-3">
        <Lead>{unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est lu.'}</Lead>
        {unread > 0 ? (
          <ActionButton compact variant="secondary" onPress={readAll}>
            Tout marquer comme lu
          </ActionButton>
        ) : null}
      </View>
      <FormError>{error}</FormError>
      {!items && !error ? <ActivityIndicator /> : null}
      {items && items.length === 0 ? (
        <View className="items-center gap-3 py-8">
          <IconBadge icon={BellIcon} size={64} />
          <Note className="text-center">Aucune notification pour le moment. Tu seras prévenu ici des messages, commentaires et décisions de l’équipe Tik Tak.</Note>
        </View>
      ) : null}

      <View className="gap-2">
        {(items ?? []).map((n) => {
          const { icon, color } = ICONS[n.kind] ?? { icon: BellIcon, color: 'foreground' };
          const href = notificationHref(n);
          return (
            <View key={n.id} className={`flex-row gap-3 rounded-[16px] p-3.5 ${n.read ? 'bg-background' : 'bg-surface'}`}>
              <PressableFeedback
                onPress={() => {
                  setRead(n, true);
                  openNotification(n);
                }}
                accessibilityRole={href ? 'link' : 'button'}
                accessibilityLabel={`${n.read ? '' : 'Non lue. '}${n.title}. ${n.body ?? ''}${n.reason ? ` Motif : ${n.reason}` : ''}`}
                className="flex-1 flex-row gap-3">
                <IconBadge icon={icon} color={color} size={38} />
                <View className="flex-1 gap-0.5">
                  <Typography className={`text-[14px] leading-[19px] text-foreground ${n.read ? 'font-medium' : 'font-semibold'}`}>{n.title}</Typography>
                  {n.body ? <Typography className="text-[13px] leading-[18px] text-muted">{n.body}</Typography> : null}
                  {n.reason ? <Typography className="text-[13px] leading-[18px] text-foreground">{`Motif : ${n.reason}`}</Typography> : null}
                  <Typography className="text-[12px] text-muted">{ago(n.created_at)}</Typography>
                </View>
              </PressableFeedback>
              <PressableFeedback
                onPress={() => toggle(n)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={n.read ? 'Marquer comme non lue' : 'Marquer comme lue'}
                className="size-8 items-center justify-center">
                <View className={`size-2.5 rounded-full ${n.read ? 'border border-surface-tertiary' : 'bg-accent'}`} />
              </PressableFeedback>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
