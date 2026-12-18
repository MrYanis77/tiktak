/**
 * @page Point d’entrée « / » : redirige vers le Flux (compte connecté), le flux enfant (profil enfant)
 * ou la connexion (invité), selon l’état de la session.
 */
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useSession } from '@/lib/session';

// Point d'entrée : connexion (01), flux du compte (05) ou flux du profil enfant (32).
export default function Index() {
  const { status } = useSession();

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (status === 'child') return <Redirect href="/flux/enfant" />;
  if (status === 'account') return <Redirect href="/flux" />;
  return <Redirect href="/connexion" />;
}
