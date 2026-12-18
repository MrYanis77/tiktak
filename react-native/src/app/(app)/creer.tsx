/**
 * @page Onglet Créer (majeurs et mineurs) : lien YouTube ou vidéo de la galerie, titre, thème, public, quiz express.
 * Données : POST /api/youtube/lookup (aperçu), POST /api/contents (envoi en relecture), GET /api/me/contents.
 * Chaque création passe en relecture ; son statut et le motif de décision sont visibles dans « Ma création ».
 */
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Typography } from 'heroui-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ContentRow, FilterChip, InfoCard, RowGroup, SectionTitle, SettingRow, StatusChip } from '@/components/flow/bits';
import { Field } from '@/components/flow/field';
import { FormError } from '@/components/flow/form-error';
import { ImagesIcon, QuizIcon, ShieldCheckIcon } from '@/components/flow/icons';
import { emptyQuestion, isQuestionReady, QuizBuilder, type QuizQuestionDraft } from '@/components/flow/quiz-builder';
import { CardText, Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { Toggle } from '@/components/flow/toggle';
import { type ThemeId } from '@/components/flow/tokens';
import { THEMES, themeFromApi } from '@/components/flow/themes';
import { api, apiData, ApiError, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { statusColor, type Content } from '@/lib/types';
import { useApi } from '@/lib/use-api';

type Source = 'youtube' | 'upload';
type Picked = { uri: string; name: string; type: string; duration: number };
type Preview = { title: string; channel: string; thumbnail_url: string | null; duration_seconds: number; embeddable: boolean };

const AUDIENCES = [
  { id: 'all', label: 'Tous publics' },
  { id: '13', label: '13+' },
  { id: '18', label: '18+' },
] as const;

/**
 * Créer — majeurs et mineurs partagent une vidéo (lien YouTube ou vidéo du téléphone)
 * avec un quiz express. Chaque publication est relue par l'équipe Tik Tak.
 * Cet écran n'existe pas dans un profil enfant (onglet masqué et refus du serveur).
 */
export default function CreerScreen() {
  const { user, canCreate } = useSession();
  const mine = useApi<Content[]>('/me/contents');
  const [source, setSource] = useState<Source>('youtube');
  const [url, setUrl] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [video, setVideo] = useState<Picked | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [theme, setTheme] = useState<ThemeId>('sciences');
  const [audience, setAudience] = useState<'all' | '13' | '18'>('all');
  const [withQuiz, setWithQuiz] = useState(true);
  const [questions, setQuestions] = useState<QuizQuestionDraft[]>([emptyQuestion()]);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(false);

  const audiences = user?.role === 'teen' ? AUDIENCES.filter((a) => a.id !== '18') : AUDIENCES;

  const lookup = async () => {
    setError(null);
    setPreview(null);
    if (!url.trim()) return;
    try {
      const v = await apiData<Preview>('/youtube/lookup', { method: 'POST', body: { url: url.trim() } });
      setPreview(v);
      if (!title) setTitle(v.title.slice(0, 150));
      if (!v.embeddable) setError('Cette vidéo ne peut pas être lue dans Tik Tak (intégration désactivée par la chaîne).');
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const pick = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError('Autorise l’accès à tes vidéos dans les réglages.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], videoMaxDuration: 180, quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setVideo({ uri: a.uri, name: a.fileName ?? `video-${Date.now()}.mp4`, type: a.mimeType ?? 'video/mp4', duration: Math.round((a.duration ?? 0) / 1000) });
    setSource('upload');
    setUrl('');
    setPreview(null);
  };

  const quizPayload = withQuiz
    ? {
        questions: questions.map((q) => ({
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          correct_option: q.correct_option,
          explanation: q.explanation.trim() || null,
        })),
      }
    : null;

  const ready =
    title.trim().length >= 3 &&
    (source === 'youtube' ? !!preview?.embeddable : !!video) &&
    (!withQuiz || questions.every(isQuestionReady));

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      if (source === 'youtube') {
        await api('/contents', {
          method: 'POST',
          body: { provider: 'youtube', youtube_url: url.trim(), title: title.trim(), summary: summary.trim() || null, theme, audience, ...(quizPayload ? { quiz: quizPayload } : {}) },
        });
      } else if (video) {
        const form = new FormData();
        form.append('provider', 'upload');
        form.append('title', title.trim());
        if (summary.trim()) form.append('summary', summary.trim());
        form.append('theme', theme);
        form.append('audience', audience);
        form.append('duration_seconds', String(video.duration));
        if (quizPayload) form.append('quiz', JSON.stringify(quizPayload));
        if (Platform.OS === 'web') {
          const blob = await (await fetch(video.uri)).blob();
          form.append('video', blob, video.name);
        } else {
          form.append('video', { uri: video.uri, name: video.name, type: video.type } as unknown as Blob);
        }
        await api('/contents', { method: 'POST', body: form });
      }
      setPublished(true);
      setFieldErrors({});
      void mine.reload();
    } catch (e) {
      // Erreurs par champ (questions, réponses, titre…) affichées sous chaque champ concerné.
      setFieldErrors(e instanceof ApiError ? Object.fromEntries(Object.entries(e.errors).map(([k, v]) => [k, v[0]])) : {});
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setPublished(false);
    setUrl('');
    setPreview(null);
    setVideo(null);
    setTitle('');
    setSummary('');
    setQuestions([emptyQuestion()]);
  };

  if (!canCreate) {
    return (
      <Screen header={<ScreenHeader title="Créer" />}>
        <Note>La création de vidéos est réservée aux comptes majeurs et mineurs actifs.</Note>
      </Screen>
    );
  }

  return (
    <Screen header={<ScreenHeader title="Partager un déclic" eyebrow="Créer" />}>
      {published ? (
        <InfoCard icon={ShieldCheckIcon} iconColor="success" title="Envoyé en relecture">
          <CardText>L’équipe Tik Tak vérifie la vidéo, ses sources et sa classe d’âge avant publication. Tu retrouves son statut ci-dessous.</CardText>
          <ActionButton variant="outline" compact onPress={reset}>
            Créer une autre vidéo
          </ActionButton>
          <ActionButton variant="ghost" compact onPress={() => router.navigate('/flux')}>
            Retour au Flux
          </ActionButton>
        </InfoCard>
      ) : (
        <>
          {/* Le lien YouTube suffit à partager une vidéo ; la galerie reste possible pour une vidéo du téléphone. */}
          <View className="gap-3">
            <Field
              label="Lien YouTube"
              placeholder="https://youtu.be/…"
              value={url}
              onChangeText={(t) => {
                setUrl(t);
                setPreview(null);
                setSource('youtube');
              }}
              onBlur={lookup}
              onSubmitEditing={lookup}
              autoCapitalize="none"
              keyboardType="url"
              hint="Colle le lien d’une vidéo ou d’un Short YouTube."
            />
            {url && !preview ? (
              <ActionButton variant="secondary" compact onPress={lookup}>
                Vérifier le lien
              </ActionButton>
            ) : null}
            {preview && (
              <View className="flex-row gap-3 rounded-[14px] bg-surface p-2.5">
                {preview.thumbnail_url ? <Image source={{ uri: preview.thumbnail_url }} style={{ width: 96, height: 54, borderRadius: 8 }} accessibilityLabel={preview.title} /> : null}
                <View className="flex-1 justify-center">
                  <Typography numberOfLines={2} className="font-medium text-[14px] text-foreground">{preview.title}</Typography>
                  <Typography className="text-[12px] text-muted">{`${preview.channel} · ${Math.floor(preview.duration_seconds / 60)}:${String(preview.duration_seconds % 60).padStart(2, '0')}`}</Typography>
                </View>
              </View>
            )}
          </View>

          <RowGroup>
            <SettingRow
              icon={ImagesIcon}
              title="Ou importer une vidéo du téléphone"
              description={video && source === 'upload' ? `Vidéo choisie · ${video.duration} s` : '3 minutes maximum'}
              onPress={pick}
            />
          </RowGroup>

          <Field label="Titre" placeholder="Pourquoi le ciel est-il bleu ?" value={title} onChangeText={setTitle} maxLength={150} error={fieldErrors.title} />
          <Field label="Description (facultatif)" placeholder="Ce qu’on apprend, tes sources…" value={summary} onChangeText={setSummary} multiline maxLength={2000} className="min-h-24 py-3" />

          <View className="gap-2.5">
            <Typography className="font-medium text-[13px] text-foreground">Thème</Typography>
            <View className="flex-row flex-wrap gap-2">
              {THEMES.map((t) => (
                <FilterChip key={t.id} label={t.label} dot={t.color} active={t.id === theme} onPress={() => setTheme(t.id)} />
              ))}
            </View>
          </View>

          <View className="gap-2.5">
            <Typography className="font-medium text-[13px] text-foreground">Public</Typography>
            <View className="flex-row flex-wrap gap-2">
              {audiences.map((a) => (
                <FilterChip key={a.id} label={a.label} active={a.id === audience} onPress={() => setAudience(a.id)} />
              ))}
            </View>
            <Note>La classe d’âge sera confirmée par l’équipe Tik Tak.</Note>
          </View>

          <RowGroup>
            <SettingRow
              icon={QuizIcon}
              title="Ajouter un quiz express"
              description="Des points pour ceux qui répondent juste"
              trailing={<Toggle value={withQuiz} onChange={setWithQuiz} accessibilityLabel="Ajouter un quiz express" />}
            />
          </RowGroup>
          {withQuiz && <QuizBuilder value={questions} onChange={setQuestions} errors={fieldErrors} />}
          {withQuiz && !questions.every(isQuestionReady) ? <Note>Remplis l’énoncé (3 caractères minimum) et toutes les réponses de chaque question pour publier.</Note> : null}

          <FormError>{error}</FormError>
          <ActionButton isDisabled={!ready || busy} onPress={publish}>
            {busy ? 'Envoi…' : 'Publier'}
          </ActionButton>
        </>
      )}

      {(mine.data?.length ?? 0) > 0 && (
        <View className="gap-2">
          <SectionTitle>Mes créations</SectionTitle>
          {mine.data!.map((c) => (
            <ContentRow
              key={c.id}
              title={c.title}
              meta={c.rejection_reason && c.status !== 'published' ? `Motif : ${c.rejection_reason}` : `${c.format_label} · ${c.duration}`}
              theme={themeFromApi(c.theme)}
              // Statut détaillé, motif et historique des décisions de l'équipe.
              onPress={() => router.push({ pathname: '/profil/creation', params: { id: c.id } })}
              trailing={<StatusChip color={statusColor(c.status)}>{c.status_label}</StatusChip>}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
