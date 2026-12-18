/**
 * @page Back-office · Écran 21 · Comptes majeurs et mineurs : recherche, filtres, création. Données : /admin/comptes.
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { Indicators, PageHeader } from '@/components/admin/parts';
import { UserFormDialog } from '@/components/admin/user-form';
import { Badge, FilterBar, Pagination, Panel, StatusBadge } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Option, Paginated } from '@/types';

export type UserRow = {
    id: number;
    pseudo: string;
    email: string;
    role: 'adult' | 'teen';
    role_label: string;
    age: number | null;
    status: string;
    status_label: string;
    points: number;
    children: number;
    contents: number;
    created_at: string;
};

const RULES = [
    { title: 'Majeur', detail: '18+ · Tous les contenus · crée vidéos et quiz · profils enfants' },
    { title: 'Mineur', detail: '13–17 · Contenus Tous publics et 13+ · crée vidéos et quiz' },
    { title: 'Enfant', detail: '-13 · Sans compte · flux choisi par le parent · ne crée rien' },
    { title: 'Admin', detail: 'Web uniquement · gestion du back-office' },
];

/** 21 · Comptes (majeurs et mineurs) */
export default function Comptes({ users, filters, counts, themes }: { users: Paginated<UserRow>; filters: Record<string, string | undefined>; counts: Record<string, number>; themes: Option[] }) {
    const [creating, setCreating] = useState(false);

    return (
        <>
            <Head title="Comptes" />
            <PageHeader
                title="Comptes et profils"
                description="Gère les comptes, leurs accès, leurs points et leur statut."
                actions={
                    <Button onPress={() => setCreating(true)}>
                        <Plus size={18} /> Nouveau compte
                    </Button>
                }
            />
            <div className="grid grid-cols-2 gap-4 rounded-2xl bg-surface p-4 lg:grid-cols-4">
                {RULES.map((r) => (
                    <div key={r.title} className="flex flex-col gap-1 rounded-xl bg-surface-secondary px-4 py-2.5">
                        <span className="text-[15px] font-semibold text-foreground">{r.title}</span>
                        <span className="text-[12px] text-muted">{r.detail}</span>
                    </div>
                ))}
            </div>
            <Indicators
                items={[
                    { value: counts.adults, label: 'majeurs' },
                    { value: counts.teens, label: 'mineurs', tone: 'teal' },
                    { value: counts.children, label: 'profils enfants', tone: 'teal' },
                    { value: counts.suspended, label: 'comptes suspendus', tone: 'danger' },
                ]}
            />
            <FilterBar
                query={filters.q}
                placeholder="Rechercher un pseudonyme, un e-mail, un nom…"
                filters={[
                    { key: 'role', label: 'Tous les profils', value: filters.role, options: [{ id: 'adult', label: 'Majeurs' }, { id: 'teen', label: 'Mineurs' }] },
                    {
                        key: 'status',
                        label: 'Tous les statuts',
                        value: filters.status,
                        options: [
                            { id: 'active', label: 'Actifs' },
                            { id: 'pending_consent', label: 'Accord en attente' },
                            { id: 'suspended', label: 'Suspendus' },
                        ],
                    },
                ]}
            />
            <Panel>
                <DataTable
                    label="Comptes"
                    rows={users.data}
                    onSelect={(id) => router.visit(`/admin/comptes/${id}`)}
                    empty="Aucun compte."
                    columns={[
                        { id: 'pseudo', label: 'Compte', isRowHeader: true, className: 'w-[32%]' },
                        { id: 'role', label: 'Profil' },
                        { id: 'activity', label: 'Activité' },
                        { id: 'status', label: 'Statut' },
                        { id: 'created', label: 'Inscrit le' },
                    ]}
                    renderCell={(u, col) =>
                        col === 'pseudo' ? (
                            <div className="flex flex-col">
                                <Link href={`/admin/comptes/${u.id}`} className="font-semibold text-foreground hover:underline">
                                    {u.pseudo}
                                </Link>
                                <span className="text-[12px] text-muted">{u.email}</span>
                            </div>
                        ) : col === 'role' ? (
                            <Badge tone={u.role === 'adult' ? 'accent' : 'info'}>{`${u.role_label}${u.age !== null ? ` · ${u.age} ans` : ''}`}</Badge>
                        ) : col === 'activity' ? (
                            <span className="text-muted">{`${u.points} pts · ${u.contents} vidéos${u.role === 'adult' ? ` · ${u.children} enfant(s)` : ''}`}</span>
                        ) : col === 'status' ? (
                            <StatusBadge status={u.status} />
                        ) : (
                            <span className="text-muted">{u.created_at}</span>
                        )
                    }
                />
                <Pagination meta={users.meta} />
            </Panel>
            {creating && <UserFormDialog themes={themes} onClose={() => setCreating(false)} />}
        </>
    );
}

Comptes.layout = adminLayout([{ label: 'Comptes' }]);
