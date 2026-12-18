/**
 * @page Back-office · Messages privés : liste des conversations (filtre « signalées »). Chaque lecture est tracée au journal.
 */
import { Head, Link } from '@inertiajs/react';
import { Lock } from 'lucide-react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Badge, FilterBar, Pagination, Panel } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Conversation = { id: number; users: { id: number; pseudo: string; role: string }[]; messages: number; reported: number; last_message_at: string | null };

export default function Messages({ conversations, filters }: { conversations: Paginated<Conversation>; filters: { q?: string; reported?: string } }) {
    return (
        <>
            <Head title="Messages privés" />
            <PageHeader title="Messages privés" description="Conversations entre comptes qui se suivent mutuellement. N’ouvre une conversation qu’en cas de signalement." />
            <div className="flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-[13px] text-muted">
                <Lock size={16} /> Chaque ouverture de conversation est enregistrée dans le journal d’activité.
            </div>
            <FilterBar
                query={filters.q}
                placeholder="Rechercher un pseudonyme…"
                filters={[{ key: 'reported', label: 'Toutes', value: filters.reported, options: [{ id: '1', label: 'Avec messages signalés' }] }]}
            />
            <Panel>
                <DataTable
                    label="Conversations"
                    rows={conversations.data}
                    empty="Aucune conversation."
                    columns={[
                        { id: 'users', label: 'Participants', isRowHeader: true, className: 'w-[45%]' },
                        { id: 'messages', label: 'Messages' },
                        { id: 'last', label: 'Dernier message' },
                        { id: 'open', label: '' },
                    ]}
                    renderCell={(c, col) =>
                        col === 'users' ? (
                            <span className="flex flex-wrap items-center gap-2">
                                {c.users.map((u) => (
                                    <Link key={u.id} href={`/admin/comptes/${u.id}`} className="font-semibold text-foreground hover:underline">
                                        {`${u.pseudo}`}
                                        <span className="ml-1 text-[12px] font-normal text-muted">{u.role}</span>
                                    </Link>
                                ))}
                                {c.reported > 0 && <Badge tone="danger">{`${c.reported} signalé(s)`}</Badge>}
                            </span>
                        ) : col === 'messages' ? (
                            c.messages
                        ) : col === 'last' ? (
                            <span className="text-muted">{c.last_message_at ?? '—'}</span>
                        ) : (
                            <Link href={`/admin/messages/${c.id}`} className="text-link">
                                Ouvrir
                            </Link>
                        )
                    }
                />
                <Pagination meta={conversations.meta} />
            </Panel>
        </>
    );
}

Messages.layout = adminLayout([{ label: 'Messages privés' }]);
