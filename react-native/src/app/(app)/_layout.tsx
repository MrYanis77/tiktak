/**
 * @page Espace connecté : barre d’onglets (Flux, Explorer, Créer, Messages, Profil).
 * Garde d’accès : invité → connexion ; profil enfant → seuls les écrans de CHILD_ALLOWED ;
 * compte sans droit de création → pas d’onglet Créer. Le serveur applique les mêmes règles.
 */
import { Redirect, usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ActivityIndicator, View } from 'react-native';

import { TabBar } from '@/components/flow/tab-bar';
import { useColors } from '@/components/flow/tokens';
import { useSession } from '@/lib/session';

/** Écrans accessibles dans un profil enfant (le reste renvoie vers son flux). */
const CHILD_ALLOWED = ['/flux/enfant', '/flux/contenu', '/flux/quiz', '/flux/signaler', '/flux/signalement-envoye', '/flux/erreur-video', '/catalogue', '/profil/sortie-code'];

/** Espace connecté : 5 onglets (Flux, Explorer, Créer, Messages, Profil) ; 4 dans un profil enfant. */
export default function AppLayout() {
  const c = useColors();
  const { status, canCreate } = useSession();
  const pathname = usePathname();

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (status === 'guest') return <Redirect href="/connexion" />;

  // Profil enfant : pas de création, pas de messagerie, pas de réglages du parent.
  if (status === 'child' && !CHILD_ALLOWED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return <Redirect href="/flux/enfant" />;
  }
  // Compte sans droit de création (ou création désactivée) : l'onglet Créer est inaccessible.
  if (pathname.startsWith('/creer') && !canCreate) return <Redirect href="/flux" />;

  return (
    <Tabs tabBar={() => <TabBar />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="flux" />
      <Tabs.Screen name="catalogue" />
      <Tabs.Screen name="creer" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profil" />
    </Tabs>
  );
}
