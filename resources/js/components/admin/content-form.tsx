import { router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { Option } from '@/types';

import { cleanQuiz, emptyQuestion, QuizEditor, type QuizData } from './quiz-editor';
import { AUDIENCES, Checkbox, Dialog, SelectInput, TextArea, TextInput } from './ui';

export type ContentFormValues = {
    title: string;
    summary: string;
    body: string;
    provider: 'youtube' | 'upload' | 'none';
    youtube_url: string;
    theme: string;
    source: string;
    audience: string;
    author: string;
    duration_seconds: number | '';
    comments_enabled: boolean;
    cited_sources: { label: string; url: string }[];
};

type Props = {
    open: boolean;
    onClose: () => void;
    /** Slug du contenu modifié ; absent pour une création. */
    slug?: string;
    initial?: Partial<ContentFormValues>;
    options: { themes: Option[]; sources: Option[]; quiz_points: number };
};

const PROVIDERS: Option[] = [
    { id: 'youtube', label: 'Vidéo YouTube' },
    { id: 'upload', label: 'Fichier vidéo importé' },
    { id: 'none', label: 'Article (texte)' },
];

/** Création / édition d'un contenu par un administrateur (+ quiz à la création). */
export function ContentFormDialog({ open, onClose, slug, initial, options }: Props) {
    const [values, setValues] = useState<ContentFormValues>({
        title: '',
        summary: '',
        body: '',
        provider: 'youtube',
        youtube_url: '',
        theme: options.themes[0]?.id ?? '',
        source: '',
        audience: 'all',
        author: '',
        duration_seconds: '',
        comments_enabled: true,
        cited_sources: [],
        ...initial,
    });
    const [video, setVideo] = useState<File | null>(null);
    const [thumbnail, setThumbnail] = useState<File | null>(null);
    const [withQuiz, setWithQuiz] = useState(false);
    const [quiz, setQuiz] = useState<QuizData>({ points: options.quiz_points, questions: [emptyQuestion()] });
    const [publish, setPublish] = useState(true);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);

    const set = <K extends keyof ContentFormValues>(key: K, value: ContentFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

    const submit = () => {
        const data: Record<string, unknown> = {
            ...values,
            youtube_url: values.provider === 'youtube' ? values.youtube_url : '',
            cited_sources: JSON.stringify(values.cited_sources.filter((s) => s.label.trim())),
            comments_enabled: values.comments_enabled ? '1' : '0',
        };
        if (slug && values.provider === 'youtube' && !values.youtube_url) delete data.youtube_url;
        if (video) data.video = video;
        if (thumbnail) data.thumbnail = thumbnail;
        if (!slug) {
            data.publish = publish ? '1' : '0';
            if (withQuiz) data.quiz = JSON.stringify(cleanQuiz(quiz));
        }
        setProcessing(true);
        router.post(slug ? `/admin/contenus/${slug}` : '/admin/contenus', data as never, {
            forceFormData: true,
            preserveScroll: true,
            onError: setErrors,
            onSuccess: () => {
                setErrors({});
                onClose();
            },
            onFinish: () => setProcessing(false),
        });
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title={slug ? 'Modifier le contenu' : 'Nouveau contenu'}
            size="lg"
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={submit} isDisabled={processing}>
                        {slug ? 'Enregistrer' : 'Créer'}
                    </Button>
                </>
            }
        >
            <SelectInput label="Type" options={PROVIDERS} value={values.provider} onChange={(v) => set('provider', v as ContentFormValues['provider'])} />

            {values.provider === 'youtube' && (
                <TextInput
                    label="Lien YouTube"
                    placeholder="https://www.youtube.com/watch?v=…"
                    value={values.youtube_url}
                    onChange={(e) => set('youtube_url', e.target.value)}
                    error={errors.youtube_url}
                    hint={slug ? 'Laisser vide pour garder la vidéo actuelle.' : 'Titre, miniature et durée sont récupérés automatiquement si les champs sont vides.'}
                />
            )}
            {values.provider === 'upload' && (
                <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5">
                        <span className="text-[12px] font-semibold text-muted">Fichier vidéo (mp4, mov, webm)</span>
                        <input type="file" accept="video/mp4,video/quicktime,video/webm" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} className="text-[13px] text-muted" />
                        {errors.video && <span className="text-[12px] text-danger">{errors.video}</span>}
                    </label>
                    <TextInput label="Durée (secondes)" type="number" min={0} value={values.duration_seconds} onChange={(e) => set('duration_seconds', e.target.value === '' ? '' : Number(e.target.value))} />
                </div>
            )}

            <TextInput label="Titre" value={values.title} onChange={(e) => set('title', e.target.value)} error={errors.title} />
            <TextArea label="Résumé" value={values.summary} onChange={(e) => set('summary', e.target.value)} error={errors.summary} />
            {values.provider === 'none' && (
                <>
                    <TextArea label="Texte de l’article" rows={8} value={values.body} onChange={(e) => set('body', e.target.value)} error={errors.body} />
                    <TextInput label="Temps de lecture (secondes)" type="number" min={0} value={values.duration_seconds} onChange={(e) => set('duration_seconds', e.target.value === '' ? '' : Number(e.target.value))} />
                </>
            )}

            <div className="grid grid-cols-3 gap-3">
                <SelectInput label="Catégorie" options={options.themes} value={values.theme} onChange={(v) => set('theme', v)} error={errors.theme} />
                <SelectInput label="Classe d’âge" options={AUDIENCES} value={values.audience} onChange={(v) => set('audience', v)} error={errors.audience} />
                <SelectInput label="Source" options={options.sources} placeholder="Aucune" value={values.source} onChange={(v) => set('source', v)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <TextInput label="Auteur affiché" value={values.author} onChange={(e) => set('author', e.target.value)} />
                <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-muted">Miniature (facultatif)</span>
                    <input type="file" accept="image/*" onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)} className="text-[13px] text-muted" />
                </label>
            </div>

            <div className="flex flex-col gap-2">
                <p className="text-[12px] font-semibold text-muted">Sources citées</p>
                {values.cited_sources.map((s, i) => (
                    <div key={i} className="flex gap-2">
                        <input
                            value={s.label}
                            placeholder="Nature Neuroscience (2024)"
                            onChange={(e) => set('cited_sources', values.cited_sources.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                            className="h-10 flex-1 rounded-[10px] border border-border bg-field px-3 text-[14px] text-field-foreground"
                        />
                        <input
                            value={s.url}
                            placeholder="https://…"
                            onChange={(e) => set('cited_sources', values.cited_sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                            className="h-10 flex-1 rounded-[10px] border border-border bg-field px-3 text-[14px] text-field-foreground"
                        />
                        <Button isIconOnly variant="ghost" aria-label="Retirer" onPress={() => set('cited_sources', values.cited_sources.filter((_, j) => j !== i))}>
                            <Trash2 size={16} />
                        </Button>
                    </div>
                ))}
                <Button size="sm" variant="ghost" className="self-start" onPress={() => set('cited_sources', [...values.cited_sources, { label: '', url: '' }])}>
                    <Plus size={14} /> Ajouter une source
                </Button>
            </div>

            <Checkbox label="Commentaires autorisés" checked={values.comments_enabled} onChange={(v) => set('comments_enabled', v)} />

            {!slug && (
                <>
                    <Checkbox label="Publier immédiatement" checked={publish} onChange={setPublish} />
                    <Checkbox label="Ajouter un quiz express" checked={withQuiz} onChange={setWithQuiz} />
                    {withQuiz && <QuizEditor value={quiz} onChange={setQuiz} errors={errors} />}
                </>
            )}
        </Dialog>
    );
}
