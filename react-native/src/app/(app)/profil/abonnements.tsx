/**
 * @page Mes abonnements : « Admin » (équipe Tik Tak) et les comptes suivis. Données : GET /api/me/following, POST/DELETE /api/users/{id}/follow et /api/team/follow.
 */
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { FollowButton } from '@/components/flow/follow-button';
import { FormError } from '@/components/flow/form-error';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { apiData, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { PublicUser } from '@/lib/types';
import { useApi } from '@/lib/use-api';

/** Mes abonnements : comptes suivis (profil, ne plus suivre / suivre à nouveau). */
export default function AbonnementsScreen() {
  const { data, loading, error } = useApi<PublicUser[]>('/me/following');
  const { user } = useSession();
  // Comptes retirés pendant la visite de l'écran (on peut les suivre à nouveau).
  const [unfollowed, setUnfollowed] = useState<Set<number>>(new Set());
  const [actionError, setActionError] = useState<string | null>(null);

  const toggle = async (u: PublicUser) => {
    const follow = unfollowed.has(u.id);
    setActionError(null);
    try {
      await apiData(`/users/${u.id}/follow`, { method: follow ? 'POST' : 'DELETE' });
      setUnfollowed((s) => {
        const next = new Set(s);
        if (follow) next.delete(u.id);
        else next.add(u.id);
        return next;
      });
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  const count = (data?.length ?? 0) - unfollowed.size;

  return (
    <Screen header={<ScreenHeader back title="Abonnements" />}>
      <Lead>{data ? `${count} compte${count > 1 ? 's' : ''} suivi${count > 1 ? 's' : ''}. Leurs vidéos apparaissent dans l’onglet Abonnements du Flux.` : ' '}</Lead>
      {loading && !data ? <ActivityIndicator /> : null}
      {error ? <Note>{error}</Note> : null}
      <FormError>{actionError}</FormError>

      {data && data.length === 0 ? (
        <View className="gap-3">
          <Note>Tu ne suis encore aucun créateur. Touche « + » ou « S’abonner » sur une vidéo du Flux.</Note>
          <ActionButton variant="secondary" onPress={() => router.navigate('/catalogue')}>
            Explorer
          </ActionButton>
        </View>
      ) : null}

      <View className="gap-1">
        {/* « Admin » : les vidéos publiées ou importées par l'équipe Tik Tak. */}
        <View className="flex-row items-center gap-3 py-2">
          <Avatar name="Admin" size={48} />
          <View className="flex-1 gap-0.5">
            <Typography className="font-semibold text-[15px] text-foreground">Admin</Typography>
            <Typography numberOfLines={2} className="text-[13px] text-muted">
              Les vidéos sélectionnées et importées par l’équipe Tik Tak
            </Typography>
          </View>
          <FollowButton content={{ by_admin: true, creator: null, team_followed: !!user?.follows_team }} name="Admin" onError={setActionError} />
        </View>
        {(data ?? []).map((u) => {
          const following = !unfollowed.has(u.id);
          return (
            <View key={u.id} className="flex-row items-center gap-3 py-2">
              <PressableFeedback
                accessibilityRole="link"
                accessibilityLabel={`Profil de ${u.pseudo}`}
                onPress={() => router.push({ pathname: '/catalogue/createur', params: { id: String(u.id) } })}
                className="flex-1 flex-row items-center gap-3">
                <Avatar uri={u.avatar_url} name={u.pseudo} size={48} />
                <View className="flex-1 gap-0.5">
                  <Typography numberOfLines={1} className="font-semibold text-[15px] text-foreground">{`@${u.pseudo}`}</Typography>
                  {u.bio ? (
                    <Typography numberOfLines={1} className="text-[13px] text-muted">
                      {u.bio}
                    </Typography>
                  ) : null}
                </View>
              </PressableFeedback>
              <ActionButton compact variant={following ? 'secondary' : 'primary'} onPress={() => toggle(u)} accessibilityLabel={following ? `Ne plus suivre ${u.pseudo}` : `Suivre ${u.pseudo}`}>
                {following ? 'Suivi' : 'Suivre'}
              </ActionButton>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
