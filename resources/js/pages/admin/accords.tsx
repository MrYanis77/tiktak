/**
 * @page Back-office · Accords parentaux des 13–14 ans : accepter, refuser ou renvoyer l’e-mail au parent.
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { ConfirmButton, FilterBar, Pagination, Panel, StatusBadge } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Consent = {
    id: number;
    parent_email: string;
    teen: string | null;
    teen_id: number;
    teen_age: number | null;
    teen_status: string | null;
    status: string;
    expires_at: string;
    responded_at: string | null;
    created_at: string;
};

/** Accords parentaux des 13–14 ans (écrans 25 et 43) */
export default function Accords({ consents, filters }: { consents: Paginated<Consent>; filters: { status?: string } }) {
    return (
        <>
            <Head title="Accords parentaux" />
            <PageHeader title="Accords parentaux" description="Demandes envoyées aux parents des mineurs de 13 et 14 ans. Sans accord, le compte reste inactif." />
            <FilterBar
                search={false}
                placeholder=""
                filters={[
                    {
                        key: 'status',
                        label: 'Tous les statuts',
                        value: filters.status,
                        options: [
                            { id: 'pending', label: 'En attente' },
                            { id: 'accepted', label: 'Acceptés' },
                            { id: 'refused', label: 'Refusés' },
                            { id: 'expired', label: 'Expirés' },
                        ],
                    },
                ]}
            />
            <Panel>
                <DataTable
                    label="Accords parentaux"
                    rows={consents.data}
                    empty="Aucune demande."
                    columns={[
                        { id: 'teen', label: 'Mineur', isRowHeader: true },
                        { id: 'parent', label: 'E-mail du parent' },
                        { id: 'dates', label: 'Demande' },
                        { id: 'status', label: 'Statut' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(c, col) =>
                        col === 'teen' ? (
                            <Link href={`/admin/comptes/${c.teen_id}`} className="font-semibold text-foreground hover:underline">
                                {`${c.teen} · ${c.teen_age ?? '?'} ans`}
                            </Link>
                        ) : col === 'parent' ? (
                            <span className="text-muted">{c.parent_email}</span>
                        ) : col === 'dates' ? (
                            <span className="text-[12px] text-muted">{c.responded_at ? `Réponse le ${c.responded_at}` : `Envoyée le ${c.created_at} · expire le ${c.expires_at}`}</span>
                        ) : col === 'status' ? (
                            <StatusBadge status={c.status} />
                        ) : (
                            <div className="flex justify-end gap-1">
                                {c.status === 'pending' && (
                                    <>
                                        <ConfirmButton
                                            label="Valider"
                                            title="Valider manuellement ?"
                                            message="À utiliser uniquement si l’accord du représentant légal a été vérifié par un autre moyen."
                                            confirmLabel="Valider"
                                            onConfirm={() => router.post(`/admin/accords/${c.id}/accept`, {}, { preserveScroll: true })}
                                        />
                                        <Button size="sm" variant="ghost" onPress={() => router.post(`/admin/accords/${c.id}/refuse`, {}, { preserveScroll: true })}>
                                            Refuser
                                        </Button>
                                    </>
                                )}
                                {c.teen_status === 'pending_consent' && c.status !== 'pending' && (
                                    <Button size="sm" variant="secondary" onPress={() => router.post(`/admin/accords/${c.id}/resend`, {}, { preserveScroll: true })}>
                                        Renvoyer
                                    </Button>
                                )}
                            </div>
                        )
                    }
                />
                <Pagination meta={consents.meta} />
            </Panel>
        </>
    );
}

Accords.layout = adminLayout([{ label: 'Accords parentaux' }]);
