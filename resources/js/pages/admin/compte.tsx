/**
 * @page Back-office · Fiche d’un compte : informations, quota de vidéos, blocages, signalements reçus, activité,
 * enfants, créations ; modifier (l’utilisateur est notifié des changements), suspendre, réactiver, supprimer.
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { KeyRound, LogOut, Pencil, Trash2, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '@/components/admin/parts';
import { UserFormDialog } from '@/components/admin/user-form';
import { Badge, ConfirmButton, Panel, StatusBadge } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Option } from '@/types';

import type { UserRow } from './comptes';

type Props = {
    user: UserRow & {
        name: string | null;
        birthdate: string | null;
        bio: string | null;
        streak_days: number;
        daily_limit_min: number;
        daily_video_quota: number;
        max_video_quota: number;
        videos_today: number;
        blocks: { blocking: number; blocked_by: number };
        reports_received: number;
        leaderboard_opt_in: boolean;
        allow_messages: boolean;
        suspension_reason: string | null;
        last_login_at: string | null;
        themes: string[];
        tokens: number;
        counts: Record<string, number>;
        children_list: { id: number; name: string; age: number; points: number; limit: number; themes: string[] }[];
        contents_list: { id: string; title: string; status: string; created_at: string }[];
        consents: { id: number; parent_email: string; status: string; created_at: string }[];
    };
    themes: Option[];
};

/** Fiche d'un compte : informations, activité, enfants, créations, actions. */
export default function Compte({ user, themes }: Props) {
    const [editing, setEditing] = useState(false);
    const base = `/admin/comptes/${user.id}`;

    return (
        <>
            <Head title={user.pseudo} />
            <PageHeader
                title={user.pseudo}
                description={`${user.email} · inscrit·e le ${user.created_at}${user.last_login_at ? ` · dernière connexion ${user.last_login_at}` : ''}`}
                actions={
                    <>
                        <Button variant="secondary" onPress={() => setEditing(true)}>
                            <Pencil size={16} /> Modifier
                        </Button>
                        {user.status === 'suspended' ? (
                            <Button variant="secondary" onPress={() => router.post(`${base}/reactivate`, {}, { preserveScroll: true })}>
                                <UserCheck size={16} /> Réactiver
                            </Button>
                        ) : (
                            <ConfirmButton
                                size="md"
                                label={
                                    <>
                                        <UserX size={16} /> Suspendre
                                    </>
                                }
                                title={`Suspendre ${user.pseudo}`}
                                message="Le compte est déconnecté de tous ses appareils et ne peut plus se connecter."
                                reasonLabel="Motif (envoyé à l’utilisateur)"
                                confirmLabel="Suspendre"
                                danger
                                onConfirm={(reason) => router.post(`${base}/suspend`, { reason }, { preserveScroll: true })}
                            />
                        )}
                    </>
                }
            />

            <div className="flex flex-wrap gap-2">
                <Badge tone={user.role === 'adult' ? 'accent' : 'info'}>{`${user.role_label}${user.age !== null ? ` · ${user.age} ans` : ''}`}</Badge>
                <StatusBadge status={user.status} />
                {user.suspension_reason && <Badge tone="danger">{`Motif : ${user.suspension_reason}`}</Badge>}
                {!user.leaderboard_opt_in && <Badge>Hors classement</Badge>}
                {!user.allow_messages && <Badge>Messages fermés</Badge>}
            </div>

            <div className="grid gap-6 xl:grid-cols-3">
                <Panel title="Informations">
                    <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-2 gap-y-2 text-[13px] sm:grid-cols-[130px_minmax(0,1fr)]">
                        <dt className="text-muted">Nom</dt>
                        <dd>{user.name ?? '—'}</dd>
                        <dt className="text-muted">Naissance</dt>
                        <dd>{user.birthdate ?? '—'}</dd>
                        <dt className="text-muted">Points</dt>
                        <dd>{user.points}</dd>
                        <dt className="text-muted">Série</dt>
                        <dd>{`${user.streak_days} jour(s)`}</dd>
                        <dt className="text-muted">Limite</dt>
                        <dd>{`${user.daily_limit_min} min / jour`}</dd>
                        <dt className="text-muted">Quota vidéos</dt>
                        <dd>{`${user.daily_video_quota} / jour (max. ${user.max_video_quota}) · ${user.videos_today} vue(s) aujourd’hui`}</dd>
                        <dt className="text-muted">Blocages</dt>
                        <dd>{`A bloqué ${user.blocks.blocking} compte(s) · bloqué par ${user.blocks.blocked_by}`}</dd>
                        <dt className="text-muted">Signalé</dt>
                        <dd>
                            {user.reports_received > 0 ? (
                                <Link href="/admin/signalements?type=user" className="text-link">{`${user.reports_received} signalement(s) du compte`}</Link>
                            ) : (
                                'Jamais'
                            )}
                        </dd>
                        <dt className="text-muted">Thèmes</dt>
                        <dd>{user.themes.map((t) => themes.find((x) => x.id === t)?.label ?? t).join(', ') || '—'}</dd>
                        <dt className="text-muted">Bio</dt>
                        <dd>{user.bio ?? '—'}</dd>
                        <dt className="text-muted">Appareils</dt>
                        <dd>{`${user.tokens} session(s) active(s)`}</dd>
                    </dl>
                </Panel>

                <Panel title="Activité">
                    <div className="grid grid-cols-3 gap-2 text-center">
                        {Object.entries({
                            Abonnés: user.counts.followers,
                            Abonnements: user.counts.following,
                            Vidéos: user.counts.contents,
                            Commentaires: user.counts.comments,
                            'J’aime': user.counts.likes,
                            Quiz: user.counts.quizzes,
                        }).map(([k, n]) => (
                            <div key={k} className="rounded-xl bg-surface-secondary p-2">
                                <p className="text-[18px] font-semibold text-foreground">{n}</p>
                                <p className="text-[11px] text-muted">{k}</p>
                            </div>
                        ))}
                    </div>
                </Panel>

                <Panel title="Sécurité">
                    <div className="flex flex-col gap-2">
                        <Button variant="secondary" onPress={() => router.post(`${base}/password-reset`, {}, { preserveScroll: true })}>
                            <KeyRound size={16} /> Envoyer un lien de réinitialisation
                        </Button>
                        <Button variant="secondary" isDisabled={user.tokens === 0} onPress={() => router.post(`${base}/revoke-tokens`, {}, { preserveScroll: true })}>
                            <LogOut size={16} /> Déconnecter tous les appareils
                        </Button>
                        <ConfirmButton
                            size="md"
                            variant="danger-soft"
                            label={
                                <>
                                    <Trash2 size={16} /> Supprimer le compte
                                </>
                            }
                            title={`Supprimer ${user.pseudo} ?`}
                            message="Le compte, ses profils enfants, ses vidéos et toutes ses données seront supprimés définitivement."
                            confirmLabel="Supprimer définitivement"
                            danger
                            onConfirm={() => router.delete(base)}
                        />
                    </div>
                </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                {user.role === 'adult' && (
                    <Panel title={`Profils enfants (${user.children_list.length})`}>
                        {user.children_list.map((c) => (
                            <div key={c.id} className="flex items-center justify-between border-t border-border pt-2 text-[14px] first:border-0 first:pt-0">
                                <span className="font-semibold">{`${c.name} · ${c.age} ans`}</span>
                                <span className="text-[12px] text-muted">{`${c.points} pts · ${c.limit} min/j · ${c.themes.join(', ')}`}</span>
                            </div>
                        ))}
                        {user.children_list.length === 0 && <p className="text-[13px] text-muted">Aucun profil enfant.</p>}
                        <Link href={`/admin/enfants?q=${encodeURIComponent(user.pseudo)}`} className="text-[13px] text-link">
                            Gérer les profils enfants →
                        </Link>
                    </Panel>
                )}
                <Panel title={`Créations (${user.counts.contents})`}>
                    {user.contents_list.map((c) => (
                        <Link key={c.id} href={`/admin/contenus?selected=${c.id}`} className="flex items-center justify-between gap-3 text-[14px] hover:underline">
                            <span className="truncate">{c.title}</span>
                            <span className="flex items-center gap-2 text-[12px] text-muted">
                                {c.created_at} <StatusBadge status={c.status} />
                            </span>
                        </Link>
                    ))}
                    {user.contents_list.length === 0 && <p className="text-[13px] text-muted">Aucune vidéo créée.</p>}
                </Panel>
                {user.consents.length > 0 && (
                    <Panel title="Accords parentaux">
                        {user.consents.map((c) => (
                            <p key={c.id} className="text-[13px]">{`${c.created_at} · ${c.parent_email} · ${c.status}`}</p>
                        ))}
                    </Panel>
                )}
            </div>

            {editing && (
                <UserFormDialog
                    userId={user.id}
                    themes={themes}
                    onClose={() => setEditing(false)}
                    initial={{
                        pseudo: user.pseudo,
                        name: user.name ?? '',
                        email: user.email,
                        birthdate: user.birthdate ?? '',
                        role: user.role,
                        status: user.status,
                        bio: user.bio ?? '',
                        points: user.points,
                        daily_limit_min: user.daily_limit_min,
                        daily_video_quota: user.daily_video_quota,
                        leaderboard_opt_in: user.leaderboard_opt_in,
                        allow_messages: user.allow_messages,
                        themes: user.themes,
                    }}
                />
            )}
        </>
    );
}

Compte.layout = adminLayout([{ label: 'Comptes', href: '/admin/comptes' }, { label: 'Fiche' }]);
