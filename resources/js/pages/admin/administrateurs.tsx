/**
 * @page Back-office · Écran 42 · Administrateurs (super-administrateurs uniquement) : ajout, droits, suppression.
 */
import { Head, router, usePage } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { PageHeader } from '@/components/admin/parts';
import { Badge, Checkbox, ConfirmButton, Dialog, Panel, StatusBadge, TextInput } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';

type Admin = { id: number; pseudo: string; name: string | null; email: string; is_super_admin: boolean; status: string; last_login_at: string | null };

/** 42 · Gestion des administrateurs (super-administrateurs uniquement) */
export default function Administrateurs({ admins }: { admins: Admin[] }) {
    const me = usePage().props.auth.user;
    const [editing, setEditing] = useState<Admin | 'new' | null>(null);

    return (
        <>
            <Head title="Administrateurs" />
            <PageHeader
                title="Administrateurs"
                description="Comptes ayant accès au back-office. Les super-administrateurs gèrent aussi les autres administrateurs."
                actions={
                    <Button onPress={() => setEditing('new')}>
                        <Plus size={18} /> Ajouter un administrateur
                    </Button>
                }
            />
            <Panel>
                <DataTable
                    label="Administrateurs"
                    rows={admins}
                    columns={[
                        { id: 'pseudo', label: 'Administrateur', isRowHeader: true },
                        { id: 'role', label: 'Rôle' },
                        { id: 'login', label: 'Dernière connexion' },
                        { id: 'status', label: 'Statut' },
                        { id: 'actions', label: '' },
                    ]}
                    renderCell={(a, col) =>
                        col === 'pseudo' ? (
                            <div className="flex flex-col">
                                <span className="font-semibold text-foreground">{`${a.name ?? a.pseudo}${a.id === me?.id ? ' (toi)' : ''}`}</span>
                                <span className="text-[12px] text-muted">{a.email}</span>
                            </div>
                        ) : col === 'role' ? (
                            <Badge tone={a.is_super_admin ? 'accent' : 'muted'}>{a.is_super_admin ? 'Super-admin' : 'Admin'}</Badge>
                        ) : col === 'login' ? (
                            <span className="text-muted">{a.last_login_at ?? 'Jamais'}</span>
                        ) : col === 'status' ? (
                            <StatusBadge status={a.status} />
                        ) : (
                            <div className="flex justify-end gap-1">
                                <Button isIconOnly size="sm" variant="ghost" aria-label={`Modifier ${a.pseudo}`} onPress={() => setEditing(a)}>
                                    <Pencil size={15} />
                                </Button>
                                <ConfirmButton
                                    variant="ghost"
                                    isDisabled={a.id === me?.id}
                                    label={<Trash2 size={15} />}
                                    title={`Retirer l’accès de ${a.pseudo} ?`}
                                    message="Le compte administrateur sera supprimé."
                                    danger
                                    confirmLabel="Supprimer"
                                    onConfirm={() => router.delete(`/admin/administrateurs/${a.id}`, { preserveScroll: true })}
                                />
                            </div>
                        )
                    }
                />
            </Panel>
            {editing && <AdminDialog admin={editing === 'new' ? null : editing} isSelf={editing !== 'new' && editing.id === me?.id} onClose={() => setEditing(null)} />}
        </>
    );
}

function AdminDialog({ admin, isSelf, onClose }: { admin: Admin | null; isSelf: boolean; onClose: () => void }) {
    const [v, setV] = useState({
        pseudo: admin?.pseudo ?? '',
        name: admin?.name ?? '',
        email: admin?.email ?? '',
        password: '',
        is_super_admin: admin?.is_super_admin ?? false,
        status: admin?.status ?? 'active',
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const submit = () => {
        const data = { ...v, password: v.password || null };
        const opts = { preserveScroll: true, onError: setErrors, onSuccess: onClose };
        if (admin) router.put(`/admin/administrateurs/${admin.id}`, data, opts);
        else router.post('/admin/administrateurs', data, opts);
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={admin ? `Modifier ${admin.pseudo}` : 'Nouvel administrateur'}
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
                <TextInput label="Pseudonyme" value={v.pseudo} onChange={(e) => setV({ ...v, pseudo: e.target.value })} error={errors.pseudo} />
                <TextInput label="Nom" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors.name} />
            </div>
            <TextInput label="E-mail" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} error={errors.email} />
            <TextInput
                label={admin ? 'Nouveau mot de passe' : 'Mot de passe'}
                type="password"
                autoComplete="new-password"
                value={v.password}
                onChange={(e) => setV({ ...v, password: e.target.value })}
                error={errors.password}
                hint="10 caractères minimum, lettres et chiffres."
            />
            {!isSelf && (
                <>
                    <Checkbox label="Super-administrateur" description="Peut gérer les autres administrateurs." checked={v.is_super_admin} onChange={(is_super_admin) => setV({ ...v, is_super_admin })} />
                    {admin && <Checkbox label="Accès suspendu" checked={v.status === 'suspended'} onChange={(s) => setV({ ...v, status: s ? 'suspended' : 'active' })} />}
                </>
            )}
        </Dialog>
    );
}

Administrateurs.layout = adminLayout([{ label: 'Administrateurs' }]);
