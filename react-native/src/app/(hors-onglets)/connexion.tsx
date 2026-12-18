/**
 * @page Écran 01 · Connexion à l’application (comptes majeurs et mineurs).
 * Données : POST /api/auth/login (via useSession().login), jeton Sanctum gardé dans le trousseau.
 * Un compte administrateur est refusé par l’API (code admin_account) : on propose alors la connexion au back-office.
 */
import { Link, router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { AuthSwitch } from '@/components/flow/auth-switch';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { Wordmark } from '@/components/flow/screen-header';
import { ApiError, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';

/** 01 · Connexion */
export default function ConnexionScreen() {
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [admin, setAdmin] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      router.replace('/flux');
    } catch (e) {
      setError(errorMessage(e));
      // Compte administrateur : on propose directement la connexion au back-office.
      setAdmin(e instanceof ApiError && e.code === 'admin_account');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen contentClassName="gap-6 pt-6">
      <Wordmark />

      <View className="gap-2 pt-6">
        <Typography className="font-semibold text-[32px] leading-[38px] tracking-[-1px] text-foreground">Un sujet.{'\n'}Un déclic.{'\n'}Chaque jour.</Typography>
        <Typography className="text-[15px] leading-[22px] text-muted">Apprends à ton rythme, avec des sources fiables.</Typography>
      </View>

      <AuthSwitch value="connexion" />

      <View className="gap-4">
        <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
        <View className="items-end">
          <Link href="/mot-de-passe-oublie">
            <Typography className="font-medium text-[14px] text-foreground">Mot de passe oublié ?</Typography>
          </Link>
        </View>
      </View>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={busy || !email || !password} onPress={submit}>
        {busy ? 'Connexion…' : 'Se connecter'}
      </ActionButton>
      {admin ? (
        <ActionButton variant="secondary" onPress={() => router.push('/connexion-admin')}>
          Aller à la connexion administrateur
        </ActionButton>
      ) : null}
      <Note className="text-center">Tes données restent privées. Consulte la politique de confidentialité.</Note>
      {/* Accès au back-office pour l'équipe Tik Tak. */}
      <Typography accessibilityRole="link" onPress={() => router.push('/connexion-admin')} className="text-center font-medium text-[14px] text-muted underline">
        Espace administrateur
      </Typography>
    </Screen>
  );
}
