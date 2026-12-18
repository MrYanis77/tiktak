/**
 * @page Back-office · Lecture d’une conversation : masquer / rétablir / supprimer un message avec motif envoyé à son auteur.
 */
import { Head, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';

import { PageHeader } from '@/components/admin/parts';
import { Badge, ConfirmButton, Panel } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';

type Props = {
    conversation: {
        id: number;
        users: { id: number; pseudo: string }[];
        messages: { id: number; body: string; user: string | null; user_id: number; is_hidden: boolean; reports: number; created_at: string }[];
    };
};

export default function Conversation({ conversation }: Props) {
    const first = conversation.users[0]?.id;

    return (
        <>
            <Head title={`Conversation #${conversation.id}`} />
            <PageHeader title={conversation.users.map((u) => u.pseudo).join(' · ')} description={`Conversation #${conversation.id} · ${conversation.messages.length} messages`} />
            <Panel>
                <div className="flex flex-col gap-2">
                    {conversation.messages.map((m) => (
                        <div key={m.id} className={`flex items-start gap-2 ${m.user_id === first ? '' : 'flex-row-reverse'}`}>
                            <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${m.is_hidden ? 'opacity-50' : ''} ${m.user_id === first ? 'bg-surface-secondary' : 'bg-accent-soft'}`}>
                                <p className="text-[12px] font-semibold text-muted">{`${m.user} · ${m.created_at}`}</p>
                                <p className="text-[14px] whitespace-pre-wrap text-foreground">{m.body}</p>
                                <div className="mt-1 flex gap-1">
                                    {m.is_hidden && <Badge>Masqué</Badge>}
                                    {m.reports > 0 && <Badge tone="danger">{`${m.reports} signalement(s)`}</Badge>}
                                </div>
                            </div>
                            <div className="flex flex-col">
                                {m.is_hidden ? (
                                    <Button isIconOnly size="sm" variant="ghost" aria-label="Rétablir" onPress={() => router.post(`/admin/messages/message/${m.id}/toggle`, {}, { preserveScroll: true })}>
                                        <Eye size={14} />
                                    </Button>
                                ) : (
                                    <ConfirmButton
                                        variant="ghost"
                                        ariaLabel="Masquer"
                                        label={<EyeOff size={14} />}
                                        title="Masquer ce message ?"
                                        message="Son auteur recevra une notification avec le motif."
                                        reasonLabel="Motif envoyé à l’auteur"
                                        confirmLabel="Masquer"
                                        onConfirm={(reason) => router.post(`/admin/messages/message/${m.id}/toggle`, { reason }, { preserveScroll: true })}
                                    />
                                )}
                                <ConfirmButton
                                    variant="ghost"
                                    ariaLabel="Supprimer"
                                    label={<Trash2 size={14} />}
                                    title="Supprimer ce message ?"
                                    message="Le message sera supprimé pour les deux participants. Son auteur recevra une notification avec le motif."
                                    reasonLabel="Motif envoyé à l’auteur"
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={(reason) => router.delete(`/admin/messages/message/${m.id}`, { data: { reason }, preserveScroll: true })}
                                />
                            </div>
                        </div>
                    ))}
                    {conversation.messages.length === 0 && <p className="text-[14px] text-muted">Aucun message.</p>}
                </div>
            </Panel>
        </>
    );
}

Conversation.layout = adminLayout([{ label: 'Messages privés', href: '/admin/messages' }, { label: 'Conversation' }]);
