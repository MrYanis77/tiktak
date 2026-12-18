/**
 * @page Connexion administrateur : ouvre la page de connexion du back-office web (/admin/login),
 * servie à la même adresse que l’API grâce au relais Metro en développement.
 */
import * as WebBrowser from 'expo-web-browser';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { InfoCard } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { ShieldCheckIcon } from '@/components/flow/icons';
import { CardText, Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { BACK_OFFICE_LOGIN_URL } from '@/lib/api';

/**
 * Connexion administrateur.
 *
 * Les comptes administrateurs n'utilisent pas l'application grand public : ils se connectent au
 * back-office web (modération, contenus, comptes). Cet écran ouvre sa page de connexion, servie à la
 * même adresse que l'API — en développement, Metro relaie /admin vers Laravel, ce qui la rend
 * accessible depuis le téléphone (même à travers le tunnel Expo).
 */
export default function ConnexionAdminScreen() {
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    setError(null);
    try {
      if (Platform.OS === 'web') {
        window.open(BACK_OFFICE_LOGIN_URL, '_blank', 'noopener');
      } else {
        await WebBrowser.openBrowserAsync(BACK_OFFICE_LOGIN_URL);
      }
    } catch {
      // Navigateur intégré indisponible : on passe par le navigateur du téléphone.
      Linking.openURL(BACK_OFFICE_LOGIN_URL).catch(() => setError('Impossible d’ouvrir le back-office. Vérifie que le serveur Laravel est lancé.'));
    }
  };

  return (
    <Screen header={<ScreenHeader back title="Espace administrateur" />}>
      <Lead>Les administrateurs gèrent Tik Tak depuis le back-office web : vidéos à valider, signalements, comptes, catégories.</Lead>

      <InfoCard icon={ShieldCheckIcon} iconColor="success" title="Connexion sécurisée">
        <CardText>Connecte-toi avec ton e-mail et ton mot de passe d’administrateur. L’accès est réservé aux comptes administrateurs et chaque action est enregistrée dans le journal d’activité.</CardText>
      </InfoCard>

      <ActionButton onPress={open}>Ouvrir la connexion administrateur</ActionButton>
      <FormError>{error}</FormError>

      <View className="gap-1">
        <Note>Adresse du back-office :</Note>
        <Typography selectable className="text-[13px] text-foreground">
          {BACK_OFFICE_LOGIN_URL}
        </Typography>
      </View>
      <Note>Mot de passe oublié ou premier accès : sur le serveur, lance « php artisan tiktak:admin » pour définir le mot de passe administrateur.</Note>
    </Screen>
  );
}
