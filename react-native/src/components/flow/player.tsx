import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ExpandIcon, PauseIcon, PlayIcon } from './icons';

type PlayerProps = {
  /** Résultat d'un require() d'image locale. */
  image: number;
  label: string;
  /** Position et durée en secondes. */
  position: number;
  duration: number;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Lecteur vidéo intégré : visuel, bouton lecture blanc, piste et minutage. */
export function Player({ image, label, position, duration }: PlayerProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <View className="aspect-video justify-between overflow-hidden rounded-[18px] bg-surface p-3.5">
      <Image source={image} contentFit="cover" style={{ position: 'absolute', inset: 0 }} />
      <LinearGradient colors={['rgba(0,0,0,0.25)', 'transparent', 'rgba(0,0,0,0.6)']} style={{ position: 'absolute', inset: 0 }} />

      <View className="flex-row items-center justify-between">
        <Typography className="font-medium text-[12px] text-white">{label}</Typography>
        <PressableFeedback accessibilityLabel="Plein écran" className="size-8 items-center justify-center">
          <ExpandIcon size={15} color="white" />
        </PressableFeedback>
      </View>

      <PressableFeedback
        accessibilityLabel={playing ? 'Pause' : 'Lire'}
        onPress={() => setPlaying(!playing)}
        className="size-14 items-center justify-center self-center rounded-full bg-white">
        {playing ? <PauseIcon size={20} solid color="#111111" /> : <PlayIcon size={20} solid color="#111111" />}
      </PressableFeedback>

      <View className="gap-1.5">
        <View className="h-[3px] overflow-hidden rounded-full bg-white/30">
          <View className="h-[3px] rounded-full bg-white" style={{ width: `${(position / duration) * 100}%` }} />
        </View>
        <View className="flex-row justify-between">
          <Typography className="text-[11px] text-white">{fmt(position)}</Typography>
          <Typography className="text-[11px] text-white/70">{fmt(duration)}</Typography>
        </View>
      </View>
    </View>
  );
}
