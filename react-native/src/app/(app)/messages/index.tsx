/**
 * @page Onglet Messages : conversations privées (abonnement mutuel, jamais entre majeur et mineur).
 * Données : GET /api/conversations, GET /api/me/following, POST /api/conversations.
 */
import { router } from 'expo-router';
import { Input, PressableFeedback, TextField, Typography } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/flow/avatar';
import { FormError } from '@/components/flow/form-error';
import { SearchIcon } from '@/components/flow/icons';
import { Note } from '@/components/flow/result-card';
import { SafeAreaView } from '@/components/flow/screen';
import { ScreenTitle } from '@/components/flow/screen-header';
import { apiData, errorMessage } from '@/lib/api';
import type { PublicUser } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Conversation = { id: number; user: PublicUser | null; last: string | null; last_at: string | null; unread: number };

function when(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

/**
 * Messages — conversations privées. Règles appliquées par le serveur : abonnement mutuel,
 * pas d'échange entre majeurs et mineurs, aucun accès pour les profils enfants.
 */
export default function MessagesScreen() {
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const conversations = useApi<Conversation[]>('/conversations');
  const following = useApi<PublicUser[]>('/me/following');

  const list = (conversations.data ?? []).filter((c) => (c.user?.pseudo ?? '').toLowerCase().includes(query.toLowerCase()));
  const startable = (following.data ?? []).filter((u) => !(conversations.data ?? []).some((c) => c.user?.id === u.id));

  const start = async (user: PublicUser) => {
    setError(null);
    try {
      const conv = await apiData<{ id: number }>('/conversations', { method: 'POST', body: { user_id: user.id } });
      router.push({ pathname: '/messages/[id]', params: { id: String(conv.id) } });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-6 pb-32 pt-4" keyboardShouldPersistTaps="handled">
        <View className="gap-4 px-5">
          <ScreenTitle>Messages</ScreenTitle>
          <TextField>
            <View className="h-12 flex-row items-center gap-2.5 rounded-[14px] bg-surface px-4">
              <SearchIcon size={18} color="muted" />
              <Input
                value={query}
                onChangeText={setQuery}
                placeholder="Rechercher"
                placeholderTextColorClassName="accent-field-placeholder"
                className="min-h-0 flex-1 border-0 bg-transparent px-0 text-[15px] text-foreground shadow-none"
              />
            </View>
          </TextField>
        </View>

        {startable.length > 0 && (
          <View className="gap-2">
            <Typography className="px-5 text-[13px] font-medium text-muted">Écrire à un abonnement</Typography>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-4 px-5">
              {startable.map((u) => (
                <PressableFeedback key={u.id} onPress={() => start(u)} className="w-16 items-center gap-1.5">
                  <Avatar uri={u.avatar_url} name={u.pseudo} size={60} ring />
                  <Typography numberOfLines={1} className="text-[11px] text-foreground">
                    {u.pseudo}
                  </Typography>
                </PressableFeedback>
              ))}
            </ScrollView>
          </View>
        )}

        <View className="px-5">
          <FormError>{error ?? conversations.error}</FormError>
          {list.map((c) => (
            <PressableFeedback key={c.id} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: String(c.id) } })} className="flex-row items-center gap-3.5 py-3">
              <Avatar uri={c.user?.avatar_url} name={c.user?.pseudo} size={52} />
              <View className="flex-1 gap-0.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Typography numberOfLines={1} className={`flex-1 text-[15px] text-foreground ${c.unread ? 'font-semibold' : 'font-medium'}`}>
                    {c.user?.pseudo ?? 'Compte supprimé'}
                  </Typography>
                  <Typography className={`text-[12px] ${c.unread ? 'font-medium text-accent' : 'text-muted'}`}>{when(c.last_at)}</Typography>
                </View>
                <View className="flex-row items-center gap-2">
                  <Typography numberOfLines={1} className={`flex-1 text-[14px] ${c.unread ? 'text-foreground' : 'text-muted'}`}>
                    {c.last ?? 'Nouvelle conversation'}
                  </Typography>
                  {c.unread > 0 && <View className="size-2.5 rounded-full bg-accent" />}
                </View>
              </View>
            </PressableFeedback>
          ))}
          {conversations.data && list.length === 0 ? (
            <Note>Aucune conversation. Vous devez vous suivre mutuellement pour échanger des messages privés.</Note>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
