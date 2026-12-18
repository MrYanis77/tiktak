import { Image } from 'expo-image';
import { Typography } from 'heroui-native';
import { View } from 'react-native';

import { PlusIcon } from './icons';
import { useColors } from './tokens';

type AvatarProps = {
  uri?: string | null;
  /** Nom utilisé pour l'initiale quand il n'y a pas de photo. */
  name?: string;
  size?: number;
  /** Anneau fin couleur accent (créateurs avec nouveauté). */
  ring?: boolean;
  /** Pastille « + » en bas à droite (profil, story). */
  plus?: boolean;
  /** Point vert « en ligne ». */
  online?: boolean;
};

/** Avatar rond (photo, ou initiale sur fond gris). */
export function Avatar({ uri, name, size = 40, ring, plus, online }: AvatarProps) {
  const c = useColors();
  const inset = ring ? 3 : 0;
  const inner = size - inset * 2 - (ring ? 2 : 0);

  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size,
          borderWidth: ring ? 1.5 : 0,
          borderColor: c.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {uri ? (
          <Image source={{ uri }} contentFit="cover" style={{ width: inner, height: inner, borderRadius: size, backgroundColor: c.surfaceSecondary }} />
        ) : (
          <View style={{ width: inner, height: inner, borderRadius: size, backgroundColor: c.surfaceSecondary, alignItems: 'center', justifyContent: 'center' }}>
            <Typography style={{ fontSize: inner * 0.42, color: c.muted }} className="font-semibold">
              {(name ?? '?').slice(0, 1).toUpperCase()}
            </Typography>
          </View>
        )}
      </View>
      {plus && (
        <View
          className="absolute items-center justify-center rounded-full bg-ink"
          style={{ width: size * 0.3, height: size * 0.3, right: 0, bottom: 0, borderWidth: 2, borderColor: c.background }}>
          <PlusIcon size={size * 0.14} color="inkForeground" />
        </View>
      )}
      {online && (
        <View
          className="absolute rounded-full bg-success"
          style={{ width: size * 0.24, height: size * 0.24, right: 0, bottom: 0, borderWidth: 2, borderColor: c.background }}
        />
      )}
    </View>
  );
}
