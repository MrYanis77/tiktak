/**
 * @page Back-office · Sources partenaires (fiche source de l’app, écran 09) : ajout, modification, suppression.
 * Données : /admin/sources (Admin\CatalogueController).
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { BadgeCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Checkbox, ConfirmButton, Dialog, FilterBar, Pagination, Panel, StatusBadge, TextArea, TextInput } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Source = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    website: string | null;
    youtube_channel_id: string | null;
    logo_url: string | null;
    is_verified: boolean;
    is_active: boolean;
    contents: number;
};

/** Sources partenaires (fiche source, écran 09) */
export default function Sources({ sources, filters }: { sources: Paginated<Source>; filters: { q?: string } }) {
    const [editing, setEditing] = useState<Source | 'new' | null>(null);

    return (
        <>
            <Head title="Sources" />
            <PageHeader
                title="Sources"
                description="Institutions, médias et chaînes YouTube partenaires. Une source vérifiée affiche « Sélectionnée par Tik Tak »."
                actions={
                    <Button onPress={() => setEditing('new')}>
                        <Plus size={18} /> Nouvelle source
                    </Button>
                }
            />
            <FilterBar query={filters.q} placeholder="Rechercher une source…" />
            <Panel>
                <DataTable
                    label="Sources"
                    rows={sources.data}
                    columns={[
                        { id: 'name', label: 'Source', isRowHeader: true, className: 'w-[35%]' },
                        { id: 'youtube', label: 'Chaîne YouTube' },
                        { id: 'contents', label: 'Contenus' },
                        { id: 'status', label: 'Statut' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(s, col) =>
                        col === 'name' ? (
                            <div className="flex items-center gap-3">
                                {s.logo_url ? <img src={s.logo_url} alt="" className="size-9 rounded-full object-cover" /> : <div className="size-9 rounded-full bg-surface-secondary" />}
                                <div className="flex flex-col">
                                    <span className="flex items-center gap-1 font-semibold text-foreground">
                                        {s.name} {s.is_verified && <BadgeCheck size={14} className="text-accent" />}
                                    </span>
                                    {s.website && (
                                        <a href={s.website} target="_blank" rel="noreferrer noopener" className="text-[12px] text-link">
                                            {s.website.replace(/^https?:\/\//, '')}
                                        </a>
                                    )}
                                </div>
                            </div>
                        ) : col === 'youtube' ? (
                            <code className="text-[12px] text-muted">{s.youtube_channel_id ?? '—'}</code>
                        ) : col === 'contents' ? (
                            <Link href={`/admin/contenus?q=${encodeURIComponent(s.name)}`} className="text-link">
                                {s.contents}
                            </Link>
                        ) : col === 'status' ? (
                            <StatusBadge status={s.is_active ? 'active' : 'hidden'} />
                        ) : (
                            <div className="flex justify-end gap-1">
                                <Button isIconOnly size="sm" variant="ghost" aria-label={`Modifier ${s.name}`} onPress={() => setEditing(s)}>
                                    <Pencil size={15} />
                                </Button>
                                <ConfirmButton
                                    variant="ghost"
                                    label={<Trash2 size={15} />}
                                    title={`Supprimer « ${s.name} » ?`}
                                    message="Les contenus de cette source sont conservés, sans source rattachée."
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={() => router.delete(`/admin/sources/${s.id}`, { preserveScroll: true })}
                                />
                            </div>
                        )
                    }
                />
                <Pagination meta={sources.meta} />
            </Panel>
            {editing && <SourceDialog source={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
        </>
    );
}

function SourceDialog({ source, onClose }: { source: Source | null; onClose: () => void }) {
    const [v, setV] = useState({
        name: source?.name ?? '',
        slug: source?.slug ?? '',
        description: source?.description ?? '',
        website: source?.website ?? '',
        youtube_channel_id: source?.youtube_channel_id ?? '',
        logo_url: source?.logo_url ?? '',
        is_verified: source?.is_verified ?? true,
        is_active: source?.is_active ?? true,
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const submit = () => {
        const opts = { preserveScroll: true, onError: setErrors, onSuccess: onClose };
        if (source) router.put(`/admin/sources/${source.id}`, v, opts);
        else router.post('/admin/sources', v, opts);
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={source ? `Modifier « ${source.name} »` : 'Nouvelle source'}
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={submit}>Enregistrer</Button>
                </>
            }
        >
            <div className="grid grid-cols-2 gap-3">
                <TextInput label="Nom" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors.name} />
                <TextInput label="Identifiant" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} error={errors.slug} hint="Généré si vide" />
            </div>
            <TextInput label="Site web" type="url" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} error={errors.website} />
            <TextInput
                label="ID de chaîne YouTube"
                placeholder="UCxxxxxxxxxxxxxxxxxxxxxx"
                value={v.youtube_channel_id}
                onChange={(e) => setV({ ...v, youtube_channel_id: e.target.value })}
                error={errors.youtube_channel_id}
                hint="Les vidéos importées de cette chaîne sont rattachées automatiquement ; logo et description complétés si vides."
            />
            <TextInput label="URL du logo (https)" value={v.logo_url} onChange={(e) => setV({ ...v, logo_url: e.target.value })} error={errors.logo_url} />
            <TextArea label="Description" rows={4} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
            <Checkbox label="Source vérifiée (« Sélectionnée par Tik Tak »)" checked={v.is_verified} onChange={(is_verified) => setV({ ...v, is_verified })} />
            <Checkbox label="Active" checked={v.is_active} onChange={(is_active) => setV({ ...v, is_active })} />
        </Dialog>
    );
}

Sources.layout = adminLayout([{ label: 'Sources' }]);
