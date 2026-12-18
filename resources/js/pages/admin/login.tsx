/**
 * @page Back-office · Connexion des administrateurs (session web, protection CSRF, limitation des tentatives).
 * Données : POST /admin/login (Admin\AuthController). Premier accès / oubli : « php artisan tiktak:admin ».
 */
import { Head, useForm } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { ShieldCheck } from 'lucide-react';
import type { FormEvent } from 'react';

import { Checkbox, TextInput } from '@/components/admin/ui';

/** Connexion au back-office (comptes administrateurs uniquement). */
export default function Login() {
    const form = useForm({ email: '', password: '', remember: false });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/admin/login', { onFinish: () => form.reset('password') });
    };

    return (
        <>
            <Head title="Connexion" />
            <div className="flex min-h-screen items-center justify-center bg-background px-4">
                <form onSubmit={submit} className="flex w-full max-w-[400px] flex-col gap-5 rounded-2xl bg-surface p-8">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[26px] leading-none font-bold text-foreground">Tik Tak</p>
                            <p className="mt-1 text-[11px] font-semibold tracking-wide text-accent-soft-foreground uppercase">Back-office</p>
                        </div>
                        <ShieldCheck size={28} className="text-success" aria-hidden />
                    </div>
                    <p className="text-[14px] text-muted">Accès réservé aux administrateurs.</p>

                    <TextInput
                        label="E-mail"
                        type="email"
                        autoComplete="username"
                        required
                        autoFocus
                        value={form.data.email}
                        onChange={(e) => form.setData('email', e.target.value)}
                        error={form.errors.email}
                    />
                    <TextInput
                        label="Mot de passe"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={form.data.password}
                        onChange={(e) => form.setData('password', e.target.value)}
                        error={form.errors.password}
                    />
                    <Checkbox label="Rester connecté" checked={form.data.remember} onChange={(v) => form.setData('remember', v)} />

                    <Button type="submit" className="h-12" isDisabled={form.processing}>
                        Se connecter
                    </Button>
                    {/* Premier accès ou mot de passe oublié : la commande définit le mot de passe sans l'afficher. */}
                    <p className="text-center text-[12px] text-muted">
                        Premier accès ou mot de passe oublié ? Sur le serveur : <code className="text-foreground">php artisan tiktak:admin</code>
                    </p>
                </form>
            </div>
        </>
    );
}
