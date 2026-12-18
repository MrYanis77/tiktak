import { router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { useState } from 'react';

import type { Option } from '@/types';

import { Checkbox, Dialog, SelectInput, TextArea, TextInput } from './ui';

export type UserFormValues = {
    pseudo: string;
    name: string;
    email: string;
    password: string;
    birthdate: string;
    role: 'adult' | 'teen';
    status: string;
    bio: string;
    points: number;
    daily_limit_min: number;
    daily_video_quota: number;
    leaderboard_opt_in: boolean;
    allow_messages: boolean;
    themes: string[];
};

const ROLES: Option[] = [
    { id: 'adult', label: 'Majeur (18+)' },
    { id: 'teen', label: 'Mineur (13–17)' },
];
const STATUSES: Option[] = [
    { id: 'active', label: 'Actif' },
    { id: 'pending_consent', label: 'Accord parental en attente' },
    { id: 'suspended', label: 'Suspendu' },
];

/** Création / modification d'un compte majeur ou mineur. */
export function UserFormDialog({ userId, initial, themes, onClose }: { userId?: number; initial?: Partial<UserFormValues>; themes: Option[]; onClose: () => void }) {
    const [v, setV] = useState<UserFormValues>({
        pseudo: '',
        name: '',
        email: '',
        password: '',
        birthdate: '',
        role: 'adult',
        status: 'active',
        bio: '',
        points: 0,
        daily_limit_min: 45,
        daily_video_quota: 10,
        leaderboard_opt_in: true,
        allow_messages: true,
        themes: [],
        ...initial,
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const set = <K extends keyof UserFormValues>(k: K, value: UserFormValues[K]) => setV((x) => ({ ...x, [k]: value }));
    const maxQuota = v.role === 'teen' ? 30 : 60;

    const submit = () => {
        // Champs numériques vidés : null (le serveur garde alors la valeur actuelle).
        const num = (n: number | '') => (n === '' || Number.isNaN(n) ? null : n);
        const data = {
            ...v,
            password: v.password || null,
            birthdate: v.birthdate || null,
            daily_limit_min: num(v.daily_limit_min),
            daily_video_quota: num(v.daily_video_quota),
        };
        const opts = { preserveScroll: true, onError: setErrors, onSuccess: onClose };
        if (userId) router.put(`/admin/comptes/${userId}`, data as never, opts);
        else router.post('/admin/comptes', data as never, opts);
    };

    return (
        <Dialog
            open
            onClose={onClose}
            title={userId ? `Modifier ${initial?.pseudo}` : 'Nouveau compte'}
            size="lg"
            footer={
                <>
                    <Button variant="secondary" onPress={onClose}>
                        Annuler
                    </Button>
                    <Button onPress={submit}>Enregistrer</Button>
                </>
            }
        >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextInput label="Pseudonyme" value={v.pseudo} onChange={(e) => set('pseudo', e.target.value)} error={errors.pseudo} />
                <TextInput label="Nom (privé)" value={v.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
                <TextInput label="E-mail" type="email" value={v.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
                <TextInput
                    label={userId ? 'Nouveau mot de passe' : 'Mot de passe'}
                    type="password"
                    autoComplete="new-password"
                    value={v.password}
                    onChange={(e) => set('password', e.target.value)}
                    error={errors.password}
                    hint={userId ? 'Laisser vide pour ne pas changer (déconnecte ses appareils).' : undefined}
                />
                <TextInput label="Date de naissance" type="date" value={v.birthdate} onChange={(e) => set('birthdate', e.target.value)} error={errors.birthdate} />
                <SelectInput label="Profil" options={ROLES} value={v.role} onChange={(r) => set('role', r as UserFormValues['role'])} error={errors.role} />
                <SelectInput label="Statut" options={STATUSES} value={v.status} onChange={(s) => set('status', s)} error={errors.status} />
                <TextInput label="Points" type="number" min={0} value={v.points} onChange={(e) => set('points', Number(e.target.value))} error={errors.points} />
                <TextInput
                    label="Limite quotidienne (min)"
                    type="number"
                    min={5}
                    max={600}
                    value={v.daily_limit_min}
                    onChange={(e) => set('daily_limit_min', e.target.value === '' ? ('' as never) : Number(e.target.value))}
                    error={errors.daily_limit_min}
                />
                <TextInput
                    label="Quota de vidéos par jour"
                    type="number"
                    min={1}
                    max={maxQuota}
                    value={v.daily_video_quota}
                    onChange={(e) => set('daily_video_quota', e.target.value === '' ? ('' as never) : Number(e.target.value))}
                    error={errors.daily_video_quota}
                    hint={`1 à ${maxQuota} vidéos (${v.role === 'teen' ? 'mineur' : 'majeur'}). L’utilisateur est prévenu de tout changement.`}
                />
            </div>
            <TextArea label="Bio" value={v.bio} onChange={(e) => set('bio', e.target.value)} error={errors.bio} />
            <div className="flex flex-col gap-1.5">
                <p className="text-[12px] font-semibold text-muted">Thèmes</p>
                <div className="flex flex-wrap gap-2">
                    {themes.map((t) => {
                        const on = v.themes.includes(t.id);
                        return (
                            <button
                                key={t.id}
                                type="button"
                                aria-pressed={on}
                                onClick={() => set('themes', on ? v.themes.filter((x) => x !== t.id) : [...v.themes, t.id])}
                                className={`h-8 rounded-full border px-3 text-[13px] ${on ? 'border-accent bg-accent-soft text-accent-soft-foreground' : 'border-border text-muted'}`}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </div>
            <Checkbox label="Apparaît dans le classement" checked={v.leaderboard_opt_in} onChange={(x) => set('leaderboard_opt_in', x)} />
            <Checkbox label="Accepte les messages privés" checked={v.allow_messages} onChange={(x) => set('allow_messages', x)} />
        </Dialog>
    );
}
