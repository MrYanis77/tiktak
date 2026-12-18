/**
 * @page Layout racine de l’application mobile Tik Tak (Expo Router).
 * Charge la police Inter et les styles (Uniwind + HeroUI Native), applique le thème clair / sombre,
 * et fournit la session (SessionProvider) à tous les écrans. Aucune donnée chargée ici.
 */
import '../global.css';
import '@/components/flow/appearance';

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { HeroUINativeProvider } from 'heroui-native';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useUniwind } from 'uniwind';

import { useColors } from '@/components/flow/tokens';
import { SessionProvider } from '@/lib/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const { theme } = useUniwind();
  const c = useColors();

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.background }}>
      <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false } }}>
        <SessionProvider>
          <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }} />
        </SessionProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}
