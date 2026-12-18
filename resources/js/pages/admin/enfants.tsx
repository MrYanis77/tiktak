/**
 * @page Back-office · Profils enfants (moins de 13 ans, rattachés à un parent) : modifier, débloquer le code, supprimer.
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Badge, Checkbox, ConfirmButton, Dialog, FilterBar, Pagination, Panel, TextInput } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Child = { id: number; name: string; age: number; points: number; daily_limit_min: number; used_min: number; themes: string[]; parent: string | null; parent_id: number; locked: boolean };

/** Profils enfants (moins de 13 ans, sans compte) */
export default function Enfants({ children, filters }: { children: Paginated<Child>; filters: { q?: string } }) {
    const [editing, setEditing] = useState<Child | null>(null);

    return (
        <>
            <Head title="Profils enfants" />
            <PageHeader title="Profils enfants" description="Profils sans compte créés par les majeurs. Les enfants ne peuvent ni créer de vidéo, ni écrire de message, ni commenter." />
            <FilterBar query={filters.q} placeholder="Rechercher un prénom ou le pseudonyme du parent…" />
            <Panel>
                <DataTable
                    label="Profils enfants"
                    rows={children.data}
                    empty="Aucun profil enfant."
                    columns={[
                        { id: 'name', label: 'Enfant', isRowHeader: true },
                        { id: 'parent', label: 'Parent' },
                        { id: 'themes', label: 'Thèmes' },
                        { id: 'time', label: 'Aujourd’hui' },
                        { id: 'points', label: 'Points' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(c, col) =>
                        col === 'name' ? (
                            <span className="flex items-center gap-2 font-semibold">
                                {`${c.name} · ${c.age} ans`}
                                {c.locked && <Badge tone="danger">Code verrouillé</Badge>}
                            </span>
                        ) : col === 'parent' ? (
                            <Link href={`/admin/comptes/${c.parent_id}`} className="text-link">
                                {c.parent}
                            </Link>
                        ) : col === 'themes' ? (
                            <span className="text-muted">{c.themes.join(', ') || '—'}</span>
                        ) : col === 'time' ? (
                            <span className="text-muted">{`${c.used_min} / ${c.daily_limit_min} min`}</span>
                        ) : col === 'points' ? (
                            c.points
                        ) : (
                            <div className="flex justify-end gap-1">
                                <Button isIconOnly size="sm" variant="ghost" aria-label={`Modifier ${c.name}`} onPress={() => setEditing(c)}>
                                    <Pencil size={15} />
                                </Button>
                                <ConfirmButton
                                    variant="ghost"
                                    label={<Trash2 size={15} />}
                                    title={`Supprimer le profil de ${c.name} ?`}
                                    message="Son historique, ses points et ses réglages seront supprimés."
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={() => router.delete(`/admin/enfants/${c.id}`, { preserveScroll: true })}
                                />
                            </div>
                        )
                    }
                />
                <Pagination meta={children.meta} />
            </Panel>
            {editing && <ChildDialog child={editing} onClose={() => setEditing(null)} />}
        </>
    );
}

function ChildDialog({ child, onClose }: { child: Child; onClose: () => void }) {
    const [v, setV] = useState({ name: child.name, age: child.age, daily_limit_min: child.daily_limit_min, points: child.points, unlock: false });
    const [errors, setErrors] = useState<Record<string, string>>({});

    return (
        <Dialog
            open
            onClose={onClose}
            title={`Profil de ${child.name}`}
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={() => router.put(`/admin/enfants/${child.id}`, v, { preserveScroll: true, onError: setErrors, onSuccess: onClose })}>Enregistrer</Button>
                </>
            }
        >
            <div className="grid grid-cols-2 gap-3">
                <TextInput label="Prénom" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors.name} />
                <TextInput label="Âge" type="number" min={1} max={12} value={v.age} onChange={(e) => setV({ ...v, age: Number(e.target.value) })} error={errors.age} />
                <TextInput label="Limite (min / jour)" type="number" min={5} value={v.daily_limit_min} onChange={(e) => setV({ ...v, daily_limit_min: Number(e.target.value) })} error={errors.daily_limit_min} />
                <TextInput label="Points" type="number" min={0} value={v.points} onChange={(e) => setV({ ...v, points: Number(e.target.value) })} error={errors.points} />
            </div>
            {child.locked && <Checkbox label="Déverrouiller le code de sortie" checked={v.unlock} onChange={(unlock) => setV({ ...v, unlock })} />}
        </Dialog>
    );
}

Enfants.layout = adminLayout([{ label: 'Profils enfants' }]);
