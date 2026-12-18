/**
 * @page Back-office · Écran 17 · Contenus & quiz : liste filtrable, fiche détaillée, publication, refus / masquage /
 * suppression avec motif (le créateur reçoit une notification), édition, quiz, import YouTube.
 * Données : /admin/contenus (Admin\ContentController).
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button, ToggleButton, ToggleButtonGroup } from '@heroui/react';
import { Check, CloudDownload, EyeOff, Pencil, Plus, Trash2, Video as Youtube, X } from 'lucide-react';
import { useState } from 'react';

import { ContentFormDialog } from '@/components/admin/content-form';
import { DataTable } from '@/components/admin/data-table';
import { DetailPanel, Indicators, PageHeader } from '@/components/admin/parts';
import { cleanQuiz, emptyQuestion, QuizEditor, type QuizData } from '@/components/admin/quiz-editor';
import { AUDIENCES, Badge, Checkbox, ConfirmButton, Dialog, FilterBar, Pagination, Panel, SelectInput, StatusBadge, ThemeDot, audienceLabel, visit } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Option, Paginated } from '@/types';

type Row = {
    id: string;
    title: string;
    meta: string;
    source: string;
    creator: string | null;
    theme: { id: string; label: string; color: string } | null;
    status: string;
    audience: string;
    origin: string;
    reports: number;
    thumbnail: string | null;
    created_at: string;
};

type Detail = Row & {
    summary: string | null;
    body: string | null;
    format: string;
    provider: 'youtube' | 'upload' | 'none';
    youtube_id: string | null;
    video_url: string | null;
    embed_url: string | null;
    duration_seconds: number;
    author: string | null;
    source_slug: string | null;
    cited_sources: { label: string; url?: string | null }[];
    comments_enabled: boolean;
    rejection_reason: string | null;
    reviewer: string | null;
    reviewed_at: string | null;
    creator_id: number | null;
    stats: Record<string, number>;
    quiz: (QuizData & { attempts: number }) | null;
};

type Props = {
    contents: Paginated<Row>;
    selected: Detail | null;
    filters: Record<string, string | undefined>;
    counts: { total: number; pending: number; rejected_week: number };
    options: { themes: Option[]; sources: Option[]; statuses: Option[]; audiences: Option[]; quiz_points: number };
};

const ORIGINS: Option[] = [
    { id: 'user', label: 'Créé par un utilisateur' },
    { id: 'import', label: 'Importé (YouTube)' },
    { id: 'admin', label: 'Créé par l’équipe' },
];
const PROVIDERS: Option[] = [
    { id: 'youtube', label: 'YouTube' },
    { id: 'upload', label: 'Vidéo importée' },
    { id: 'none', label: 'Article' },
];

/** 17 · Contenus & quiz */
export default function Contenus({ contents, selected, filters, counts, options }: Props) {
    const [creating, setCreating] = useState(false);
    const [importing, setImporting] = useState(false);

    return (
        <>
            <Head title="Contenus" />
            <PageHeader
                title="Contenus & quiz"
                description="Vidéos des créateurs, imports YouTube et articles. Classe chaque contenu par âge avant publication."
                actions={
                    <>
                        <Button variant="secondary" onPress={() => setImporting(true)}>
                            <Youtube size={18} /> Importer depuis YouTube
                        </Button>
                        <Button onPress={() => setCreating(true)}>
                            <Plus size={18} /> Nouveau contenu
                        </Button>
                    </>
                }
            />
            <Indicators
                items={[
                    { value: counts.total, label: 'contenus au total' },
                    { value: counts.pending, label: 'à classer avant publication', tone: 'warning' },
                    { value: contents.meta.total, label: 'résultats avec ces filtres', tone: 'teal' },
                    { value: counts.rejected_week, label: 'rejetés cette semaine', tone: 'danger' },
                ]}
            />
            <FilterBar
                query={filters.q}
                placeholder="Rechercher un titre, un auteur, un identifiant YouTube…"
                filters={[
                    { key: 'status', label: 'Tous les statuts', value: filters.status, options: options.statuses },
                    { key: 'theme', label: 'Toutes les catégories', value: filters.theme, options: options.themes },
                    { key: 'audience', label: 'Tous les âges', value: filters.audience, options: options.audiences },
                    { key: 'provider', label: 'Tous les types', value: filters.provider, options: PROVIDERS },
                    { key: 'origin', label: 'Toutes les origines', value: filters.origin, options: ORIGINS },
                ]}
            />

            <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
                <Panel className="min-w-0 flex-1">
                    <DataTable
                        label="Contenus"
                        columns={[
                            { id: 'title', label: 'Contenu', isRowHeader: true, className: 'w-[44%]' },
                            { id: 'source', label: 'Source / créateur' },
                            { id: 'theme', label: 'Catégorie' },
                            { id: 'audience', label: 'Âge' },
                            { id: 'status', label: 'Statut' },
                        ]}
                        rows={contents.data}
                        selectedId={selected?.id}
                        onSelect={(id) => visit({ selected: id })}
                        empty="Aucun contenu ne correspond."
                        renderCell={(c, col) =>
                            col === 'title' ? (
                                <div className="flex items-center gap-3">
                                    {c.thumbnail ? <img src={c.thumbnail} alt="" className="h-10 w-16 shrink-0 rounded-md object-cover" /> : <div className="h-10 w-16 shrink-0 rounded-md bg-surface-secondary" />}
                                    <div className="flex min-w-0 flex-col gap-0.5">
                                        <span className="truncate text-[14px] font-semibold text-foreground">{c.title}</span>
                                        <span className="text-[12px] text-muted">
                                            {c.meta}
                                            {c.reports > 0 && <span className="ml-2 text-danger">{`· ${c.reports} signalement(s)`}</span>}
                                        </span>
                                    </div>
                                </div>
                            ) : col === 'source' ? (
                                <div className="flex flex-col">
                                    <span className="text-muted">{c.source}</span>
                                    {c.creator && <span className="text-[12px] text-accent-soft-foreground">{`@${c.creator}`}</span>}
                                </div>
                            ) : col === 'theme' ? (
                                <ThemeDot theme={c.theme} />
                            ) : col === 'audience' ? (
                                <span className="text-muted">{audienceLabel(c.audience)}</span>
                            ) : (
                                <StatusBadge status={c.status} />
                            )
                        }
                    />
                    <Pagination meta={contents.meta} />
                </Panel>

                {selected && <ContentDetail key={selected.id} content={selected} options={options} />}
            </div>

            {creating && <ContentFormDialog open onClose={() => setCreating(false)} options={options} />}
            {importing && <YouTubeImportDialog onClose={() => setImporting(false)} options={options} />}
        </>
    );
}

function ContentDetail({ content, options }: { content: Detail; options: Props['options'] }) {
    const [audience, setAudience] = useState(content.audience);
    const [editing, setEditing] = useState(false);
    const [editingQuiz, setEditingQuiz] = useState(false);
    const url = `/admin/contenus/${content.id}`;

    return (
        <DetailPanel title="Détail du contenu" onClose={() => visit({ selected: null })}>
            <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={content.status} />
                <Badge tone="info">{content.origin === 'user' ? 'Créateur' : content.origin === 'import' ? 'Import' : 'Équipe'}</Badge>
                {content.reports > 0 && <Badge tone="danger">{`${content.reports} signalement(s)`}</Badge>}
            </div>

            {content.embed_url ? (
                <iframe
                    src={content.embed_url}
                    title={content.title}
                    className="aspect-video w-full rounded-xl"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                />
            ) : content.provider === 'upload' && content.video_url ? (
                <video src={content.video_url} controls className="aspect-video w-full rounded-xl bg-black" />
            ) : content.thumbnail ? (
                <img src={content.thumbnail} alt="" className="aspect-video w-full rounded-xl object-cover" />
            ) : null}

            <h3 className="text-[17px] leading-[22px] font-bold text-foreground">{content.title}</h3>
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                <ThemeDot theme={content.theme} />
                <span>{content.meta}</span>
                {content.creator && (
                    <Link href={`/admin/comptes/${content.creator_id}`} className="text-link">
                        {`@${content.creator}`}
                    </Link>
                )}
            </div>
            {content.summary && <p className="line-clamp-5 text-[13px] text-muted">{content.summary}</p>}
            {content.rejection_reason && <p className="rounded-lg bg-danger-soft-flow p-2 text-[12px] text-danger-soft-flow-foreground">{`${content.status === 'hidden' ? 'Motif du masquage' : 'Motif du rejet'} : ${content.rejection_reason}`}</p>}

            <div className="grid grid-cols-5 gap-1 text-center text-[11px] text-muted">
                {Object.entries({ vues: content.stats.views, 'j’aime': content.stats.likes, gardés: content.stats.saves, partages: content.stats.shares, comm: content.stats.comments }).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-surface-secondary py-1.5">
                        <p className="text-[14px] font-semibold text-foreground">{v}</p>
                        {k}
                    </div>
                ))}
            </div>

            <div className="flex flex-col gap-2">
                <p className="text-[12px] font-semibold text-muted">Classe d’âge</p>
                <ToggleButtonGroup
                    aria-label="Classe d’âge"
                    selectionMode="single"
                    disallowEmptySelection
                    selectedKeys={new Set([audience])}
                    onSelectionChange={(keys) => setAudience(String([...keys][0]))}
                    className="w-full"
                >
                    {AUDIENCES.map((a) => (
                        <ToggleButton key={a.id} id={a.id} className="h-11 flex-1">
                            {a.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <p className="text-[12px] text-accent-soft-foreground">Obligatoire avant publication · 13+ invisible des enfants, 18+ invisible des mineurs</p>
            </div>

            <div className="flex gap-2">
                <Button className="h-11 flex-1" onPress={() => router.post(`${url}/publish`, { audience }, { preserveScroll: true })}>
                    <Check size={18} /> {content.status === 'published' ? 'Mettre à jour' : 'Publier'}
                </Button>
                <ConfirmButton
                    size="md"
                    label={
                        <>
                            <X size={18} /> Rejeter
                        </>
                    }
                    title="Rejeter ce contenu"
                    message="Le créateur verra le motif dans ses créations."
                    reasonLabel="Motif du rejet"
                    confirmLabel="Rejeter"
                    danger
                    onConfirm={(reason) => router.post(`${url}/reject`, { reason }, { preserveScroll: true })}
                />
            </div>
            <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onPress={() => setEditing(true)}>
                    <Pencil size={14} /> Modifier
                </Button>
                <Button size="sm" variant="secondary" onPress={() => setEditingQuiz(true)}>
                    {content.quiz ? `Quiz (${content.quiz.questions.length} q. · ${content.quiz.attempts} réponses)` : 'Ajouter un quiz'}
                </Button>
                {content.status !== 'hidden' && (
                    <ConfirmButton
                        variant="ghost"
                        label={
                            <>
                                <EyeOff size={14} /> Masquer
                            </>
                        }
                        title="Masquer ce contenu ?"
                        message={content.creator ? 'Il disparaît de l’application. Le créateur recevra une notification avec le motif.' : 'Il disparaît de l’application.'}
                        reasonLabel="Motif"
                        reasonOptional={!content.creator}
                        confirmLabel="Masquer"
                        onConfirm={(reason) => router.post(`${url}/hide`, { reason: reason || null }, { preserveScroll: true })}
                    />
                )}
                <ConfirmButton
                    variant="ghost"
                    label={
                        <>
                            <Trash2 size={14} /> Supprimer
                        </>
                    }
                    title="Supprimer ce contenu ?"
                    message={`Le contenu, son quiz, ses commentaires et ses statistiques seront définitivement supprimés.${content.creator ? ' Le créateur recevra une notification avec le motif.' : ''}`}
                    reasonLabel="Motif"
                    reasonOptional={!content.creator}
                    confirmLabel="Supprimer"
                    danger
                    onConfirm={(reason) => router.delete(url, { data: { reason: reason || null } })}
                />
            </div>

            {content.cited_sources.length > 0 && (
                <div className="flex flex-col gap-1">
                    <p className="text-[12px] font-semibold text-muted">Sources citées</p>
                    {content.cited_sources.map((s, i) => (
                        <p key={i} className="text-[12px] text-foreground">
                            {s.url ? (
                                <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-link">
                                    {s.label}
                                </a>
                            ) : (
                                s.label
                            )}
                        </p>
                    ))}
                </div>
            )}
            {content.reviewer && <p className="text-[12px] text-muted">{`Relu par ${content.reviewer} le ${content.reviewed_at}`}</p>}

            {editing && (
                <ContentFormDialog
                    open
                    onClose={() => setEditing(false)}
                    slug={content.id}
                    options={options}
                    initial={{
                        title: content.title,
                        summary: content.summary ?? '',
                        body: content.body ?? '',
                        provider: content.provider,
                        youtube_url: '',
                        theme: content.theme?.id ?? '',
                        source: content.source_slug ?? '',
                        audience: content.audience,
                        author: content.author ?? '',
                        duration_seconds: content.duration_seconds,
                        comments_enabled: content.comments_enabled,
                        cited_sources: content.cited_sources.map((s) => ({ label: s.label, url: s.url ?? '' })),
                    }}
                />
            )}
            {editingQuiz && <QuizDialog slug={content.id} quiz={content.quiz} defaultPoints={options.quiz_points} onClose={() => setEditingQuiz(false)} />}
        </DetailPanel>
    );
}

function QuizDialog({ slug, quiz, defaultPoints, onClose }: { slug: string; quiz: Detail['quiz']; defaultPoints: number; onClose: () => void }) {
    const [value, setValue] = useState<QuizData>(
        quiz
            ? { title: quiz.title, points: quiz.points, is_active: quiz.is_active, questions: quiz.questions }
            : { points: defaultPoints, is_active: true, questions: [emptyQuestion()] },
    );
    const [errors, setErrors] = useState<Record<string, string>>({});
    const save = (data: QuizData | null) =>
        router.put(`/admin/contenus/${slug}/quiz`, { quiz: data } as never, { preserveScroll: true, onError: setErrors, onSuccess: onClose });

    return (
        <Dialog
            open
            onClose={onClose}
            title="Quiz express"
            size="lg"
            footer={
                <>
                    {quiz && (
                        <Button variant="danger-soft" onPress={() => save(null)}>
                            Supprimer le quiz
                        </Button>
                    )}
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={() => save(cleanQuiz(value))}>Enregistrer</Button>
                </>
            }
        >
            <QuizEditor value={value} onChange={setValue} errors={errors} />
        </Dialog>
    );
}

type YouTubeResult = {
    youtube_id: string;
    title: string;
    channel_title: string;
    thumbnail_url: string | null;
    duration_seconds: number;
    embeddable: boolean;
    view_count: number;
    already_imported: boolean;
    is_short: boolean;
};

function YouTubeImportDialog({ onClose, options }: { onClose: () => void; options: Props['options'] }) {
    const [q, setQ] = useState('');
    const [results, setResults] = useState<YouTubeResult[]>([]);
    const [picked, setPicked] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [theme, setTheme] = useState(options.themes[0]?.id ?? '');
    const [audience, setAudience] = useState('all');
    const [source, setSource] = useState('');
    const [publish, setPublish] = useState(false);
    const [shortsOnly, setShortsOnly] = useState(true);

    const search = async () => {
        if (!q.trim()) return;
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/admin/contenus/youtube/search?${new URLSearchParams({ q, shorts: shortsOnly ? '1' : '0' })}`, { headers: { Accept: 'application/json' } });
            const json = await res.json();
            if (!res.ok) throw new Error(json.message ?? 'Recherche impossible.');
            setResults(json.data);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Recherche impossible.');
        } finally {
            setLoading(false);
        }
    };

    const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

    return (
        <Dialog
            open
            onClose={onClose}
            title="Importer depuis YouTube"
            size="lg"
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Fermer
                    </Button>
                    <Button
                        isDisabled={picked.length === 0}
                        onPress={() => router.post('/admin/contenus/youtube/import', { ids: picked, theme, audience, source: source || null, publish }, { onSuccess: onClose })}
                    >
                        <CloudDownload size={16} /> {`Importer ${picked.length || ''}`}
                    </Button>
                </>
            }
        >
            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    void search();
                }}
            >
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Mots-clés ou lien d’une vidéo YouTube"
                    aria-label="Recherche YouTube"
                    className="h-11 flex-1 rounded-[10px] border border-border bg-field px-3 text-[14px] text-field-foreground"
                />
                <Button type="submit" isDisabled={loading}>
                    {loading ? 'Recherche…' : 'Rechercher'}
                </Button>
            </form>
            {error && <p className="text-[13px] text-danger">{error}</p>}
            <Checkbox
                label="Shorts uniquement (3 minutes max.)"
                description="Le flux de l’application n’affiche que les formats courts (réglable dans Paramètres)."
                checked={shortsOnly}
                onChange={setShortsOnly}
            />
            <p className="text-[12px] text-muted">Recherche SafeSearch stricte, vidéos intégrables uniquement.</p>

            <div className="flex max-h-[340px] flex-col gap-2 overflow-y-auto">
                {results.map((v) => {
                    const disabled = v.already_imported || !v.embeddable;
                    const on = picked.includes(v.youtube_id);
                    return (
                        <label key={v.youtube_id} className={`flex items-center gap-3 rounded-xl border p-2 ${on ? 'border-accent bg-accent-soft/40' : 'border-border'} ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
                            <input
                                type="checkbox"
                                disabled={disabled}
                                checked={on}
                                onChange={(e) => setPicked((p) => (e.target.checked ? [...p, v.youtube_id] : p.filter((x) => x !== v.youtube_id)))}
                                className="size-[18px] accent-[var(--accent)]"
                            />
                            {v.thumbnail_url && <img src={v.thumbnail_url} alt="" className="h-14 w-24 rounded-md object-cover" />}
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-semibold text-foreground">{v.title}</p>
                                <p className="text-[12px] text-muted">
                                    {v.is_short && <span className="mr-1.5 rounded bg-accent-soft px-1.5 py-0.5 font-semibold text-accent-soft-foreground">Short</span>}
                                    {`${v.channel_title} · ${fmt(v.duration_seconds)} · ${v.view_count.toLocaleString('fr-FR')} vues`}
                                </p>
                                {v.already_imported && <p className="text-[12px] text-warning">Déjà importée</p>}
                                {!v.embeddable && <p className="text-[12px] text-danger">Lecture intégrée interdite par la chaîne</p>}
                            </div>
                        </label>
                    );
                })}
            </div>

            <div className="grid grid-cols-3 gap-3">
                <SelectInput label="Catégorie" options={options.themes} value={theme} onChange={setTheme} />
                <SelectInput label="Classe d’âge" options={AUDIENCES} value={audience} onChange={setAudience} />
                <SelectInput label="Source" options={options.sources} placeholder="Auto (chaîne)" value={source} onChange={setSource} />
            </div>
            <Checkbox label="Publier directement (sinon « À classer »)" checked={publish} onChange={setPublish} />
        </Dialog>
    );
}

Contenus.layout = adminLayout([{ label: 'Contenus & quiz' }]);
