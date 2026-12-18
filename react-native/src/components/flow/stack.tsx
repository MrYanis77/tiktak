import { Stack } from 'expo-router';

import { useColors } from './tokens';

/** Pile de navigation sans en-tête natif : chaque écran affiche son propre en-tête. */
export function FlowStack() {
  const c = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }} />;
}
