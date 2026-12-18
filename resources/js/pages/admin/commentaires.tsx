/**
 * @page Back-office · Commentaires : masquer / rétablir / supprimer avec motif envoyé à l’auteur.
 * Données : /admin/commentaires (Admin\ModerationController).
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Badge, ConfirmButton, FilterBar, Pagination, Panel, StatusBadge } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Paginated } from '@/types';

type Comment = { id: number; body: string; is_hidden: boolean; reports: number; user: string | null; user_id: number; content: string | null; content_slug: string | null; created_at: string };

export default function Commentaires({ comments, filters }: { comments: Paginated<Comment>; filters: { q?: string; hidden?: string } }) {
    return (
        <>
            <Head title="Commentaires" />
            <PageHeader title="Commentaires" description="Modère les commentaires publiés sous les contenus. Un commentaire masqué n’est plus visible dans l’application." />
            <FilterBar
                query={filters.q}
                placeholder="Rechercher dans les commentaires…"
                filters={[{ key: 'hidden', label: 'Tous', value: filters.hidden, options: [{ id: '0', label: 'Visibles' }, { id: '1', label: 'Masqués' }] }]}
            />
            <Panel>
                <DataTable
                    label="Commentaires"
                    rows={comments.data}
                    empty="Aucun commentaire."
                    columns={[
                        { id: 'body', label: 'Commentaire', isRowHeader: true, className: 'w-[45%]' },
                        { id: 'user', label: 'Auteur' },
                        { id: 'content', label: 'Contenu' },
                        { id: 'status', label: 'Statut' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(c, col) =>
                        col === 'body' ? (
                            <div className="flex flex-col gap-0.5">
                                <span className="line-clamp-2 text-foreground">{c.body}</span>
                                <span className="text-[12px] text-muted">{c.created_at}</span>
                            </div>
                        ) : col === 'user' ? (
                            <Link href={`/admin/comptes/${c.user_id}`} className="text-link">
                                {c.user}
                            </Link>
                        ) : col === 'content' ? (
                            <Link href={`/admin/contenus?selected=${c.content_slug}`} className="line-clamp-1 text-muted hover:underline">
                                {c.content}
                            </Link>
                        ) : col === 'status' ? (
                            <div className="flex gap-1">
                                <StatusBadge status={c.is_hidden ? 'hidden' : 'visible'} />
                                {c.reports > 0 && <Badge tone="danger">{`${c.reports} signal.`}</Badge>}
                            </div>
                        ) : (
                            <div className="flex justify-end gap-1">
                                {c.is_hidden ? (
                                    <Button isIconOnly size="sm" variant="ghost" aria-label="Rétablir" onPress={() => router.post(`/admin/commentaires/${c.id}/toggle`, {}, { preserveScroll: true })}>
                                        <Eye size={15} />
                                    </Button>
                                ) : (
                                    <ConfirmButton
                                        variant="ghost"
                                        ariaLabel="Masquer"
                                        label={<EyeOff size={15} />}
                                        title="Masquer ce commentaire ?"
                                        message="Son auteur recevra une notification avec le motif."
                                        reasonLabel="Motif envoyé à l’auteur"
                                        confirmLabel="Masquer"
                                        onConfirm={(reason) => router.post(`/admin/commentaires/${c.id}/toggle`, { reason }, { preserveScroll: true })}
                                    />
                                )}
                                <ConfirmButton
                                    variant="ghost"
                                    ariaLabel="Supprimer"
                                    label={<Trash2 size={15} />}
                                    title="Supprimer ce commentaire ?"
                                    message="Le commentaire et ses réponses seront supprimés définitivement. Son auteur recevra une notification avec le motif."
                                    reasonLabel="Motif envoyé à l’auteur"
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={(reason) => router.delete(`/admin/commentaires/${c.id}`, { data: { reason }, preserveScroll: true })}
                                />
                            </div>
                        )
                    }
                />
                <Pagination meta={comments.meta} />
            </Panel>
        </>
    );
}

Commentaires.layout = adminLayout([{ label: 'Commentaires' }]);
