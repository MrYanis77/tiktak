import { Link, router, usePage } from '@inertiajs/react';
import { Button, Chip } from '@heroui/react';
import {
    CloudDownload,
    Flag,
    Gauge,
    History,
    LayoutGrid,
    LogOut,
    MailCheck,
    Menu,
    MessageSquare,
    MessagesSquare,
    Newspaper,
    Settings,
    ShieldCheck,
    Smile,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';

import { FlashMessages } from '@/components/admin/ui';

type NavItem = { href: string; label: string; icon: LucideIcon; badge?: 'contents' | 'reports' | 'consents'; superAdmin?: boolean };
type NavGroup = { title: string; items: NavItem[] };

const NAV: NavGroup[] = [
    { title: 'Pilotage', items: [{ href: '/admin', label: 'Tableau de bord', icon: Gauge }] },
    {
        title: 'Catalogue',
        items: [
            { href: '/admin/contenus', label: 'Contenus & quiz', icon: CloudDownload, badge: 'contents' },
            { href: '/admin/categories', label: 'Catégories', icon: LayoutGrid },
            { href: '/admin/sources', label: 'Sources', icon: Newspaper },
        ],
    },
    {
        title: 'Modération',
        items: [
            { href: '/admin/signalements', label: 'Signalements', icon: Flag, badge: 'reports' },
            { href: '/admin/commentaires', label: 'Commentaires', icon: MessageSquare },
            { href: '/admin/messages', label: 'Messages privés', icon: MessagesSquare },
        ],
    },
    {
        title: 'Comptes',
        items: [
            { href: '/admin/comptes', label: 'Majeurs & mineurs', icon: Users },
            { href: '/admin/enfants', label: 'Profils enfants', icon: Smile },
            { href: '/admin/accords', label: 'Accords parentaux', icon: MailCheck, badge: 'consents' },
        ],
    },
    {
        title: 'Système',
        items: [
            { href: '/admin/administrateurs', label: 'Administrateurs', icon: ShieldCheck, superAdmin: true },
            { href: '/admin/parametres', label: 'Paramètres', icon: Settings },
            { href: '/admin/journal', label: 'Journal d’activité', icon: History },
        ],
    },
];

export type Crumb = { label: string; href?: string };

/** Layout persistant Inertia : `Page.layout = adminLayout([{ label: 'Comptes' }])`. */
export const adminLayout = (breadcrumb: Crumb[]) => (page: ReactNode) => <AdminLayout breadcrumb={breadcrumb}>{page}</AdminLayout>;

export default function AdminLayout({ breadcrumb, children }: { breadcrumb: Crumb[]; children: ReactNode }) {
    const { url, props } = usePage();
    const user = props.auth.user;
    const badges = props.badges;
    const path = url.split('?')[0];
    const crumbs: Crumb[] = [{ label: 'Back-office', href: '/admin' }, ...breadcrumb];

    const isActive = (href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`));
    // Smartphone et tablette : le menu latéral s'ouvre par-dessus la page (fermé à chaque navigation).
    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPath, setMenuPath] = useState(path);
    if (menuPath !== path) {
        setMenuPath(path);
        setMenuOpen(false);
    }

    return (
        <div className="flex min-h-screen bg-background text-foreground">
            {menuOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" aria-hidden onClick={() => setMenuOpen(false)} />}
            <aside
                id="admin-menu"
                className={`${menuOpen ? 'fixed inset-y-0 left-0 z-50 flex shadow-xl' : 'hidden'} h-screen w-[260px] shrink-0 flex-col overflow-y-auto border-r border-border bg-background px-4 py-6 lg:sticky lg:top-0 lg:flex lg:w-[236px] lg:shadow-none`}
            >
                <Link href="/admin" className="mb-6 block px-2" prefetch>
                    <p className="text-[22px] leading-none font-bold text-foreground">Tik Tak</p>
                    <p className="mt-1 text-[11px] font-semibold tracking-wide text-accent-soft-foreground uppercase">Back-office</p>
                </Link>

                <nav className="flex flex-col gap-4" aria-label="Navigation du back-office">
                    {NAV.map((group) => (
                        <div key={group.title} className="flex flex-col gap-0.5">
                            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">{group.title}</p>
                            {group.items
                                .filter((item) => !item.superAdmin || user?.is_super_admin)
                                .map(({ href, label, icon: Icon, badge }) => {
                                    const active = isActive(href);
                                    const count = badge && badges ? badges[badge] : 0;
                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            prefetch
                                            aria-current={active ? 'page' : undefined}
                                            className={`flex h-10 items-center gap-3 rounded-[10px] px-3 text-[14px] font-semibold transition-colors ${
                                                active ? 'bg-accent-soft text-accent-soft-foreground' : 'text-muted hover:bg-surface hover:text-foreground'
                                            }`}
                                        >
                                            <Icon size={17} />
                                            <span className="flex-1">{label}</span>
                                            {count > 0 && (
                                                <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] leading-5 font-bold text-accent-foreground">{count > 99 ? '99+' : count}</span>
                                            )}
                                        </Link>
                                    );
                                })}
                        </div>
                    ))}
                </nav>

                <div className="mt-auto flex flex-col gap-3 border-t border-border px-2 pt-4">
                    <div>
                        <p className="text-[13px] font-semibold text-foreground">{user?.name ?? user?.pseudo}</p>
                        <p className="truncate text-[12px] text-muted">{user?.email}</p>
                    </div>
                    <Button variant="secondary" size="sm" fullWidth onPress={() => router.post('/admin/logout')}>
                        <LogOut size={16} />
                        Se déconnecter
                    </Button>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-[64px] items-center justify-between gap-3 border-b border-border px-4 lg:px-8">
                    <Button
                        isIconOnly
                        variant="ghost"
                        className="shrink-0 lg:hidden"
                        aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                        aria-expanded={menuOpen}
                        aria-controls="admin-menu"
                        onPress={() => setMenuOpen(!menuOpen)}
                    >
                        <Menu size={20} />
                    </Button>
                    <nav aria-label="Fil d’Ariane" className="flex min-w-0 flex-1 items-center gap-2 truncate text-[14px] text-muted">
                        {crumbs.map((crumb, i) => {
                            const last = i === crumbs.length - 1;
                            return (
                                <Fragment key={`${crumb.label}-${i}`}>
                                    {i > 0 && <span aria-hidden>·</span>}
                                    {crumb.href && !last ? (
                                        <Link href={crumb.href} className="hover:text-foreground">
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span className={last ? 'text-foreground' : undefined} aria-current={last ? 'page' : undefined}>
                                            {crumb.label}
                                        </span>
                                    )}
                                </Fragment>
                            );
                        })}
                    </nav>
                    <div className="hidden items-center gap-3 sm:flex">
                        <Chip size="sm" className="bg-surface-secondary text-accent-soft-foreground">
                            {user?.is_super_admin ? 'Super-admin' : 'Administrateur'}
                        </Chip>
                        <ShieldCheck size={22} className="text-success" aria-hidden />
                    </div>
                </header>

                <main className="flex min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
                    <FlashMessages />
                    {children}
                </main>
            </div>
        </div>
    );
}
