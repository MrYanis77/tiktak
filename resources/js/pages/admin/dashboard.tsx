/**
 * @page Back-office · Tableau de bord : chiffres clés, contenus à relire, signalements, activité récente (Admin\DashboardController).
 */
import { Head, Link } from '@inertiajs/react';
import { CircleAlert } from 'lucide-react';

import { Indicators, PageHeader } from '@/components/admin/parts';
import { Panel } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';

type Props = {
    stats: Record<string, number>;
    series: { date: string; signups: number; views: number }[];
    top_contents: { slug: string; title: string; views_count: number; likes_count: number }[];
    by_theme: { label: string; color: string; total: number }[];
    recent_activity: { action: string; user: string | null; at: string }[];
    youtube_configured: boolean;
};

/** Mini histogramme en barres (pas de dépendance graphique). */
function Bars({ data, field, color, label }: { data: Props['series']; field: 'signups' | 'views'; color: string; label: string }) {
    const max = Math.max(1, ...data.map((d) => d[field]));
    return (
        <div className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-muted">{label}</p>
            <div className="flex h-32 items-end gap-1.5" role="img" aria-label={`${label} sur 14 jours`}>
                {data.map((d) => (
                    <div key={d.date} className="flex h-full flex-1 flex-col justify-end" title={`${d.date} : ${d[field]}`}>
                        <div className="w-full rounded-t-[4px]" style={{ height: `${Math.max(3, (d[field] / max) * 100)}%`, backgroundColor: color, opacity: d[field] ? 1 : 0.25 }} />
                    </div>
                ))}
            </div>
            <div className="flex justify-between text-[11px] text-muted">
                <span>{data[0]?.date}</span>
                <span>{data[data.length - 1]?.date}</span>
            </div>
        </div>
    );
}

export default function Dashboard({ stats, series, top_contents, by_theme, recent_activity, youtube_configured }: Props) {
    const themeMax = Math.max(1, ...by_theme.map((t) => t.total));

    return (
        <>
            <Head title="Tableau de bord" />
            <PageHeader title="Tableau de bord" description="Vue d’ensemble de l’activité de Tik Tak et des éléments à traiter." />

            {!youtube_configured && (
                <div className="flex items-center gap-3 rounded-xl bg-[#3a2f17] px-4 py-3 text-[14px] text-warning">
                    <CircleAlert size={18} /> YOUTUBE_API_KEY n’est pas configurée : l’import et la vérification des vidéos YouTube sont désactivés.
                </div>
            )}

            <Indicators
                items={[
                    { value: stats.users, label: `comptes (${stats.adults} majeurs, ${stats.teens} mineurs)` },
                    { value: stats.children, label: 'profils enfants', tone: 'teal' },
                    { value: stats.published, label: `contenus publiés sur ${stats.contents}`, tone: 'teal' },
                    { value: stats.views_today, label: 'vues aujourd’hui' },
                ]}
            />

            <div className="grid gap-4 lg:grid-cols-4">
                {[
                    { href: '/admin/contenus?status=pending', value: stats.pending, label: 'contenus à classer' },
                    { href: '/admin/signalements', value: stats.reports_open, label: 'signalements ouverts' },
                    { href: '/admin/accords?status=pending', value: stats.consents_pending, label: 'accords parentaux en attente' },
                    { href: '/admin/comptes?status=suspended', value: stats.suspended, label: 'comptes suspendus' },
                ].map((t) => (
                    <Link key={t.href} href={t.href} className="flex flex-col gap-1 rounded-xl border border-border p-4 hover:bg-surface">
                        <span className={`text-[26px] font-semibold ${t.value ? 'text-warning' : 'text-muted'}`}>{t.value}</span>
                        <span className="text-[13px] text-muted">{t.label} →</span>
                    </Link>
                ))}
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
                <Panel title="14 derniers jours">
                    <div className="grid gap-6 md:grid-cols-2">
                        <Bars data={series} field="signups" color="var(--accent)" label="Inscriptions" />
                        <Bars data={series} field="views" color="var(--success)" label="Vues de contenus" />
                    </div>
                </Panel>

                <Panel title="Contenus par catégorie">
                    <div className="flex flex-col gap-2.5">
                        {by_theme.map((t) => (
                            <div key={t.label} className="flex items-center gap-3">
                                <span className="w-32 truncate text-[13px] text-foreground">{t.label}</span>
                                <div className="h-2 flex-1 rounded-full bg-surface-secondary">
                                    <div className="h-2 rounded-full" style={{ width: `${(t.total / themeMax) * 100}%`, backgroundColor: t.color }} />
                                </div>
                                <span className="w-8 text-right text-[13px] text-muted">{t.total}</span>
                            </div>
                        ))}
                        {by_theme.length === 0 && <p className="text-[13px] text-muted">Aucun contenu.</p>}
                    </div>
                </Panel>

                <Panel title="Contenus les plus vus">
                    <ol className="flex flex-col gap-2">
                        {top_contents.map((c, i) => (
                            <li key={c.slug} className="flex items-center gap-3 text-[14px]">
                                <span className="w-5 text-muted">{i + 1}.</span>
                                <Link href={`/admin/contenus?selected=${c.slug}`} className="flex-1 truncate text-foreground hover:underline">
                                    {c.title}
                                </Link>
                                <span className="text-[12px] text-muted">{`${c.views_count} vues · ${c.likes_count} j’aime`}</span>
                            </li>
                        ))}
                        {top_contents.length === 0 && <p className="text-[13px] text-muted">Pas encore de vues.</p>}
                    </ol>
                </Panel>

                <Panel title="Activité récente du back-office" action={<Link href="/admin/journal" className="text-[13px] text-link">Tout voir</Link>}>
                    <ul className="flex flex-col gap-2">
                        {recent_activity.map((a, i) => (
                            <li key={i} className="flex justify-between gap-3 text-[13px]">
                                <span className="text-foreground">
                                    <code className="text-accent-soft-foreground">{a.action}</code> {a.user && `· ${a.user}`}
                                </span>
                                <span className="text-muted">{a.at}</span>
                            </li>
                        ))}
                        {recent_activity.length === 0 && <p className="text-[13px] text-muted">Aucune action enregistrée.</p>}
                    </ul>
                </Panel>
            </div>

            <div className="grid grid-cols-3 gap-4 text-[13px] text-muted">
                <span>{`${stats.quiz_attempts} réponses aux quiz`}</span>
                <span>{`${stats.comments} commentaires`}</span>
                <span>{`${stats.messages} messages privés`}</span>
            </div>
        </>
    );
}

Dashboard.layout = adminLayout([{ label: 'Tableau de bord' }]);
