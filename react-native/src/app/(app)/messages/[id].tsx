/**
 * @page Conversation : nouveaux messages relevés toutes les 5 s, signaler un message (appui long) ou le compte,
 * bloquer / débloquer. Données : GET/POST /api/conversations/{id}/messages, POST /api/users/{id}/block.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Input, PressableFeedback, TextField, Typography } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { FormError } from '@/components/flow/form-error';
import { BackIcon, BanIcon, FlagIcon, SendIcon } from '@/components/flow/icons';
import { SafeAreaView } from '@/components/flow/screen';
import { IconButton } from '@/components/flow/screen-header';
import { api, apiData, errorMessage } from '@/lib/api';
import type { PublicUser } from '@/lib/types';

type Message = { id: number; body: string; mine: boolean; created_at: string };

const POLL_MS = 5000;

/** Conversation — mes bulles en encre, celles de l'autre en gris clair. Nouveaux messages toutes les 5 s. */
export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [other, setOther] = useState<PublicUser | null>(null);
  const [blocked, setBlocked] = useState({ byMe: false, me: false });
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const lastId = useRef(0);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await apiData<{ user: PublicUser | null; blocked_by_me: boolean; blocked_me: boolean; messages: Message[] }>(`/conversations/${id}/messages`, {
          query: { after_id: lastId.current || undefined },
        });
        if (!alive) return;
        setOther(res.user);
        setBlocked((b) => (b.byMe === res.blocked_by_me && b.me === res.blocked_me ? b : { byMe: res.blocked_by_me, me: res.blocked_me }));
        if (res.messages.length) {
          lastId.current = res.messages[res.messages.length - 1].id;
          setMessages((m) => [...m, ...res.messages.filter((x) => !m.some((y) => y.id === x.id))]);
        }
      } catch (e) {
        if (alive) setError(errorMessage(e));
      }
    };
    void load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [id]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    try {
      const m = await apiData<Message>(`/conversations/${id}/messages`, { method: 'POST', body: { body } });
      lastId.current = Math.max(lastId.current, m.id);
      setMessages((list) => [...list, m]);
      setError(null);
    } catch (e) {
      setDraft(body);
      setError(errorMessage(e));
    }
  };

  const report = async (m: Message) => {
    try {
      await api(`/messages/${m.id}/reports`, { method: 'POST', body: { reason: 'harassment' } });
      setError('Message signalé à l’équipe Tik Tak.');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  /** Bloquer / débloquer : un compte bloqué ne peut plus écrire ni suivre la personne qui l'a bloqué. */
  const toggleBlock = async () => {
    if (!other) return;
    setConfirmBlock(false);
    try {
      const res = await apiData<{ blocked: boolean; message: string }>(`/users/${other.id}/block`, { method: blocked.byMe ? 'DELETE' : 'POST' });
      setBlocked((b) => ({ ...b, byMe: res.blocked }));
      setError(res.message);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const canWrite = !blocked.byMe && !blocked.me;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <View className="h-14 flex-row items-center gap-2 border-b border-border px-3">
        <IconButton accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/messages'))}>
          <BackIcon size={26} />
        </IconButton>
        <Avatar uri={other?.avatar_url} name={other?.pseudo} size={36} />
        <PressableFeedback className="ml-1 flex-1" onPress={() => other && router.push({ pathname: '/catalogue/createur', params: { id: String(other.id) } })}>
          <Typography numberOfLines={1} className="font-semibold text-[15px] text-foreground">
            {other?.pseudo ?? '…'}
          </Typography>
          <Typography className="text-[12px] text-muted">Voir le profil</Typography>
        </PressableFeedback>
        <IconButton
          accessibilityLabel={`Signaler ${other?.pseudo ?? 'ce compte'}`}
          onPress={() => other && router.push({ pathname: '/flux/signaler', params: { id: String(other.id), title: other.pseudo, target: 'user' } })}>
          <FlagIcon size={19} />
        </IconButton>
        <IconButton
          accessibilityLabel={blocked.byMe ? `Débloquer ${other?.pseudo ?? 'ce compte'}` : `Bloquer ${other?.pseudo ?? 'ce compte'}`}
          onPress={() => (blocked.byMe ? toggleBlock() : setConfirmBlock(true))}>
          <BanIcon size={19} color={blocked.byMe ? 'danger' : 'foreground'} />
        </IconButton>
      </View>

      {confirmBlock ? (
        <View className="gap-2 border-b border-border bg-surface px-4 py-3" accessibilityLiveRegion="polite">
          <Typography className="font-semibold text-[14px] text-foreground">{`Bloquer @${other?.pseudo} ?`}</Typography>
          <Typography className="text-[13px] leading-[18px] text-muted">
            Il ne pourra plus t’écrire ni te suivre, et vos abonnements mutuels seront retirés. Il n’est pas prévenu. Tu pourras le débloquer à tout moment.
          </Typography>
          <View className="flex-row gap-2">
            <ActionButton compact variant="danger" className="flex-1" onPress={toggleBlock}>
              Bloquer
            </ActionButton>
            <ActionButton compact variant="secondary" className="flex-1" onPress={() => setConfirmBlock(false)}>
              Annuler
            </ActionButton>
          </View>
        </View>
      ) : null}

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} showsVerticalScrollIndicator={false} contentContainerClassName="gap-1.5 px-4 py-5">
          {messages.map((m) =>
            m.mine ? (
              <View key={m.id} className="max-w-[78%] self-end rounded-[20px] rounded-br-[6px] bg-ink px-3.5 py-2.5">
                <Typography className="text-[15px] leading-[21px] text-ink-foreground">{m.body}</Typography>
              </View>
            ) : (
              <PressableFeedback key={m.id} onLongPress={() => report(m)} accessibilityHint="Appui long pour signaler" className="max-w-[78%] self-start rounded-[20px] rounded-bl-[6px] bg-surface px-3.5 py-2.5">
                <Typography className="text-[15px] leading-[21px] text-foreground">{m.body}</Typography>
              </PressableFeedback>
            ),
          )}
          {messages.length === 0 ? <Typography className="self-center text-[13px] text-muted">Dites bonjour 👋</Typography> : null}
        </ScrollView>

        <View className="gap-1 border-t border-border px-3 pb-24 pt-2.5">
          <FormError>{error}</FormError>
          {!canWrite ? (
            <View className="gap-2 py-1">
              <Typography className="text-center text-[13px] leading-[18px] text-muted">
                {blocked.byMe ? `Tu as bloqué @${other?.pseudo}. Il ne peut plus te contacter.` : 'Tu ne peux plus écrire à ce compte.'}
              </Typography>
              {blocked.byMe ? (
                <ActionButton compact variant="secondary" onPress={toggleBlock}>
                  Débloquer
                </ActionButton>
              ) : null}
            </View>
          ) : (
          <View className="flex-row items-center gap-2">
            <FlagIcon size={14} color="muted" />
            <TextField className="flex-1">
              <Input
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={send}
                maxLength={2000}
                placeholder="Message"
                placeholderTextColorClassName="accent-field-placeholder"
                className="h-10 min-h-0 rounded-full border-0 bg-surface px-4 text-[15px] text-foreground shadow-none"
              />
            </TextField>
            <PressableFeedback
              accessibilityLabel="Envoyer"
              onPress={send}
              isDisabled={!draft.trim()}
              className={`size-10 items-center justify-center rounded-full ${draft.trim() ? 'bg-ink' : 'bg-surface'}`}>
              <SendIcon size={17} color={draft.trim() ? 'inkForeground' : 'muted'} />
            </PressableFeedback>
          </View>
          )}
          <Typography className="text-[11px] text-muted">Appui long sur un message pour le signaler. Drapeau : signaler le compte · cercle barré : bloquer.</Typography>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
