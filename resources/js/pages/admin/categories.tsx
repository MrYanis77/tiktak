/**
 * @page Back-office · Écran 19 · Catégories (thèmes) : tableau responsive, ajout, modification, suppression.
 * Données : /admin/categories (Admin\CatalogueController).
 */
import { Head, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Checkbox, ConfirmButton, Dialog, Panel, StatusBadge, TextArea, TextInput } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';

type Theme = { id: number; slug: string; label: string; color: string; icon: string | null; description: string | null; is_active: boolean; position: number; contents: number; followers: number };

const blank = { label: '', slug: '', color: '#7c5cff', icon: '', description: '', is_active: true, position: '' as number | '' };

/** 19 · Catégories (thèmes de l'application) */
export default function Categories({ themes }: { themes: Theme[] }) {
    const [editing, setEditing] = useState<Theme | 'new' | null>(null);

    return (
        <>
            <Head title="Catégories" />
            <PageHeader
                title="Catégories"
                description="Les thèmes proposés à l’inscription, dans le catalogue et pour les profils enfants. Une catégorie masquée disparaît de l’application."
                actions={
                    <Button onPress={() => setEditing('new')}>
                        <Plus size={18} /> Nouvelle catégorie
                    </Button>
                }
            />
            <Panel title={`${themes.length} catégories`}>
                <DataTable
                    label="Catégories"
                    rows={themes}
                    columns={[
                        { id: 'label', label: 'Catégorie', isRowHeader: true },
                        { id: 'description', label: 'Description', className: 'w-[40%]' },
                        { id: 'contents', label: 'Contenus' },
                        { id: 'followers', label: 'Abonnés' },
                        { id: 'status', label: 'Statut' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(t, col) =>
                        col === 'label' ? (
                            <span className="inline-flex items-center gap-2 font-semibold" style={{ color: t.color }}>
                                <span className="size-3 rounded-full" style={{ backgroundColor: t.color }} />
                                {t.label}
                                <code className="text-[11px] text-muted">{t.slug}</code>
                            </span>
                        ) : col === 'description' ? (
                            <span className="text-muted">{t.description}</span>
                        ) : col === 'contents' ? (
                            t.contents
                        ) : col === 'followers' ? (
                            t.followers
                        ) : col === 'status' ? (
                            <StatusBadge status={t.is_active ? 'active' : 'hidden'} />
                        ) : (
                            <div className="flex justify-end gap-1">
                                <Button isIconOnly size="sm" variant="ghost" aria-label={`Modifier ${t.label}`} onPress={() => setEditing(t)}>
                                    <Pencil size={15} />
                                </Button>
                                <ConfirmButton
                                    variant="ghost"
                                    label={<Trash2 size={15} />}
                                    title={`Supprimer « ${t.label} » ?`}
                                    message="Possible uniquement si aucun contenu n’y est rattaché."
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={() => router.delete(`/admin/categories/${t.id}`, { preserveScroll: true })}
                                />
                            </div>
                        )
                    }
                />
            </Panel>
            {editing && <ThemeDialog theme={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
        </>
    );
}

function ThemeDialog({ theme, onClose }: { theme: Theme | null; onClose: () => void }) {
    const [v, setV] = useState(theme ? { ...theme, icon: theme.icon ?? '', description: theme.description ?? '' } : blank);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const submit = () => {
        const opts = { preserveScroll: true, onError: setErrors, onSuccess: onClose };
        if (theme) router.put(`/admin/categories/${theme.id}`, v as never, opts);
        else router.post('/admin/categories', v as never, opts);
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={theme ? `Modifier « ${theme.label} »` : 'Nouvelle catégorie'}
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={submit}>Enregistrer</Button>
                </>
            }
        >
            <TextInput label="Nom" value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} error={errors.label} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TextInput label="Identifiant" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} error={errors.slug} hint="Généré si vide" />
                <TextInput label="Couleur" type="color" value={v.color} onChange={(e) => setV({ ...v, color: e.target.value })} error={errors.color} />
                <TextInput label="Ordre" type="number" min={0} value={v.position} onChange={(e) => setV({ ...v, position: e.target.value === '' ? '' : Number(e.target.value) })} />
            </div>
            <TextInput label="Icône (nom Lucide)" value={v.icon} onChange={(e) => setV({ ...v, icon: e.target.value })} />
            <TextArea label="Description" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} error={errors.description} />
            <Checkbox label="Visible dans l’application" checked={v.is_active} onChange={(is_active) => setV({ ...v, is_active })} />
        </Dialog>
    );
}

Categories.layout = adminLayout([{ label: 'Catégories' }]);
