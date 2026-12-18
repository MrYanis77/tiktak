/**
 * @page Écrans hors onglets (connexion, inscription, accord parental, pause, confidentialité) :
 * pile de navigation simple, barre d’onglets affichée mais désactivée.
 */
import { Stack } from 'expo-router';
import { View } from 'react-native';

import { TabBar } from '@/components/flow/tab-bar';
import { useColors } from '@/components/flow/tokens';

/** Écrans d'authentification et de pause : la barre d'onglets reste visible mais inactive. */
export default function AuthLayout() {
  const c = useColors();
  return (
    <View className="flex-1 bg-background">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }} />
      <TabBar disabled />
    </View>
  );
}
