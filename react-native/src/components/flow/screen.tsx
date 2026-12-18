import { cn } from 'heroui-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

// SafeAreaView vient d'une librairie tierce : withUniwind lui ajoute `className`.
export const SafeAreaView = withUniwind(RNSafeAreaView);

type ScreenProps = {
  /** En-tête fixe au-dessus de la zone défilable (ScreenHeader). */
  header?: ReactNode;
  /** Pied fixe sous la zone défilable. */
  footer?: ReactNode;
  children: ReactNode;
  /** false : le contenu n'est pas dans une ScrollView. */
  scroll?: boolean;
  contentClassName?: string;
};

/**
 * Gabarit des écrans : zone de sécurité → en-tête → contenu (marges 20, espacement 20).
 * Le contenu remonte au-dessus du clavier (KeyboardAvoidingView) : les formulaires restent visibles.
 */
export function Screen({ header, footer, children, scroll = true, contentClassName }: ScreenProps) {
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      {header}
      {/* Android est « edge-to-edge » (la fenêtre ne se redimensionne plus) : padding sur les deux plateformes. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? (
          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            // pb-32 : espace pour la barre d'onglets.
            contentContainerClassName={cn('gap-5 px-5 pb-32 pt-2', contentClassName)}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive">
            {children}
          </ScrollView>
        ) : (
          <View className={cn('flex-1', contentClassName)}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
