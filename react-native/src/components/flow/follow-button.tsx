import { useState } from 'react';

import { ActionButton } from './action-button';

import { errorMessage } from '@/lib/api';
import { followTarget, toggleFollow, useFollowing } from '@/lib/follows';
import { useSession } from '@/lib/session';
import type { Content } from '@/lib/types';

/**
 * Bouton « S'abonner » / « Abonné » d'un contenu : suit son créateur, ou « Admin » (l'équipe Tik Tak)
 * pour les vidéos importées. Rien n'est affiché pour mes propres vidéos ni dans un profil enfant.
 */
export function FollowButton({ content, name, onError }: { content: Pick<Content, 'by_admin' | 'creator' | 'team_followed'>; name: string; onError?: (message: string) => void }) {
  const { user, status } = useSession();
  const target = status === 'account' ? followTarget(content, user?.id) : null;
  const following = useFollowing(target?.key, target?.initial ?? false);
  const [busy, setBusy] = useState(false);

  if (!target) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      await toggleFollow(target.key, following);
    } catch (e) {
      onError?.(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActionButton
      compact
      variant={following ? 'secondary' : 'primary'}
      isDisabled={busy}
      onPress={toggle}
      accessibilityLabel={following ? `Se désabonner de ${name}` : `S’abonner à ${name}`}>
      {following ? 'Abonné' : 'S’abonner'}
    </ActionButton>
  );
}
