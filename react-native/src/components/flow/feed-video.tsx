import { Image } from 'expo-image';
import { PressableFeedback } from 'heroui-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { VolumeIcon, VolumeMuteIcon } from './icons';

import { getMuted, setMuted, useMuted } from '@/lib/playback';

/** Format d'un Short YouTube. */
const RATIO = 9 / 16;

/**
 * Le lecteur est rendu deux fois plus grand puis réduit de moitié : YouTube choisit sa qualité
 * d'après la taille du lecteur, il diffuse donc en HD au lieu de 360p sur un écran de téléphone.
 */
const SUPERSAMPLE = 2;

type Command = 'playVideo' | 'pauseVideo' | 'mute' | 'unMute';

/**
 * Sur téléphone, le lecteur YouTube mobile affiche malgré `controls=0` une barre de progression
 * et des boutons précédent / pause / suivant par-dessus l'image. Ce script, injecté dans l'iframe
 * YouTube (react-native-webview, toutes les frames), cache tout ce qui n'est pas la vidéo elle-même.
 * La lecture reste pilotée par Tik Tak (toucher = pause, bouton son).
 */
const HIDE_YOUTUBE_UI = `(function () {
  if (!/youtube/.test(location.hostname)) return;
  var css = '.html5-video-player > :not(.html5-video-container){display:none!important}'
    + '.ytp-chrome-top,.ytp-chrome-bottom,.ytp-chrome-controls,.ytp-gradient-top,.ytp-gradient-bottom,.ytp-pause-overlay,'
    + '.ytp-watermark,.ytp-large-play-button,.ytp-spinner,.ytp-cued-thumbnail-overlay,.ytp-player-controls,.ytp-progress-bar-container,'
    + '[class*="ytp-mweb"],[class*="ytmCued"],[class*="player-controls"]{display:none!important}'
    + 'video{object-fit:cover}';
  function add() {
    if (document.getElementById('flow-hide-ui')) return;
    var s = document.createElement('style');
    s.id = 'flow-hide-ui';
    s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  add();
  document.addEventListener('DOMContentLoaded', add);
})();
true;`;

const message = (func: Command) => JSON.stringify({ event: 'command', func, args: [] });

/**
 * Short YouTube du flux, en plein écran :
 *  - le lecteur est dimensionné en 9:16 puis agrandi pour couvrir tout l'écran (bords rognés,
 *    jamais de bandes noires), interface YouTube masquée ;
 *  - un toucher met en pause / relance (onPausedChange prévient la carte du flux), le bouton haut-parleur active le son.
 * Sur le web, les navigateurs imposent un démarrage sans le son ; sur téléphone le son est actif.
 */
export function FeedVideo({
  youtubeId,
  title,
  topInset,
  poster,
  onPausedChange,
}: {
  youtubeId: string;
  title: string;
  topInset: number;
  /** Image affichée par-dessus le lecteur pendant la pause (miniature de la vidéo). */
  poster?: string | null;
  onPausedChange?: (paused: boolean) => void;
}) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [paused, setPaused] = useState(false);
  // Préférence de son partagée par toutes les vidéos : activée une fois, elle le reste à la vidéo suivante.
  const muted = useMuted();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const webview = useRef<ComponentRef<typeof WebView>>(null);

  // URL figée au montage : pause et son passent ensuite par l'API du lecteur (pas de rechargement).
  // Sur le web, la lecture démarre toujours sans le son (règle des navigateurs), puis le son est
  // réactivé dès que le lecteur est prêt si l'utilisateur l'avait activé.
  const [src] = useState(
    () =>
      `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&loop=1&playlist=${youtubeId}` +
      `&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&vq=hd1080` +
      (Platform.OS === 'web' || getMuted() ? '&mute=1' : ''),
  );

  // Lecteur chargé : on applique la préférence de son (plusieurs essais, le temps que l'API YouTube réponde).
  const applySound = () => {
    if (getMuted()) return;
    [400, 1200, 2500].forEach((delay) => setTimeout(() => send('unMute'), delay));
  };

  // Taille « cover » : le 9:16 remplit la largeur et la hauteur de l'écran.
  const cover =
    box.width / Math.max(box.height, 1) > RATIO
      ? { width: box.width, height: box.width / RATIO }
      : { width: box.height * RATIO, height: box.height };

  const send = (func: Command) => {
    if (Platform.OS === 'web') {
      frame.current?.contentWindow?.postMessage(message(func), '*');
    } else {
      webview.current?.injectJavaScript(`document.getElementById('p').contentWindow.postMessage(${JSON.stringify(message(func))}, '*'); true;`);
    }
  };

  // En quittant ce short (défilement, changement d'onglet), on coupe le son et la lecture
  // avant de retirer le lecteur : certains WebView Android finissent la lecture en arrière-plan.
  useEffect(() => {
    const iframe = frame.current;
    const view = webview.current;
    return () => {
      const pause = message('pauseVideo');
      const mute = message('mute');
      iframe?.contentWindow?.postMessage(pause, '*');
      view?.injectJavaScript(
        `(function(){var p=document.getElementById('p');if(p){p.contentWindow.postMessage(${JSON.stringify(mute)},'*');p.contentWindow.postMessage(${JSON.stringify(pause)},'*');p.src='about:blank';}})(); true;`,
      );
    };
  }, []);

  const togglePause = () => {
    send(paused ? 'playVideo' : 'pauseVideo');
    setPaused(!paused);
    onPausedChange?.(!paused);
  };

  const toggleSound = () => {
    send(muted ? 'unMute' : 'mute');
    setMuted(!muted);
  };

  // Lecteur natif chargé : on applique la préférence de son (le lecteur ne l'a pas en paramètre d'URL sur le web).
  const onPlayerLoad = () => applySound();

  const scaled = `width:${SUPERSAMPLE * 100}%;height:${SUPERSAMPLE * 100}%;transform:scale(${1 / SUPERSAMPLE});transform-origin:0 0`;
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}iframe{border:0;${scaled}}</style></head><body><iframe id="p" src="${src}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`;

  return (
    <View
      // Fond transparent : la miniature reste visible le temps que le lecteur YouTube se charge.
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
      onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {/* Toujours monté (taille 0 avant la mesure) : les refs existent dès le montage pour l'arrêt au départ. */}
      <View pointerEvents="none" style={{ width: cover.width, height: cover.height, overflow: 'hidden' }}>
        {Platform.OS === 'web' ? (
          <iframe
            ref={frame}
            src={src}
            title={title}
            style={{
              width: `${SUPERSAMPLE * 100}%`,
              height: `${SUPERSAMPLE * 100}%`,
              transform: `scale(${1 / SUPERSAMPLE})`,
              transformOrigin: '0 0',
              // Sinon le conteneur flex ramène la hauteur à 100 % (vidéo réduite de moitié).
              flexShrink: 0,
              border: 0,
              pointerEvents: 'none',
            }}
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={onPlayerLoad}
          />
        ) : (
          <WebView
            ref={webview}
            source={{ html, baseUrl: 'https://tiktak.app' }}
            onLoadEnd={onPlayerLoad}
            // Script injecté aussi dans l'iframe YouTube : masque toute son interface (voir HIDE_YOUTUBE_UI).
            injectedJavaScriptBeforeContentLoaded={HIDE_YOUTUBE_UI}
            injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
            injectedJavaScript={HIDE_YOUTUBE_UI}
            injectedJavaScriptForMainFrameOnly={false}
            pointerEvents="none"
            style={{ flex: 1, backgroundColor: 'transparent' }}
            scrollEnabled={false}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            originWhitelist={['https://*']}
            setSupportMultipleWindows={false}
          />
        )}
      </View>

      {/*
        En pause, YouTube affiche ses propres éléments (barre de progression, bandeau, cadre réduit) qui
        traversaient l'image : on les recouvre par la miniature de la vidéo. Le bouton Lecture est dessiné
        par la carte du flux, au-dessus du voile gris.
      */}
      {paused && poster ? (
        <Image source={{ uri: poster }} contentFit="cover" style={{ position: 'absolute', inset: 0 }} pointerEvents="none" accessibilityIgnoresInvertColors />
      ) : null}

      {/* Toucher l'image : pause / lecture. */}
      <Pressable accessibilityRole="button" accessibilityLabel={paused ? 'Lire la vidéo' : 'Mettre la vidéo en pause'} onPress={togglePause} style={{ position: 'absolute', inset: 0 }} />

      <PressableFeedback
        accessibilityLabel={muted ? 'Activer le son' : 'Couper le son'}
        onPress={toggleSound}
        className="absolute left-4 size-10 items-center justify-center rounded-full bg-black/35"
        style={{ top: topInset }}>
        {muted ? <VolumeMuteIcon size={18} color="white" /> : <VolumeIcon size={18} color="white" />}
      </PressableFeedback>
    </View>
  );
}
