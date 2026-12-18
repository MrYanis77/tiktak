import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from './avatar';
import { FeedVideo } from './feed-video';
import { BadgeCheckIcon, BookmarkIcon, CheckIcon, ChevronRightIcon, CommentIcon, DotsIcon, HeartIcon, PlayIcon, PlusIcon, QuizIcon, SendIcon, type IconComponent } from './icons';

import { followTarget, toggleFollow, useFollowing } from '@/lib/follows';
import { setViews, toggleContent, useContentState } from '@/lib/content-state';
import { useSession } from '@/lib/session';
import { compact, contentAuthor, type Content } from '@/lib/types';
import { useWatchTime } from '@/lib/use-watch-time';

const shadow = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };

/** Taille de texte adaptée à la largeur de l'écran (petits téléphones : jusqu'à -18 %). */
function useTextScale() {
  const { width } = useWindowDimensions();
  return Math.min(1, Math.max(0.82, width / 430));
}

/** Action de la colonne de droite : icône seule (pleine si active) + compteur. */
function RailAction({
  icon: Icon,
  label,
  count,
  active,
  activeColor = 'white',
  onPress,
}: {
  icon: IconComponent;
  label: string;
  count?: string;
  active?: boolean;
  activeColor?: string;
  onPress?: () => void;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      accessibilityState={{ selected: !!active }}
      hitSlop={6}
      className="items-center gap-1">
      <Icon size={26} solid={active} color={active ? activeColor : 'white'} />
      {count ? (
        <Typography className="font-medium text-[11px] text-white" style={shadow}>
          {count}
        </Typography>
      ) : null}
    </PressableFeedback>
  );
}

/** Créateur en haut de la colonne : avatar (ouvre son profil) + pastille « S'abonner » toujours visible. */
function CreatorAvatar({ content, following, onFollow, canFollow }: { content: Content; following: boolean; onFollow: () => void; canFollow: boolean }) {
  const name = contentAuthor(content);
  const openProfile = content.creator ? () => router.push({ pathname: '/catalogue/createur', params: { id: String(content.creator!.id) } }) : undefined;
  return (
    <View className="mb-2 items-center">
      <PressableFeedback onPress={openProfile} isDisabled={!openProfile} accessibilityRole="link" accessibilityLabel={`Profil de ${name}`}>
        <View className="rounded-full border-2 border-white">
          <Avatar uri={content.by_admin ? null : (content.creator?.avatar_url ?? content.source?.logo_url)} name={name} size={44} />
        </View>
      </PressableFeedback>
      {canFollow ? (
        <PressableFeedback
          onPress={onFollow}
          accessibilityRole="button"
          accessibilityLabel={following ? `Se désabonner de ${name}` : `S’abonner à ${name}`}
          hitSlop={10}
          className={`-mt-3 size-6 items-center justify-center rounded-full ${following ? 'bg-white' : 'bg-[#ff3b5c]'}`}>
          {following ? <CheckIcon size={11} color="#111111" /> : <PlusIcon size={12} color="white" />}
        </PressableFeedback>
      ) : null}
    </View>
  );
}

/**
 * Un contenu du flux en plein écran : visuel, actions à droite, infos et quiz en bas.
 * Le short affiché (`active`) se lit automatiquement, en boucle, sans texte par-dessus ;
 * une pause fait réapparaître le voile gris et les textes. Les autres cartes montrent leur miniature.
 * `child` : profil enfant — ni j'aime, ni commentaires, ni partage, ni abonnement.
 */
export function FeedItem({ content, height, bottomInset, active, child }: { content: Content; height: number; bottomInset: number; active?: boolean; child?: boolean }) {
  const { user } = useSession();
  const insets = useSafeAreaInsets();
  const scale = useTextScale();
  const playsInline = !!active && content.provider === 'youtube' && !!content.embed_url;
  const [paused, setPaused] = useState(false);
  // Revenir sur une vidéo la relance : on oublie la pause précédente.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    setPaused(false);
  }
  const playing = playsInline && !paused;
  // Vue comptée après 3 s : le compteur affiché est mis à jour avec la valeur du serveur.
  useWatchTime(content.id, playing, content.duration_seconds, undefined, (views) => setViews(content, views));

  const state = useContentState(content);
  // Abonnement au créateur, ou à « Admin » pour les vidéos de l'équipe (état partagé entre les cartes).
  const target = child ? null : followTarget(content, user?.id);
  const following = useFollowing(target?.key, target?.initial ?? false);
  const [expanded, setExpanded] = useState(false);

  // Miniature verticale haute définition des Shorts (repli sur la miniature classique).
  const hdThumb = content.youtube_id && content.is_short ? `https://i.ytimg.com/vi/${content.youtube_id}/oardefault.jpg` : null;
  const [thumb, setThumb] = useState(hdThumb ?? content.thumbnail_url);

  const open = () => router.push({ pathname: '/flux/contenu', params: { id: content.id } });

  const follow = () => target && toggleFollow(target.key, following).catch(() => {});

  const name = contentAuthor(content);
  const canFollow = !!target;

  return (
    <View style={{ height }} className="bg-black" accessibilityLabel={`Vidéo : ${content.title}, par ${name}`}>
      {thumb ? (
        <Image
          source={{ uri: thumb }}
          contentFit="cover"
          style={{ position: 'absolute', inset: 0 }}
          onError={() => thumb !== content.thumbnail_url && setThumb(content.thumbnail_url)}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {playsInline && content.youtube_id ? (
        <FeedVideo key={content.id} youtubeId={content.youtube_id} title={content.title} topInset={insets.top + 56} poster={thumb} onPausedChange={setPaused} />
      ) : null}

      {/* Haut : léger dégradé pour garder lisibles les onglets et le bouton son. */}
      <LinearGradient colors={['rgba(0,0,0,0.35)', 'transparent']} locations={[0, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 90 }} pointerEvents="none" />

      {/* Vidéo en lecture : image nette, sans texte. En pause ou à l'arrêt : voile gris + textes. */}
      {!playing ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
          <View style={{ position: 'absolute', inset: 0, backgroundColor: playsInline ? 'rgba(20,20,22,0.45)' : 'transparent' }} />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} locations={[0.45, 1]} style={{ position: 'absolute', inset: 0 }} />
        </Animated.View>
      ) : null}

      {/* En pause : bouton Lecture bien visible au-dessus du voile (le toucher relance la vidéo). */}
      {playsInline && paused ? (
        <View pointerEvents="none" className="absolute self-center rounded-full bg-white/90 p-5" style={{ top: height * 0.38 }}>
          <PlayIcon size={24} solid color="#111111" />
        </View>
      ) : null}

      {content.format === 'video' && !playsInline && (
        <PressableFeedback accessibilityLabel={`Lire « ${content.title} »`} onPress={open} className="absolute self-center rounded-full bg-white/90 p-5" style={{ top: height * 0.38 }}>
          <PlayIcon size={24} solid color="#111111" />
        </PressableFeedback>
      )}

      {/* Actions (toujours visibles) */}
      <View className="absolute right-2.5 items-center gap-5" style={{ bottom: bottomInset + 24 }}>
        <CreatorAvatar content={content} following={following} onFollow={follow} canFollow={canFollow} />
        {!child && (
          <>
            <RailAction icon={HeartIcon} label="J’aime" count={compact(state.likes)} active={state.liked} activeColor="#ff4d5e" onPress={() => toggleContent(content, 'like')} />
            <RailAction icon={CommentIcon} label="Commentaires" count={compact(content.stats.comments)} onPress={open} />
            <RailAction icon={BookmarkIcon} label={state.saved ? 'Gardé' : 'Garder'} count={compact(state.saves)} active={state.saved} onPress={() => toggleContent(content, 'save')} />
            <RailAction icon={SendIcon} label="Partager" count={compact(content.stats.shares)} onPress={() => router.push({ pathname: '/flux/partage', params: { id: content.id } })} />
          </>
        )}
        <RailAction icon={DotsIcon} label="Signaler" onPress={() => router.push({ pathname: '/flux/signaler', params: { id: content.id, title: content.title } })} />
      </View>

      {/* Infos : masquées pendant la lecture, réaffichées en pause. */}
      {!playing ? (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(150)} className="absolute left-4 right-[72px] gap-2" style={{ bottom: bottomInset + 20 }}>
          <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
            <Typography numberOfLines={1} className="flex-shrink font-semibold text-white" style={[shadow, { fontSize: 15 * scale }]}>
              {name}
            </Typography>
            {content.by_admin || content.source?.selected_by_flow ? <BadgeCheckIcon size={14} solid color="white" /> : null}
            {canFollow ? (
              <PressableFeedback
                onPress={follow}
                accessibilityRole="button"
                accessibilityLabel={following ? `Se désabonner de ${name}` : `S’abonner à ${name}`}
                accessibilityState={{ selected: following }}
                className={`h-7 justify-center rounded-full px-3 ${following ? 'border border-white/50' : 'bg-white'}`}>
                <Typography className={`font-semibold text-[12px] ${following ? 'text-white' : 'text-[#111111]'}`}>{following ? 'Abonné' : 'S’abonner'}</Typography>
              </PressableFeedback>
            ) : null}
          </View>

          <Typography numberOfLines={2} onPress={open} className="font-semibold tracking-[-0.3px] text-white" style={[shadow, { fontSize: 17 * scale, lineHeight: 22 * scale }]}>
            {content.title}
          </Typography>
          {content.summary ? (
            <Typography
              numberOfLines={expanded ? 6 : 2}
              onPress={() => setExpanded(!expanded)}
              accessibilityHint={expanded ? 'Réduire la description' : 'Afficher toute la description'}
              className="text-white/90"
              style={[shadow, { fontSize: 13.5 * scale, lineHeight: 19 * scale }]}>
              {content.summary}
            </Typography>
          ) : null}
          <Typography numberOfLines={1} className="text-white/75" style={[shadow, { fontSize: 12 * scale }]}>
            {[content.theme?.label ?? content.format_label, content.duration, `${compact(state.views)} vue${state.views > 1 ? 's' : ''}`, content.by_admin && content.author ? `Vidéo : ${content.author}` : null]
              .filter(Boolean)
              .join(' · ')}
          </Typography>

          <View className="mt-1 flex-row flex-wrap gap-2">
            {/* Fiche complète : sources citées, description, commentaires, recommandations. */}
            <PressableFeedback
              accessibilityRole="link"
              accessibilityLabel={`En savoir plus sur « ${content.title} »`}
              onPress={open}
              className="h-10 flex-row items-center gap-1.5 rounded-full bg-white pl-3.5 pr-2.5">
              <Typography className="font-semibold text-[13px] text-[#111111]">En savoir plus</Typography>
              <ChevronRightIcon size={16} color="#111111" />
            </PressableFeedback>
            {content.has_quiz ? (
              <PressableFeedback
                onPress={() => router.push({ pathname: '/flux/quiz', params: { id: content.id } })}
                accessibilityRole="button"
                accessibilityLabel={`Quiz, ${content.quiz_points ?? 20} points`}
                className="h-10 flex-row items-center gap-2 rounded-full bg-white/20 pl-3 pr-2.5">
                <QuizIcon size={16} color="white" />
                <Typography className="font-semibold text-[13px] text-white">{`Quiz · +${content.quiz_points ?? 20} pts`}</Typography>
                <ChevronRightIcon size={16} color="white" />
              </PressableFeedback>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
