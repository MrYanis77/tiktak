import { router } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { BackIcon } from './icons';

type ScreenHeaderProps = {
  /** Petite ligne grise au-dessus du titre (ex. « Inscription · étape 1 sur 3 »). */
  eyebrow?: string;
  /** Titre de l'écran (vide : barre de navigation seule). */
  title?: string;
  /** Affiche la flèche « retour ». */
  back?: boolean;
  onBack?: () => void;
  /** Action(s) à droite (IconButton). */
  right?: ReactNode;
};

/** Petite ligne grise au-dessus d'un titre. */
export function Eyebrow({ children }: { children: string }) {
  return <Typography className="font-medium text-[13px] text-muted">{children}</Typography>;
}

/** Grand titre d'écran. */
export function ScreenTitle({ children }: { children: string }) {
  return (
    <Typography className="font-semibold text-[28px] leading-[34px] tracking-[-0.7px] text-foreground">{children}</Typography>
  );
}

/** Logo texte « Tik Tak ». */
export function Wordmark() {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="size-[18px] items-center justify-center rounded-full bg-ink">
        <View className="size-[7px] rounded-full bg-background" />
      </View>
      <Typography className="font-semibold text-[20px] tracking-[-0.6px] text-foreground">Tik Tak</Typography>
    </View>
  );
}

/** En-tête : barre de navigation (retour / actions) puis titre. */
export function ScreenHeader({ eyebrow, title, back, onBack, right }: ScreenHeaderProps) {
  return (
    <View className="px-5 pb-3">
      <View className="h-12 flex-row items-center justify-between">
        {back ? (
          <IconButton
            accessibilityLabel="Retour"
            className="-ml-2.5"
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}>
            <BackIcon size={26} />
          </IconButton>
        ) : (
          <View />
        )}
        <View className="flex-row items-center gap-1">{right}</View>
      </View>
      {eyebrow || title ? (
        <View className="gap-1 pt-1">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          {title ? <ScreenTitle>{title}</ScreenTitle> : null}
        </View>
      ) : null}
    </View>
  );
}

type IconButtonProps = {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel: string;
  className?: string;
  /** Rond gris clair autour de l'icône. */
  filled?: boolean;
};

/** Bouton icône 40 px, sans fond par défaut. */
export function IconButton({ children, onPress, accessibilityLabel, className, filled }: IconButtonProps) {
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`size-10 items-center justify-center rounded-full ${filled ? 'bg-surface' : ''} ${className ?? ''}`}>
      {children}
    </PressableFeedback>
  );
}
