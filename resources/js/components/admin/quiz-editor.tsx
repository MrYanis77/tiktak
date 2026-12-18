import { Button } from '@heroui/react';
import { Plus, Trash2 } from 'lucide-react';

import { Checkbox, TextArea, TextInput } from './ui';

export type QuizQuestion = { question: string; options: string[]; correct_option: number; explanation?: string | null; source?: string | null };
export type QuizData = { title?: string | null; points: number; is_active?: boolean; questions: QuizQuestion[] };

export const emptyQuestion = (): QuizQuestion => ({ question: '', options: ['', ''], correct_option: 0, explanation: '', source: '' });

/** Éditeur de quiz : 1 à 10 questions, 2 à 4 réponses, une bonne réponse par question. */
export function QuizEditor({ value, onChange, errors = {} }: { value: QuizData; onChange: (q: QuizData) => void; errors?: Record<string, string> }) {
    const setQuestion = (i: number, patch: Partial<QuizQuestion>) =>
        onChange({ ...value, questions: value.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) });

    return (
        <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
                <TextInput label="Titre du quiz (facultatif)" value={value.title ?? ''} onChange={(e) => onChange({ ...value, title: e.target.value })} />
                <TextInput
                    label="Points"
                    type="number"
                    min={0}
                    max={500}
                    value={value.points}
                    onChange={(e) => onChange({ ...value, points: Number(e.target.value) })}
                    error={errors['quiz.points']}
                />
            </div>
            {value.is_active !== undefined && <Checkbox label="Quiz actif" checked={!!value.is_active} onChange={(v) => onChange({ ...value, is_active: v })} />}

            {value.questions.map((q, i) => (
                <div key={i} className="flex flex-col gap-3 rounded-xl border border-border p-4">
                    <div className="flex items-center justify-between">
                        <p className="text-[13px] font-semibold text-foreground">{`Question ${i + 1}`}</p>
                        <Button
                            isIconOnly
                            size="sm"
                            variant="ghost"
                            aria-label="Supprimer la question"
                            isDisabled={value.questions.length <= 1}
                            onPress={() => onChange({ ...value, questions: value.questions.filter((_, j) => j !== i) })}
                        >
                            <Trash2 size={16} />
                        </Button>
                    </div>
                    <TextArea
                        label="Énoncé de la question"
                        rows={2}
                        placeholder="Dormir aide-t-il à consolider les souvenirs ?"
                        value={q.question}
                        onChange={(e) => setQuestion(i, { question: e.target.value })}
                        error={errors[`quiz.questions.${i}.question`]}
                    />

                    <div className="flex flex-col gap-2">
                        <p className="text-[12px] font-semibold text-muted">Réponses (coche la bonne)</p>
                        {q.options.map((opt, k) => (
                            <div key={k} className="flex items-center gap-2">
                                <input
                                    type="radio"
                                    name={`correct-${i}`}
                                    aria-label={`Bonne réponse : ${opt || `réponse ${k + 1}`}`}
                                    checked={q.correct_option === k}
                                    onChange={() => setQuestion(i, { correct_option: k })}
                                    className="size-[18px] accent-[var(--success)]"
                                />
                                <input
                                    value={opt}
                                    aria-label={`Réponse ${k + 1}`}
                                    placeholder={`Réponse ${k + 1}`}
                                    onChange={(e) => setQuestion(i, { options: q.options.map((o, m) => (m === k ? e.target.value : o)) })}
                                    className="h-10 flex-1 rounded-[10px] border border-border bg-field px-3 text-[14px] text-field-foreground outline-none focus:border-focus"
                                />
                                <Button
                                    isIconOnly
                                    size="sm"
                                    variant="ghost"
                                    aria-label="Retirer la réponse"
                                    isDisabled={q.options.length <= 2}
                                    onPress={() =>
                                        setQuestion(i, {
                                            options: q.options.filter((_, m) => m !== k),
                                            correct_option: q.correct_option === k ? 0 : q.correct_option > k ? q.correct_option - 1 : q.correct_option,
                                        })
                                    }
                                >
                                    <Trash2 size={14} />
                                </Button>
                            </div>
                        ))}
                        {[`quiz.questions.${i}.correct_option`, `quiz.questions.${i}.options`, ...q.options.map((_, k) => `quiz.questions.${i}.options.${k}`)]
                            .map((key) => errors[key])
                            .filter(Boolean)
                            .slice(0, 1)
                            .map((message) => (
                                <p key={message} className="text-[12px] text-danger">
                                    {message}
                                </p>
                            ))}
                        {q.options.length < 4 && (
                            <Button size="sm" variant="ghost" className="self-start" onPress={() => setQuestion(i, { options: [...q.options, ''] })}>
                                <Plus size={14} /> Ajouter une réponse
                            </Button>
                        )}
                    </div>

                    <TextArea label="Explication affichée après la réponse" rows={2} value={q.explanation ?? ''} onChange={(e) => setQuestion(i, { explanation: e.target.value })} />
                    <TextInput label="Source" value={q.source ?? ''} onChange={(e) => setQuestion(i, { source: e.target.value })} />
                </div>
            ))}

            {value.questions.length < 10 && (
                <Button variant="secondary" className="self-start" onPress={() => onChange({ ...value, questions: [...value.questions, emptyQuestion()] })}>
                    <Plus size={16} /> Ajouter une question
                </Button>
            )}
        </div>
    );
}

/** Nettoie le quiz avant envoi (réponses vides retirées). */
export function cleanQuiz(quiz: QuizData): QuizData {
    return {
        ...quiz,
        questions: quiz.questions.map((q) => {
            const options = q.options.map((o) => o.trim());
            return { ...q, question: q.question.trim(), options };
        }),
    };
}
