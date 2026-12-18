/**
 * @page Écran 04 · Inscription, étape 3/3 : au moins 3 thèmes, puis création du compte.
 * Données : POST /api/auth/register. Si l’e-mail ou le pseudonyme est refusé, retour à l’étape 1 avec l’erreur.
 */
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';

import { ActionButton } from '@/components/flow/action-button';
import { ProgressTrack } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { Lead } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { ThemeGrid } from '@/components/flow/theme-tile';
import { type ThemeId } from '@/components/flow/tokens';
import { THEMES } from '@/components/flow/themes';
import { ApiError, errorMessage } from '@/lib/api';
import { draft } from '@/lib/registration';
import { useSession } from '@/lib/session';

const MIN_THEMES = 3;

/** 04 · Choix des thèmes (étape 3/3) : envoi de l'inscription. */
export default function ChoixDesThemesScreen() {
  const { register } = useSession();
  const [selected, setSelected] = useState<ThemeId[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toggle = (id: ThemeId) => setSelected((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  const ready = selected.length >= MIN_THEMES;

  const submit = async () => {
    if (!draft.email || !draft.birthdate) return router.replace('/inscription');
    setBusy(true);
    setError(null);
    try {
      const result = await register({
        email: draft.email,
        password: draft.password,
        pseudo: draft.pseudo,
        birthdate: draft.birthdate,
        themes: selected,
        parent_email: draft.parentEmail || undefined,
        accept_terms: draft.acceptTerms,
      });
      if (result === 'pending_consent') return router.replace({ pathname: '/accord-parental', params: { pending: '1' } });
      draft.password = '';
      router.replace('/flux');
    } catch (e) {
      // E-mail / pseudonyme pris entre-temps, mot de passe refusé : retour à l'étape 1, erreur sous le champ.
      if (e instanceof ApiError && (e.field('email') || e.field('pseudo') || e.field('password'))) {
        draft.fieldErrors = { email: e.field('email'), pseudo: e.field('pseudo'), password: e.field('password') };
        return router.dismissTo('/inscription');
      }
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back eyebrow="Étape 3 sur 3" title="Qu’est-ce qui t’inspire ?" />}>
      <ProgressTrack value={1} color="foreground" />
      <Lead>Choisis au moins 3 thèmes. Tu pourras les modifier dans Paramètres.</Lead>

      <ThemeGrid themes={THEMES} selected={selected} onToggle={toggle} />

      <FormError>{error}</FormError>
      <ActionButton isDisabled={!ready || busy} onPress={submit}>
        {busy
          ? 'Création du compte…'
          : ready
            ? `Créer mon compte · ${selected.length} thèmes`
            : `Encore ${MIN_THEMES - selected.length} thème${MIN_THEMES - selected.length > 1 ? 's' : ''}`}
      </ActionButton>
      <Typography className="text-center text-[13px] text-muted">{`${selected.length} sur ${THEMES.length} sélectionnés`}</Typography>
    </Screen>
  );
}
