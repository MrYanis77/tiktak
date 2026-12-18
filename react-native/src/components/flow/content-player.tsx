import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { PressableFeedback, Typography } from 'heroui-native';
import { createElement, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { PlayIcon } from './icons';

import type { Content } from '@/lib/types';

/**
 * Lecteur intégré YouTube (iframe youtube-nocookie) : <iframe> sur le web, WebView sur téléphone.
 * `loop` relance le short en boucle (comme sur un flux vertical). Sur le web, les navigateurs
 * n'autorisent la lecture automatique que sans le son : le short démarre muet, le son s'active d'un geste.
 */
export function YouTubeFrame({ url, title, loop }: { url: string; title: string; loop?: boolean }) {
  const id = url.match(/embed\/([^?]+)/)?.[1] ?? '';
  const src = `${url}&autoplay=1${loop ? `&loop=1&playlist=${id}` : ''}${Platform.OS === 'web' && loop ? '&mute=1' : ''}`;
  if (Platform.OS === 'web') {
    return createElement('iframe', {
      src,
      title,
      style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 },
      allow: 'autoplay; encrypted-media; picture-in-picture',
      allowFullScreen: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
    });
  }
  // Page HTML locale avec une origine https : YouTube refuse les intégrations sans référent.
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="${src}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;
  return (
    <WebView
      source={{ html, baseUrl: 'https://tiktak.app' }}
      style={{ flex: 1, backgroundColor: '#000' }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo
      javaScriptEnabled
      originWhitelist={['https://*']}
      setSupportMultipleWindows={false}
    />
  );
}

/** Vidéo importée sur le serveur (expo-video). */
function FileVideo({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => p.play());
  return <VideoView player={player} style={{ flex: 1 }} contentFit="contain" nativeControls allowsPictureInPicture />;
}

/**
 * Lecteur d'un contenu : miniature + bouton lecture, puis la vidéo (YouTube ou fichier).
 * Les articles n'affichent que la miniature.
 */
export function ContentPlayer({ content, onPlay }: { content: Content; onPlay?: () => void }) {
  const [playing, setPlaying] = useState(false);
  const playable = (content.provider === 'youtube' && !!content.embed_url) || (content.provider === 'upload' && !!content.video_url);

  return (
    // Shorts : lecteur vertical 9:16 centré ; vidéos longues : 16:9 pleine largeur.
    <View className={`overflow-hidden rounded-[18px] bg-black ${content.is_short ? 'aspect-[9/16] w-[72%] self-center' : 'aspect-video'}`}>
      {playing && content.provider === 'youtube' && content.embed_url ? (
        <YouTubeFrame url={content.embed_url} title={content.title} />
      ) : playing && content.provider === 'upload' && content.video_url ? (
        <FileVideo url={content.video_url} />
      ) : (
        <>
          {content.thumbnail_url ? <Image source={{ uri: content.thumbnail_url }} contentFit="cover" style={{ position: 'absolute', inset: 0 }} /> : null}
          <LinearGradient colors={['rgba(0,0,0,0.25)', 'transparent', 'rgba(0,0,0,0.6)']} style={{ position: 'absolute', inset: 0 }} />
          <View className="flex-1 justify-between p-3.5">
            <Typography className="font-medium text-[12px] text-white">{`${content.format_label} · ${content.duration}`}</Typography>
            {playable ? (
              <PressableFeedback
                accessibilityLabel="Lire la vidéo"
                onPress={() => {
                  setPlaying(true);
                  onPlay?.();
                }}
                className="size-14 items-center justify-center self-center rounded-full bg-white">
                <PlayIcon size={20} solid color="#111111" />
              </PressableFeedback>
            ) : (
              <View />
            )}
            <View />
          </View>
        </>
      )}
    </View>
  );
}
