/**
 * @page Écran 02 · Inscription, étape 1/3 : e-mail, mot de passe (règles CNIL), pseudonyme, consentement RGPD.
 * Données : POST /api/auth/check (e-mail / pseudonyme déjà utilisés ?), erreurs affichées sous les champs.
 * Le brouillon (lib/registration) est gardé en mémoire uniquement et envoyé à l’étape 3.
 */
import { router, useFocusEffect } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { AuthSwitch } from '@/components/flow/auth-switch';
import { ProgressTrack } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { CheckIcon } from '@/components/flow/icons';
import { PasswordRules } from '@/components/flow/password-rules';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, ApiError, errorMessage } from '@/lib/api';
import { draft } from '@/lib/registration';
import { isStrongPassword } from '@/lib/types';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<'email' | 'password' | 'pseudo' | 'terms', string>>;

/**
 * 02 · Inscription (étape 1/3). Chaque erreur s'affiche sous son champ ; l'e-mail et le pseudonyme
 * sont vérifiés auprès du serveur avant de continuer (déjà utilisés ?). L'inscription est bloquée tant
 * que tout n'est pas corrigé.
 */
export default function InscriptionScreen() {
  const [email, setEmail] = useState(draft.email);
  const [password, setPassword] = useState(draft.password);
  const [pseudo, setPseudo] = useState(draft.pseudo);
  const [accepted, setAccepted] = useState(draft.acceptTerms);
  // Erreurs revenues de l'envoi final (étape 3), affichées dès le retour sur cet écran.
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clear = (key: keyof Errors) => setErrors((e) => ({ ...e, [key]: undefined }));

  // Retour depuis l'étape 3 après un refus du serveur (e-mail ou pseudonyme pris entre-temps).
  useFocusEffect(
    useCallback(() => {
      const returned = draft.fieldErrors;
      if (!returned) return;
      draft.fieldErrors = undefined;
      setErrors(returned);
    }, []),
  );

  const next = async () => {
    const local: Errors = {};
    if (!email.trim()) local.email = 'Indique ton adresse e-mail.';
    else if (!EMAIL.test(email.trim())) local.email = 'Cette adresse e-mail n’est pas valide.';
    if (!isStrongPassword(password)) local.password = 'Le mot de passe ne respecte pas encore toutes les règles ci-dessous.';
    if (!pseudo) local.pseudo = 'Choisis un pseudonyme.';
    else if (!/^[A-Za-z0-9._-]{3,30}$/.test(pseudo)) local.pseudo = 'Le pseudonyme fait 3 à 30 caractères : lettres, chiffres, points, tirets.';
    if (!accepted) local.terms = 'Accepte les conditions d’utilisation et la politique de confidentialité pour continuer.';
    setErrors(local);
    setError(null);
    if (Object.values(local).some(Boolean)) return;

    // E-mail ou pseudonyme déjà utilisés ? Vérifié tout de suite, pas à la dernière étape.
    setBusy(true);
    try {
      await api('/auth/check', { method: 'POST', body: { email: email.trim(), pseudo } });
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && (e.field('email') || e.field('pseudo'))) {
        return setErrors({ email: e.field('email'), pseudo: e.field('pseudo') });
      }
      return setError(errorMessage(e));
    }
    setBusy(false);

    Object.assign(draft, { email: email.trim().toLowerCase(), password, pseudo, acceptTerms: accepted, fieldErrors: undefined });
    router.push('/date-de-naissance');
  };

  return (
    <Screen header={<ScreenHeader back eyebrow="Étape 1 sur 3" title="Crée ton compte" />}>
      <ProgressTrack value={1 / 3} color="foreground" />
      <AuthSwitch value="inscription" />

      <Field
        label="E-mail"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          clear('email');
        }}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Field
        label="Mot de passe"
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          clear('password');
        }}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        autoCapitalize="none"
      />
      <PasswordRules password={password} />
      <Field
        label="Pseudonyme"
        value={pseudo}
        onChangeText={(t) => {
          setPseudo(t);
          clear('pseudo');
        }}
        error={errors.pseudo}
        autoCapitalize="none"
        hint="Affiché dans le classement, sans photo."
      />

      {/* RGPD : case non pré-cochée, consentement explicite et lien vers la politique. */}
      <View className="gap-1.5">
        <View className="flex-row items-start gap-3">
          <PressableFeedback
            onPress={() => {
              setAccepted(!accepted);
              clear('terms');
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
            accessibilityLabel="J’accepte les conditions d’utilisation et la politique de confidentialité"
            hitSlop={8}
            className={`mt-0.5 size-6 items-center justify-center rounded-md ${accepted ? 'bg-ink' : `border-[1.5px] bg-background ${errors.terms ? 'border-danger' : 'border-surface-tertiary'}`}`}>
            {accepted ? <CheckIcon size={13} color="inkForeground" /> : null}
          </PressableFeedback>
          <Typography
            className="flex-1 text-[14px] leading-[20px] text-foreground"
            onPress={() => {
              setAccepted(!accepted);
              clear('terms');
            }}>
            {'J’accepte les conditions d’utilisation et la '}
            <Typography className="font-semibold text-[14px] leading-[20px] text-accent underline" onPress={() => router.push('/confidentialite')} accessibilityRole="link">
              politique de confidentialité
            </Typography>
            {'.'}
          </Typography>
        </View>
        {errors.terms ? <Typography className="text-[13px] leading-[18px] text-danger">{errors.terms}</Typography> : null}
      </View>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={busy} onPress={next}>
        {busy ? 'Vérification…' : 'Continuer'}
      </ActionButton>
    </Screen>
  );
}
