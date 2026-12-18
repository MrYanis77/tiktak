/**
 * @page Back-office · Paramètres globaux (quota de vidéos par défaut, inscriptions, messagerie…) et état du serveur.
 * Données : /admin/parametres (Admin\SystemController).
 */
import { Head, useForm } from '@inertiajs/react';
import { Button } from '@heroui/react';

import { PageHeader } from '@/components/admin/parts';
import { Badge, Checkbox, Panel, TextInput } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';

type Setting = { key: string; label: string; type: 'int' | 'bool' | 'string'; value: number | boolean | string | null };
type Props = { settings: Setting[]; environment: { youtube_configured: boolean; mail_mailer: string; app_env: string; debug: boolean; database: string } };

/** Paramètres globaux de l'application */
export default function Parametres({ settings, environment }: Props) {
    const form = useForm<Record<string, number | boolean | string | null>>(Object.fromEntries(settings.map((s) => [s.key, s.value])));

    return (
        <>
            <Head title="Paramètres" />
            <PageHeader title="Paramètres" description="Réglages globaux appliqués immédiatement à l’application mobile et à l’API." />

            <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
                <Panel title="Application">
                    <form
                        className="flex flex-col gap-4"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.put('/admin/parametres', { preserveScroll: true });
                        }}
                    >
                        {settings
                            .filter((s) => s.type === 'bool')
                            .map((s) => (
                                <Checkbox key={s.key} label={s.label} checked={!!form.data[s.key]} onChange={(v) => form.setData(s.key, v)} />
                            ))}
                        <div className="grid gap-3 md:grid-cols-2">
                            {settings
                                .filter((s) => s.type !== 'bool')
                                .map((s) => (
                                    <TextInput
                                        key={s.key}
                                        label={s.label}
                                        type={s.type === 'int' ? 'number' : 'text'}
                                        min={0}
                                        value={String(form.data[s.key] ?? '')}
                                        // Champ vidé : null, pour que le serveur affiche un message clair (au lieu d'envoyer 0).
                                        onChange={(e) => form.setData(s.key, s.type === 'int' ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value)}
                                        error={form.errors[s.key]}
                                    />
                                ))}
                        </div>
                        <Button type="submit" className="self-start" isDisabled={form.processing}>
                            Enregistrer
                        </Button>
                    </form>
                </Panel>

                <Panel title="Environnement serveur">
                    <dl className="grid grid-cols-[140px_1fr] gap-y-3 text-[13px]">
                        <dt className="text-muted">API YouTube</dt>
                        <dd>{environment.youtube_configured ? <Badge tone="success">Configurée</Badge> : <Badge tone="danger">Clé absente</Badge>}</dd>
                        <dt className="text-muted">Environnement</dt>
                        <dd>{environment.app_env}</dd>
                        <dt className="text-muted">Mode debug</dt>
                        <dd>{environment.debug ? <Badge tone="warning">Activé</Badge> : <Badge tone="success">Désactivé</Badge>}</dd>
                        <dt className="text-muted">Base de données</dt>
                        <dd>{environment.database}</dd>
                        <dt className="text-muted">Envoi d’e-mails</dt>
                        <dd>{environment.mail_mailer === 'log' ? <Badge tone="warning">log (non envoyés)</Badge> : environment.mail_mailer}</dd>
                    </dl>
                    <p className="text-[12px] text-muted">Ces valeurs se règlent dans le fichier .env du serveur.</p>
                </Panel>
            </div>
        </>
    );
}

Parametres.layout = adminLayout([{ label: 'Paramètres' }]);
