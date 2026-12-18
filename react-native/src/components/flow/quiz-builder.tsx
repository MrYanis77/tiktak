import { PressableFeedback, Typography } from 'heroui-native';
import { View } from 'react-native';

import { ActionButton } from './action-button';
import { Field } from './field';
import { CheckCircleIcon, PlusIcon, TrashIcon } from './icons';

export type QuizQuestionDraft = { question: string; options: string[]; correct_option: number; explanation: string };

export const emptyQuestion = (): QuizQuestionDraft => ({ question: '', options: ['', ''], correct_option: 0, explanation: '' });

/** Une question est complète si l'énoncé et toutes les réponses sont remplis. */
export const isQuestionReady = (q: QuizQuestionDraft) => q.question.trim().length >= 3 && q.options.every((o) => o.trim().length > 0);

/** Éditeur de quiz express : 1 à 5 questions, 2 à 4 réponses, une bonne réponse. */
export function QuizBuilder({ value, onChange, errors }: { value: QuizQuestionDraft[]; onChange: (v: QuizQuestionDraft[]) => void; errors?: Record<string, string | undefined> }) {
  const update = (i: number, patch: Partial<QuizQuestionDraft>) => onChange(value.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  return (
    <View className="gap-4">
      {value.map((q, i) => (
        <View key={i} className="gap-3 rounded-[18px] bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <Typography className="font-semibold text-[14px] text-foreground">{`Question ${i + 1}`}</Typography>
            {value.length > 1 ? (
              <PressableFeedback accessibilityLabel="Supprimer la question" onPress={() => onChange(value.filter((_, j) => j !== i))}>
                <TrashIcon size={18} color="muted" />
              </PressableFeedback>
            ) : null}
          </View>
          {/* Fond blanc sur la carte grise : la zone de saisie reste visible (elle se confondait avec la carte). */}
          <Field
            label="Énoncé de la question"
            placeholder="Le ciel est-il bleu à cause de la diffusion ?"
            value={q.question}
            onChangeText={(t) => update(i, { question: t })}
            maxLength={255}
            multiline
            className="min-h-[64px] border-border bg-background py-3"
            error={errors?.[`quiz.questions.${i}.question`]}
          />
          <Typography className="font-medium text-[13px] text-foreground">Réponses · touche le rond de la bonne</Typography>
          {q.options.map((opt, k) => (
            <View key={k} className="flex-row items-center gap-2">
              <PressableFeedback accessibilityLabel={`Réponse ${k + 1} correcte`} accessibilityState={{ selected: q.correct_option === k }} onPress={() => update(i, { correct_option: k })}>
                <CheckCircleIcon size={22} solid={q.correct_option === k} color={q.correct_option === k ? 'success' : 'muted'} />
              </PressableFeedback>
              <View className="flex-1">
                <Field
                  label={`Réponse ${k + 1}${q.correct_option === k ? ' · bonne réponse' : ''}`}
                  value={opt}
                  maxLength={120}
                  className="border-border bg-background"
                  error={errors?.[`quiz.questions.${i}.options.${k}`]}
                  onChangeText={(t) => update(i, { options: q.options.map((o, m) => (m === k ? t : o)) })}
                />
              </View>
              {q.options.length > 2 ? (
                <PressableFeedback
                  accessibilityLabel="Retirer la réponse"
                  onPress={() =>
                    update(i, {
                      options: q.options.filter((_, m) => m !== k),
                      correct_option: q.correct_option === k ? 0 : q.correct_option > k ? q.correct_option - 1 : q.correct_option,
                    })
                  }>
                  <TrashIcon size={16} color="muted" />
                </PressableFeedback>
              ) : null}
            </View>
          ))}
          {q.options.length < 4 ? (
            <ActionButton variant="ghost" compact icon={PlusIcon} onPress={() => update(i, { options: [...q.options, ''] })}>
              Ajouter une réponse
            </ActionButton>
          ) : null}
          <Field
            label="Explication (facultatif)"
            placeholder="Affichée après la réponse"
            value={q.explanation}
            onChangeText={(t) => update(i, { explanation: t })}
            multiline
            maxLength={1000}
            className="min-h-[64px] border-border bg-background py-3"
          />
        </View>
      ))}
      {value.length < 5 ? (
        <ActionButton variant="outline" compact icon={PlusIcon} onPress={() => onChange([...value, emptyQuestion()])}>
          Ajouter une question
        </ActionButton>
      ) : null}
    </View>
  );
}
