/**
 * @page Back-office · Journal d’activité : chaque action d’un administrateur (traçabilité RGPD).
 */
import { Head } from '@inertiajs/react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { FilterBar, Pagination, Panel } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Log = { id: number; action: string; user: string | null; subject: string | null; properties: Record<string, unknown> | null; ip: string | null; created_at: string };

/** Journal des actions du back-office */
export default function Journal({ logs, filters }: { logs: Paginated<Log>; filters: { action?: string } }) {
    return (
        <>
            <Head title="Journal d’activité" />
            <PageHeader title="Journal d’activité" description="Toutes les actions réalisées dans le back-office : qui, quoi, quand et depuis quelle adresse." />
            <FilterBar
                search={false}
                placeholder=""
                filters={[
                    {
                        key: 'action',
                        label: 'Toutes les actions',
                        value: filters.action,
                        options: ['content', 'quiz', 'report', 'comment', 'message', 'conversation', 'user', 'child', 'consent', 'theme', 'source', 'admin', 'settings'].map((a) => ({ id: a, label: a })),
                    },
                ]}
            />
            <Panel>
                <DataTable
                    label="Journal"
                    rows={logs.data}
                    rowHeight="h-12"
                    empty="Aucune action enregistrée."
                    columns={[
                        { id: 'date', label: 'Date', isRowHeader: true },
                        { id: 'user', label: 'Administrateur' },
                        { id: 'action', label: 'Action' },
                        { id: 'subject', label: 'Élément' },
                        { id: 'details', label: 'Détails', className: 'w-[30%]' },
                        { id: 'ip', label: 'IP' },
                    ]}
                    renderCell={(l, col) =>
                        col === 'date' ? (
                            <span className="text-muted">{l.created_at}</span>
                        ) : col === 'user' ? (
                            l.user ?? '—'
                        ) : col === 'action' ? (
                            <code className="text-accent-soft-foreground">{l.action}</code>
                        ) : col === 'subject' ? (
                            <span className="text-muted">{l.subject ?? '—'}</span>
                        ) : col === 'details' ? (
                            <code className="line-clamp-2 text-[11px] text-muted">{l.properties ? JSON.stringify(l.properties) : ''}</code>
                        ) : (
                            <span className="text-muted">{l.ip}</span>
                        )
                    }
                />
                <Pagination meta={logs.meta} />
            </Panel>
        </>
    );
}

Journal.layout = adminLayout([{ label: 'Journal d’activité' }]);
