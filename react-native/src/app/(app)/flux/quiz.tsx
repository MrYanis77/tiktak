/**
 * @page Écran 10 · Quiz express : une question à la fois, correction et points calculés par le serveur.
 * Données : GET /api/contents/{id}/quiz, POST …/quiz/answers.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { PressableFeedback, Typography } from 'heroui-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { ActionButton } from '@/components/flow/action-button';
import { ProgressTrack, ThemeChip } from '@/components/flow/bits';
import { FormError } from '@/components/flow/form-error';
import { CheckCircleIcon, CrossCircleIcon } from '@/components/flow/icons';
import { Note } from '@/components/flow/result-card';
import { Screen } from '@/components/flow/screen';
import { ScreenHeader } from '@/components/flow/screen-header';
import { THEMES } from '@/components/flow/themes';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

type Quiz = {
  content: { id: string; title: string; theme: string | null };
  title: string | null;
  points: number;
  already_answered: boolean;
  questions: { id: number; question: string; options: string[]; correct_option: number | null; explanation: string | null; source: string | null }[];
};

type Result = {
  score: number;
  total: number;
  points_awarded: number;
  first_attempt: boolean;
  results: { correct: boolean; correct_option: number; explanation: string | null; source: string | null }[];
};

/** 10 · Quiz express : une question à la fois, correction par le serveur. */
export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useSession();
  const { data: quiz, loading, error } = useApi<Quiz>(id ? `/contents/${id}/quiz` : null, { refreshOnFocus: false });
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (loading) return <ActivityIndicator style={{ flex: 1 }} />;
  if (!quiz) {
    return (
      <Screen header={<ScreenHeader back />}>
        <Note>{error ?? 'Pas de quiz pour ce contenu.'}</Note>
      </Screen>
    );
  }

  const total = quiz.questions.length;
  const q = quiz.questions[step];
  const picked = answers[step];
  const revealed = result?.results[step];
  const theme = THEMES.find((t) => t.id === quiz.content.theme);

  const pick = async (index: number) => {
    if (picked !== undefined) return;
    const next = [...answers];
    next[step] = index;
    setAnswers(next);
    // Envoi à la dernière question : le serveur corrige et attribue les points.
    if (next.length === total && next.every((a) => a !== undefined)) {
      try {
        const res = await api<{ data: Result }>(`/contents/${quiz.content.id}/quiz/answers`, { method: 'POST', body: { answers: next } });
        setResult(res.data);
      } catch (e) {
        setSubmitError(errorMessage(e));
      }
    }
  };

  const finished = !!result && step === total - 1;
  const showCorrection = !!result || quiz.already_answered;
  const correctIndex = revealed?.correct_option ?? q.correct_option;

  return (
    <Screen header={<ScreenHeader back eyebrow={`Quiz express · question ${step + 1} sur ${total}`} />} contentClassName="gap-6">
      <ProgressTrack value={(step + (picked !== undefined ? 1 : 0.5)) / total} color="foreground" />

      <View className="gap-3">
        {theme ? <ThemeChip theme={theme} size="sm" /> : null}
        <Typography className="font-semibold text-[26px] leading-[32px] tracking-[-0.7px] text-foreground">{q.question}</Typography>
        <Typography className="text-[14px] text-muted">{`D’après « ${quiz.content.title} »`}</Typography>
      </View>

      <View className="gap-2.5">
        {q.options.map((label, i) => {
          const isPicked = picked === i;
          const known = showCorrection && correctIndex !== null && correctIndex !== undefined && picked !== undefined;
          const state = !known ? (isPicked ? 'picked' : 'idle') : i === correctIndex ? 'right' : isPicked ? 'wrong' : 'idle';
          return (
            <PressableFeedback
              key={i}
              isDisabled={picked !== undefined}
              onPress={() => pick(i)}
              className={`h-14 flex-row items-center justify-between rounded-[14px] border-[1.5px] px-4 ${
                state === 'right' ? 'border-success bg-success-soft' : state === 'wrong' ? 'border-danger bg-danger-soft' : state === 'picked' ? 'border-foreground bg-surface' : 'border-transparent bg-surface'
              }`}>
              <Typography className="flex-1 font-medium text-[16px] text-foreground">{label}</Typography>
              {state === 'right' ? <CheckCircleIcon size={20} solid color="success" /> : null}
              {state === 'wrong' ? <CrossCircleIcon size={20} solid color="danger" /> : null}
            </PressableFeedback>
          );
        })}
      </View>

      <FormError>{submitError}</FormError>

      {revealed && (
        <View className="gap-2">
          <Typography className={`font-semibold text-[16px] ${revealed.correct ? 'text-success' : 'text-danger'}`}>{revealed.correct ? 'Bonne réponse' : 'Pas tout à fait'}</Typography>
          {revealed.explanation ? <Typography className="text-[15px] leading-[22px] text-foreground">{revealed.explanation}</Typography> : null}
          {revealed.source ? <Note>{`Source : ${revealed.source}`}</Note> : null}
        </View>
      )}

      {finished && result && (
        <View className="gap-1 rounded-[18px] bg-surface p-4">
          <Typography className="font-semibold text-[18px] text-foreground">{`${result.score} / ${result.total} bonne${result.score > 1 ? 's' : ''} réponse${result.score > 1 ? 's' : ''}`}</Typography>
          <Typography className="text-[14px] text-muted">
            {result.first_attempt
              ? `+${result.points_awarded} points${status === 'child' ? ' pour ta famille' : ''}`
              : 'Tu avais déjà répondu : les points ne comptent qu’une fois.'}
          </Typography>
        </View>
      )}

      {picked !== undefined && step < total - 1 && <ActionButton onPress={() => setStep(step + 1)}>Question suivante</ActionButton>}
      {finished && <ActionButton onPress={() => router.back()}>Terminer</ActionButton>}
    </Screen>
  );
}
