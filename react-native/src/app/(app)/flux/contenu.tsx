/**
 * @page Écran 07 · Fiche contenu : lecteur, j’aime / garder / partager / signaler, S’abonner à l’auteur,
 * quiz, sources citées, recommandations, commentaires et réponses.
 * Données : GET /api/contents/{id}, /comments ; POST /comments (parent_id pour répondre), /like, /save.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Input, PressableFeedback, TextField, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Avatar } from '@/components/flow/avatar';
import { ContentRow, InfoCard, SectionTitle, StatusChip, ThemeChip } from '@/components/flow/bits';
import { ContentPlayer } from '@/components/flow/content-player';
import { FollowButton } from '@/components/flow/follow-button';
import { FormError } from '@/components/flow/form-error';
import { ArrowUpRightIcon, BadgeCheckIcon, BookmarkIcon, ChevronRightIcon, FlagIcon, HeartIcon, HourglassIcon, QuizIcon, SendIcon, type IconComponent } from '@/components/flow/icons';
import { CardText, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { themeFromApi } from '@/components/flow/themes';
import { api, errorMessage } from '@/lib/api';
import { setViews, toggleContent, useContentState } from '@/lib/content-state';
import { useSession } from '@/lib/session';
import { compact, contentAuthor, type ContentDetail, type PublicUser } from '@/lib/types';
import { useApi } from '@/lib/use-api';
import { useWatchTime } from '@/lib/use-watch-time';

type Comment = { id: number; body: string; user: PublicUser; mine: boolean; created_at: string; replies: Comment[] };

function Action({ icon: Icon, label, active, activeColor = 'foreground', onPress }: { icon: IconComponent; label: string; active?: boolean; activeColor?: string; onPress?: () => void }) {
  return (
    <PressableFeedback onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }} className="flex-1 items-center gap-1.5 py-1">
      <Icon size={22} solid={active} color={active ? activeColor : 'foreground'} />
      <Typography className="text-[12px] text-muted">{label}</Typography>
    </PressableFeedback>
  );
}

/** J'aime (avec compteur), Garder, Partager : état partagé avec le flux. */
/** Nombre de vues, mis à jour dès que la vue est comptée. */
function Views({ content }: { content: ContentDetail }) {
  const { views } = useContentState(content);
  return <Typography className="text-[13px] text-muted">{`${compact(views)} vue${views > 1 ? 's' : ''}`}</Typography>;
}

function SocialActions({ content }: { content: ContentDetail }) {
  const state = useContentState(content);
  return (
    <>
      <Action icon={HeartIcon} label={`J’aime · ${compact(state.likes)}`} active={state.liked} activeColor="danger" onPress={() => toggleContent(content, 'like')} />
      <Action icon={BookmarkIcon} label={state.saved ? 'Gardé' : 'Garder'} active={state.saved} onPress={() => toggleContent(content, 'save')} />
      <Action icon={SendIcon} label="Partager" onPress={() => router.push({ pathname: '/flux/partage', params: { id: content.id } })} />
    </>
  );
}

/** Un commentaire et ses actions (répondre, supprimer, signaler). */
function CommentItem({ c, onReply, onChanged, onInfo, reply }: { c: Comment; onReply?: () => void; onChanged: () => void; onInfo: (m: string) => void; reply?: boolean }) {
  return (
    <View className={`flex-row gap-3 ${reply ? 'ml-11' : ''}`}>
      <Avatar uri={c.user.avatar_url} name={c.user.pseudo} size={reply ? 26 : 32} />
      <View className="flex-1 gap-0.5">
        <Typography className="font-semibold text-[13px] text-foreground">{c.user.pseudo}</Typography>
        <Typography className="text-[14px] leading-[20px] text-foreground">{c.body}</Typography>
        <View className="flex-row gap-4">
          {onReply ? (
            <Typography accessibilityRole="button" className="font-medium text-[12px] text-muted" onPress={onReply}>
              Répondre
            </Typography>
          ) : null}
          {c.mine ? (
            <Typography accessibilityRole="button" className="text-[12px] text-muted" onPress={() => api(`/comments/${c.id}`, { method: 'DELETE' }).then(onChanged)}>
              Supprimer
            </Typography>
          ) : (
            <Typography
              accessibilityRole="button"
              className="text-[12px] text-muted"
              onPress={() => api(`/comments/${c.id}/reports`, { method: 'POST', body: { reason: 'inappropriate' } }).then(() => onInfo('Commentaire signalé, merci.'))}>
              Signaler
            </Typography>
          )}
        </View>
      </View>
    </View>
  );
}

function Comments({ contentId }: { contentId: string }) {
  const { data, reload } = useApi<Comment[]>(`/contents/${contentId}/comments`);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!draft.trim()) return;
    try {
      // Une réponse prévient l'auteur du commentaire d'origine (notification).
      await api(`/contents/${contentId}/comments`, { method: 'POST', body: { body: draft.trim(), parent_id: replyTo?.id ?? null } });
      setDraft('');
      setReplyTo(null);
      setError(null);
      void reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <View className="gap-3">
      <SectionTitle>{`Commentaires${data ? ` · ${data.length}` : ''}`}</SectionTitle>
      {replyTo ? (
        <View className="flex-row items-center justify-between rounded-xl bg-surface px-3 py-2">
          <Typography numberOfLines={1} className="flex-1 text-[13px] text-muted">{`Réponse à @${replyTo.user.pseudo}`}</Typography>
          <Typography accessibilityRole="button" className="font-medium text-[13px] text-foreground" onPress={() => setReplyTo(null)}>
            Annuler
          </Typography>
        </View>
      ) : null}
      <View className="flex-row items-center gap-2">
        <TextField className="flex-1">
          <Input
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            maxLength={500}
            placeholder={replyTo ? `Répondre à @${replyTo.user.pseudo}` : 'Ajouter un commentaire'}
            accessibilityLabel={replyTo ? `Répondre à ${replyTo.user.pseudo}` : 'Ajouter un commentaire'}
            placeholderTextColorClassName="accent-field-placeholder"
            className="h-11 min-h-0 rounded-full border-0 bg-surface px-4 text-[15px] text-foreground shadow-none"
          />
        </TextField>
        <ActionButton compact isDisabled={!draft.trim()} onPress={send}>
          Publier
        </ActionButton>
      </View>
      <FormError>{error}</FormError>
      {(data ?? []).map((c) => (
        <View key={c.id} className="gap-2.5">
          <CommentItem c={c} onReply={() => setReplyTo(c)} onChanged={reload} onInfo={setError} />
          {c.replies.map((r) => (
            <CommentItem key={r.id} c={r} reply onChanged={reload} onInfo={setError} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** 07 · Fiche contenu */
export default function FicheContenuScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useSession();
  const isChild = status === 'child';
  const { data: content, loading, error } = useApi<ContentDetail>(id ? `/contents/${id}` : null, { refreshOnFocus: false });
  const [playing, setPlaying] = useState(false);

  useWatchTime(
    content?.id,
    playing || content?.format === 'article',
    content?.duration_seconds ?? 0,
    () => router.replace('/pause'),
    (views) => content && setViews(content, views),
  );

  if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!content) {
    return (
      <Screen header={<ScreenHeader back />}>
        <Note>{error ?? 'Ce contenu est introuvable.'}</Note>
      </Screen>
    );
  }

  const theme = themeFromApi(content.theme);
  const sourceName = content.by_admin ? contentAuthor(content) : (content.source?.name ?? content.creator?.pseudo ?? content.author);

  return (
    <Screen header={<ScreenHeader back />} contentClassName="gap-6">
      {content.quota_reached ? (
        <InfoCard icon={HourglassIcon} title="Quota de vidéos atteint">
          <CardText>Tu as regardé toutes les vidéos prévues aujourd’hui. Reviens demain, ou augmente ton quota depuis ton profil si tu en as vraiment besoin.</CardText>
          <ActionButton variant="secondary" compact onPress={() => router.navigate('/profil')}>
            Ajuster mon quota
          </ActionButton>
        </InfoCard>
      ) : (
        <ContentPlayer content={content} onPlay={() => setPlaying(true)} />
      )}

      <View className="gap-3">
        <View className="flex-row flex-wrap gap-2">
          {theme ? <ThemeChip theme={theme} /> : null}
          {content.status !== 'published' ? <StatusChip color="warning">{content.status_label}</StatusChip> : null}
        </View>
        <Typography className="font-semibold text-[24px] leading-[30px] tracking-[-0.6px] text-foreground">{content.title}</Typography>
        <Views content={content} />
        {content.summary ? <Typography className="text-[15px] leading-[22px] text-muted">{`${content.summary} ${content.audience_label} · ${content.duration}.`}</Typography> : null}
      </View>

      <View className="flex-row border-y border-border py-3">
        {!isChild && <SocialActions content={content} />}
        <Action icon={FlagIcon} label="Signaler" onPress={() => router.push({ pathname: '/flux/signaler', params: { id: content.id, title: content.title } })} />
      </View>

      {content.has_quiz ? (
        <PressableFeedback onPress={() => router.push({ pathname: '/flux/quiz', params: { id: content.id } })} className="flex-row items-center gap-3 rounded-[18px] bg-surface p-4">
          <QuizIcon size={22} />
          <View className="flex-1">
            <Typography className="font-semibold text-[15px] text-foreground">Quiz express</Typography>
            <Typography className="text-[13px] text-muted">{`+${content.quiz_points ?? 20} points pour les bonnes réponses`}</Typography>
          </View>
          <ChevronRightIcon size={18} color="muted" />
        </PressableFeedback>
      ) : null}

      {content.format === 'article' && content.body ? <Typography className="text-[16px] leading-[25px] text-foreground">{content.body}</Typography> : null}

      {/* Auteur (créateur, source ou « Admin ») avec le bouton S'abonner. */}
      {sourceName ? (
        <View className="flex-row items-center gap-3">
        <PressableFeedback
          isDisabled={!content.source && !content.creator}
          onPress={() =>
            content.creator
              ? router.push({ pathname: '/catalogue/createur', params: { id: String(content.creator.id) } })
              : content.source && router.push({ pathname: '/catalogue/source', params: { id: content.source.id } })
          }
          accessibilityRole="link"
          className="flex-1 flex-row items-center gap-3">
          <Avatar uri={content.by_admin ? null : (content.source?.logo_url ?? content.creator?.avatar_url)} name={sourceName} size={44} />
          <View className="flex-1 gap-0.5">
            <View className="flex-row items-center gap-1">
              <Typography className="font-semibold text-[15px] text-foreground">{sourceName}</Typography>
              {content.by_admin || content.source?.selected_by_flow ? <BadgeCheckIcon size={14} solid color="accent" /> : null}
            </View>
            <Typography className="text-[13px] text-muted">
              {content.by_admin
                ? `Vidéo importée par l’équipe${content.author ? ` · Chaîne : ${content.author}` : ''}`
                : content.source
                  ? `${content.author ? `Par ${content.author} · ` : ''}${content.source.selected_by_flow ? 'Source sélectionnée' : 'Source'}`
                  : 'Créateur Tik Tak'}
            </Typography>
          </View>
        </PressableFeedback>
        <FollowButton content={content} name={sourceName} />
        </View>
      ) : null}

      {content.cited_sources.length > 0 && (
        <View className="gap-3">
          <SectionTitle>Sources citées</SectionTitle>
          {content.cited_sources.map((s, i) => (
            <PressableFeedback key={`${s.label}-${i}`} isDisabled={!s.url} onPress={() => s.url && Linking.openURL(s.url)} className="flex-row items-start gap-3">
              <Typography className="w-4 font-medium text-[14px] text-muted">{`${i + 1}.`}</Typography>
              <Typography className="flex-1 text-[14px] leading-[20px] text-foreground">{s.label}</Typography>
              {s.url ? <ArrowUpRightIcon size={14} color="muted" /> : null}
            </PressableFeedback>
          ))}
        </View>
      )}

      {content.recommended.length > 0 && (
        <View className="gap-2">
          <SectionTitle>À voir ensuite</SectionTitle>
          {content.recommended.map((item) => (
            <ContentRow
              key={item.id}
              title={item.title}
              meta={`${contentAuthor(item)} · ${item.duration}`}
              theme={themeFromApi(item.theme)}
              onPress={() => router.push({ pathname: '/flux/contenu', params: { id: item.id } })}
            />
          ))}
        </View>
      )}

      {content.comments_enabled ? <Comments contentId={content.id} /> : <Note>Commentaires désactivés sur ce contenu. Retrouve tes découvertes dans tes sauvegardes.</Note>}
    </Screen>
  );
}
