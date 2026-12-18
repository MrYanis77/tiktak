/**
 * @page Écran 36 · Signaler un contenu, ou un compte (target=user, depuis la messagerie ou un profil).
 * Données : POST /api/contents/{id}/reports ou /api/users/{id}/reports → page Signalements du back-office.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ChoiceRow, SectionTitle } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { Lead, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';

type Reason = { id: string; label: string; description: string };

/** Motifs = App\Enums\ReportReason. */
const CONTENT_REASONS: Reason[] = [
  { id: 'inappropriate', label: 'Contenu inadapté à l’âge', description: 'Trop complexe ou choquant pour le public indiqué' },
  { id: 'misleading', label: 'Information trompeuse', description: 'Source douteuse ou faits inexacts' },
  { id: 'violent', label: 'Contenu violent ou choquant', description: 'Images ou propos difficiles' },
  { id: 'hateful', label: 'Propos haineux', description: 'Insultes, discriminations' },
  { id: 'spam', label: 'Spam ou publicité', description: 'Contenu commercial ou répétitif' },
  { id: 'other', label: 'Autre motif', description: 'Précise-le ci-dessous' },
];

const ACCOUNT_REASONS: Reason[] = [
  { id: 'harassment', label: 'Harcèlement', description: 'Messages insistants, menaces, intimidation' },
  { id: 'hateful', label: 'Propos haineux', description: 'Insultes, discriminations' },
  { id: 'inappropriate', label: 'Comportement inapproprié', description: 'Propos ou demandes déplacés' },
  { id: 'spam', label: 'Spam ou arnaque', description: 'Publicité, liens suspects, demandes d’argent' },
  { id: 'misleading', label: 'Usurpation d’identité', description: 'Se fait passer pour quelqu’un d’autre' },
  { id: 'other', label: 'Autre motif', description: 'Précise-le ci-dessous' },
];

/**
 * 36 · Signaler — un contenu (par défaut) ou un compte (`target=user`, depuis la messagerie
 * ou un profil). Le signalement arrive dans le back-office (Signalements).
 */
export default function SignalerScreen() {
  const { id, title, target } = useLocalSearchParams<{ id: string; title?: string; target?: 'content' | 'user' }>();
  const isAccount = target === 'user';
  const reasons = isAccount ? ACCOUNT_REASONS : CONTENT_REASONS;
  const { status } = useSession();
  const [reason, setReason] = useState(reasons[0].id);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(isAccount ? `/users/${id}/reports` : `/contents/${id}/reports`, { method: 'POST', body: { reason, details: details.trim() || null } });
      router.replace({ pathname: '/flux/signalement-envoye', params: { motif: reasons.find((r) => r.id === reason)?.label } });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<ScreenHeader back title={isAccount ? 'Signaler un compte' : 'Signaler'} />}>
      {title ? <Lead>{isAccount ? `@${title}` : `« ${title} »`}</Lead> : null}

      <View className="gap-2.5">
        <SectionTitle>Quel est le problème ?</SectionTitle>
        {reasons.map((r) => (
          <ChoiceRow key={r.id} label={r.label} description={r.description} selected={r.id === reason} onPress={() => setReason(r.id)} />
        ))}
      </View>

      <Field
        label={reason === 'other' ? 'Précisions' : 'Précisions (facultatif)'}
        placeholder={isAccount ? 'Décris ce qui s’est passé' : 'Décris le passage concerné'}
        value={details}
        onChangeText={setDetails}
        multiline
        maxLength={1000}
        className="min-h-24 py-3"
      />
      <Note>
        {status === 'child'
          ? 'Ce contenu sera aussi masqué de ton flux.'
          : isAccount
            ? 'Le compte ne saura pas que tu l’as signalé. Tu peux aussi le bloquer pour qu’il ne puisse plus te contacter.'
            : 'Ton signalement sera examiné par l’équipe Tik Tak. Il n’est pas public.'}
      </Note>

      <FormError>{error}</FormError>
      <ActionButton isDisabled={!id || busy || (reason === 'other' && !details.trim())} onPress={send}>
        Envoyer le signalement
      </ActionButton>
    </Screen>
  );
}
