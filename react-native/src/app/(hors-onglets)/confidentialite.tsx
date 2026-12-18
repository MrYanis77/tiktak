/**
 * @page Politique de confidentialité (RGPD) et déclaration d’accessibilité, lisible sans compte. Texte statique.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { useSession } from '@/lib/session';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Données collectées',
    body:
      'E-mail, pseudonyme, date de naissance (pour adapter les contenus à ton âge), thèmes choisis, photo de profil facultative (jamais pour les mineurs), ' +
      'vidéos et quiz que tu publies, commentaires, messages, vidéos regardées et temps passé, réponses aux quiz. ' +
      'Aucune donnée de localisation, aucun contact du téléphone, aucune publicité ciblée.',
  },
  {
    title: 'Pourquoi',
    body:
      'Faire fonctionner ton compte et ton Flux (exécution du service), t’aider à garder le contrôle de ton temps d’écran (quota de vidéos, limite quotidienne), ' +
      'modérer les contenus et protéger les mineurs (obligation légale et intérêt légitime). Tes données ne sont jamais vendues.',
  },
  {
    title: 'Mineurs',
    body:
      'Pas de compte avant 13 ans : un majeur peut créer un profil enfant. Entre 13 et 14 ans, l’accord d’un parent est demandé avant l’activation du compte ' +
      '(article 45 de la loi Informatique et Libertés). Les mineurs n’ont pas de photo publique et ne voient aucun contenu 18+.',
  },
  {
    title: 'Vidéos YouTube',
    body:
      'Les vidéos YouTube sont lues via le mode « confidentialité renforcée » (youtube-nocookie.com) : YouTube ne dépose pas de cookie publicitaire tant que tu ne quittes pas Tik Tak.',
  },
  {
    title: 'Stockage et durée',
    body:
      'Sur ton téléphone, seul ton jeton de connexion est conservé, dans le trousseau sécurisé. Sur nos serveurs, tes données sont gardées tant que ton compte existe ' +
      'et effacées dès sa suppression. Les signalements sont conservés le temps de leur traitement.',
  },
  {
    title: 'Tes droits',
    body:
      'Accès et portabilité : Profil › Paramètres › Exporter mes données. Rectification : Modifier le profil. Effacement : Supprimer mon compte. ' +
      'Tu peux aussi t’opposer à un traitement ou poser une question au support. Si tu estimes que tes droits ne sont pas respectés, tu peux saisir la CNIL (cnil.fr).',
  },
  {
    title: 'Accessibilité',
    body:
      'Tik Tak vise le niveau AA du RGAA / WCAG 2.1 : textes agrandissables, libellés lus par les lecteurs d’écran (VoiceOver, TalkBack), contrastes suffisants, ' +
      'thème clair ou sombre. Signale-nous tout obstacle depuis le support.',
  },
];

/** Politique de confidentialité (RGPD) et déclaration d'accessibilité, visible sans compte. */
export default function ConfidentialiteScreen() {
  const { status } = useSession();
  return (
    <Screen header={<ScreenHeader back title="Confidentialité" />}>
      <Lead>Ce que Tik Tak fait de tes données, en clair.</Lead>
      {SECTIONS.map((s) => (
        <View key={s.title} className="gap-1.5">
          <Typography accessibilityRole="header" className="font-semibold text-[16px] leading-[22px] text-foreground">
            {s.title}
          </Typography>
          <Typography className="text-[15px] leading-[22px] text-muted">{s.body}</Typography>
        </View>
      ))}
      <Note>Contact : support@tiktak.app · Dernière mise à jour : novembre 2026.</Note>
      {status === 'account' ? (
        <ActionButton variant="secondary" onPress={() => router.push('/profil/exporter-mes-donnees')}>
          Exporter mes données
        </ActionButton>
      ) : null}
    </Screen>
  );
}
