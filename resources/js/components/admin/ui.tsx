import { router, usePage } from '@inertiajs/react';
import { Button, Chip, Modal } from '@heroui/react';
import { ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Search, X } from 'lucide-react';
import { useEffect, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

import type { Option } from '@/types';

/* ---------------------------------------------------------------------------
 * Champs de formulaire (éléments natifs stylés avec les couleurs du thème Tik Tak)
 * ------------------------------------------------------------------------- */

const control =
    'w-full rounded-[10px] border border-border bg-field px-3 text-[14px] text-field-foreground placeholder:text-field-placeholder outline-none focus:border-focus focus:ring-2 focus:ring-focus/30 disabled:opacity-50';

type FieldShellProps = { label?: string; error?: string; hint?: string; children: ReactNode; className?: string };

export function FieldShell({ label, error, hint, children, className = '' }: FieldShellProps) {
    return (
        <label className={`flex flex-col gap-1.5 ${className}`}>
            {label && <span className="text-[12px] font-semibold text-muted">{label}</span>}
            {children}
            {error ? <span className="text-[12px] text-danger">{error}</span> : hint ? <span className="text-[12px] text-muted">{hint}</span> : null}
        </label>
    );
}

type TextInputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; hint?: string };

export function TextInput({ label, error, hint, className = '', ...props }: TextInputProps) {
    return (
        <FieldShell label={label} error={error} hint={hint} className={className}>
            <input {...props} className={`${control} h-11`} aria-invalid={!!error} />
        </FieldShell>
    );
}

type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string; hint?: string };

export function TextArea({ label, error, hint, className = '', rows = 3, ...props }: TextAreaProps) {
    return (
        <FieldShell label={label} error={error} hint={hint} className={className}>
            <textarea {...props} rows={rows} className={`${control} py-2.5`} aria-invalid={!!error} />
        </FieldShell>
    );
}

type SelectInputProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
    label?: string;
    error?: string;
    hint?: string;
    options: Option[];
    placeholder?: string;
    onChange: (value: string) => void;
};

export function SelectInput({ label, error, hint, options, placeholder, onChange, className = '', ...props }: SelectInputProps) {
    return (
        <FieldShell label={label} error={error} hint={hint} className={className}>
            <select {...props} onChange={(e) => onChange(e.target.value)} className={`${control} h-11`} aria-invalid={!!error}>
                {placeholder !== undefined && <option value="">{placeholder}</option>}
                {options.map((o) => (
                    <option key={o.id} value={o.id}>
                        {o.label}
                    </option>
                ))}
            </select>
        </FieldShell>
    );
}

export function Checkbox({ label, checked, onChange, description }: { label: string; checked: boolean; onChange: (v: boolean) => void; description?: string }) {
    return (
        <label className="flex cursor-pointer items-start gap-3 rounded-[10px] py-1">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-[18px] accent-[var(--accent)]" />
            <span className="flex flex-col">
                <span className="text-[14px] text-foreground">{label}</span>
                {description && <span className="text-[12px] text-muted">{description}</span>}
            </span>
        </label>
    );
}

/* ---------------------------------------------------------------------------
 * Fenêtres
 * ------------------------------------------------------------------------- */

type DialogProps = {
    open: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    size?: 'sm' | 'md' | 'lg';
};

export function Dialog({ open, onClose, title, children, footer, size = 'md' }: DialogProps) {
    return (
        <Modal.Backdrop isOpen={open} onOpenChange={(o) => !o && onClose()}>
            <Modal.Container size={size} scroll="inside">
                <Modal.Dialog className="bg-surface">
                    <Modal.CloseTrigger />
                    <Modal.Header>
                        <Modal.Heading className="text-[18px] font-bold text-foreground">{title}</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body className="flex flex-col gap-4">{children}</Modal.Body>
                    {footer && <Modal.Footer className="flex justify-end gap-2">{footer}</Modal.Footer>}
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

type ConfirmProps = {
    label: ReactNode;
    title: string;
    message: string;
    confirmLabel?: string;
    danger?: boolean;
    /** Champ texte (motif) transmis à `onConfirm` ; obligatoire sauf si `reasonOptional`. */
    reasonLabel?: string;
    reasonOptional?: boolean;
    /** Libellé lu par les lecteurs d'écran (boutons icône seule). */
    ariaLabel?: string;
    onConfirm: (reason: string) => void;
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-soft' | 'tertiary';
    size?: 'sm' | 'md';
    isDisabled?: boolean;
};

/** Bouton qui demande confirmation (et éventuellement un motif) avant une action sensible. */
export function ConfirmButton({
    label,
    title,
    message,
    confirmLabel = 'Confirmer',
    danger,
    reasonLabel,
    reasonOptional,
    ariaLabel,
    onConfirm,
    variant = 'secondary',
    size = 'sm',
    isDisabled,
}: ConfirmProps) {
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');

    return (
        <>
            <Button variant={variant} size={size} onPress={() => setOpen(true)} isDisabled={isDisabled} aria-label={ariaLabel}>
                {label}
            </Button>
            <Dialog
                open={open}
                onClose={() => setOpen(false)}
                title={title}
                size="sm"
                footer={
                    <>
                        <Button variant="secondary" onPress={() => setOpen(false)}>
                            Annuler
                        </Button>
                        <Button
                            variant={danger ? 'danger' : 'primary'}
                            isDisabled={!!reasonLabel && !reasonOptional && !reason.trim()}
                            onPress={() => {
                                onConfirm(reason.trim());
                                setOpen(false);
                                setReason('');
                            }}
                        >
                            {confirmLabel}
                        </Button>
                    </>
                }
            >
                <p className="text-[14px] text-muted">{message}</p>
                {reasonLabel && <TextArea label={reasonOptional ? `${reasonLabel} (facultatif)` : reasonLabel} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />}
            </Dialog>
        </>
    );
}

/* ---------------------------------------------------------------------------
 * Liste : filtres, pagination, statuts
 * ------------------------------------------------------------------------- */

type Params = Record<string, string | number | boolean | null | undefined>;

/** Recharge la page courante avec de nouveaux paramètres d'URL (filtres, page…). */
export function visit(params: Params, { replace = true } = {}) {
    const url = new URL(window.location.href);
    Object.entries(params).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '') url.searchParams.delete(k);
        else url.searchParams.set(k, String(v));
    });
    router.get(url.pathname + url.search, {}, { preserveState: true, preserveScroll: true, replace });
}

/** Barre de recherche (envoi après une courte pause) + filtres déroulants. */
export function FilterBar({
    query,
    placeholder,
    filters = [],
    children,
    search = true,
}: {
    search?: boolean;
    query?: string | null;
    placeholder: string;
    filters?: { key: string; label: string; value?: string | null; options: Option[] }[];
    children?: ReactNode;
}) {
    const [q, setQ] = useState(query ?? '');
    useEffect(() => {
        if ((query ?? '') === q) return;
        const t = setTimeout(() => visit({ q, page: null, selected: null }), 350);
        return () => clearTimeout(t);
    }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="flex flex-wrap items-center gap-3">
            <div className={`relative min-w-[240px] flex-1 ${search ? '' : 'hidden'}`}>
                <Search size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
                <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    className={`${control} h-12 pl-10`}
                />
                {q && (
                    <button type="button" aria-label="Effacer" onClick={() => setQ('')} className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-foreground">
                        <X size={16} />
                    </button>
                )}
            </div>
            {filters.map((f) => (
                <select
                    key={f.key}
                    aria-label={f.label}
                    value={f.value ?? ''}
                    onChange={(e) => visit({ [f.key]: e.target.value, page: null, selected: null })}
                    className={`${control.replace('w-full ', '')} h-12 w-auto min-w-[150px]`}
                >
                    <option value="">{f.label}</option>
                    {f.options.map((o) => (
                        <option key={o.id} value={o.id}>
                            {o.label}
                        </option>
                    ))}
                </select>
            ))}
            {children}
        </div>
    );
}

export function Pagination({ meta }: { meta: { page: number; last_page: number; total: number } }) {
    if (meta.last_page <= 1) return <p className="text-right text-[12px] text-muted">{`${meta.total} résultat${meta.total > 1 ? 's' : ''}`}</p>;
    return (
        <div className="flex items-center justify-end gap-2">
            <span className="mr-2 text-[12px] text-muted">{`${meta.total} résultats · page ${meta.page} sur ${meta.last_page}`}</span>
            <Button isIconOnly variant="secondary" aria-label="Page précédente" isDisabled={meta.page <= 1} onPress={() => visit({ page: meta.page - 1 }, { replace: false })}>
                <ChevronLeft size={20} />
            </Button>
            <Button isIconOnly variant="secondary" aria-label="Page suivante" isDisabled={meta.page >= meta.last_page} onPress={() => visit({ page: meta.page + 1 }, { replace: false })}>
                <ChevronRight size={20} />
            </Button>
        </div>
    );
}

const TONES = {
    accent: 'bg-accent-soft text-accent-soft-foreground',
    success: 'bg-[#123531] text-success',
    warning: 'bg-[#3a2f17] text-warning',
    danger: 'bg-danger-soft-flow text-danger-soft-flow-foreground',
    muted: 'bg-surface-secondary text-muted',
    info: 'bg-[#1d2a44] text-[#89bcff]',
} as const;

export type Tone = keyof typeof TONES;

/** Statuts de l'application → libellé + couleur. */
export const STATUS: Record<string, [string, Tone]> = {
    pending: ['À classer', 'accent'],
    published: ['Publié', 'success'],
    rejected: ['Rejeté', 'danger'],
    hidden: ['Masqué', 'muted'],
    new: ['Nouveau', 'accent'],
    in_progress: ['En cours', 'warning'],
    resolved: ['Traité', 'success'],
    dismissed: ['Sans suite', 'muted'],
    active: ['Actif', 'success'],
    pending_consent: ['Accord en attente', 'warning'],
    suspended: ['Suspendu', 'danger'],
    accepted: ['Accepté', 'success'],
    refused: ['Refusé', 'danger'],
    expired: ['Expiré', 'muted'],
    visible: ['Visible', 'success'],
};

export function Badge({ tone = 'muted', children }: { tone?: Tone; children: ReactNode }) {
    return (
        <Chip size="sm" className={`rounded-md px-2 font-semibold whitespace-nowrap ${TONES[tone]}`}>
            {children}
        </Chip>
    );
}

export function StatusBadge({ status }: { status: string }) {
    const [label, tone] = STATUS[status] ?? [status, 'muted'];
    return <Badge tone={tone}>{label}</Badge>;
}

export const AUDIENCES: Option[] = [
    { id: 'all', label: 'Tous publics' },
    { id: '13', label: '13+' },
    { id: '18', label: '18+' },
];

export const audienceLabel = (a: string) => AUDIENCES.find((x) => x.id === a)?.label ?? a;

/** Pastille de thème (couleur de la catégorie). */
export function ThemeDot({ theme }: { theme: { label: string; color?: string } | null | undefined }) {
    if (!theme) return <span className="text-muted">—</span>;
    return (
        <span className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 text-[12px] font-semibold" style={{ color: theme.color }}>
            <span className="size-2 rounded-full" style={{ backgroundColor: theme.color }} />
            {theme.label}
        </span>
    );
}

/** Messages de retour des actions (flash de session). */
export function FlashMessages() {
    const { flash } = usePage().props;
    const [hidden, setHidden] = useState<string | null>(null);
    const message = flash?.error ?? flash?.success;
    useEffect(() => setHidden(null), [message]);
    if (!message || hidden === message) return null;
    const isError = !!flash?.error;

    return (
        <div
            role="status"
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[14px] font-medium ${isError ? 'bg-danger-soft-flow text-danger-soft-flow-foreground' : 'bg-[#123531] text-success'}`}
        >
            {isError ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
            <span className="flex-1">{message}</span>
            <button type="button" aria-label="Fermer" onClick={() => setHidden(message)}>
                <X size={16} />
            </button>
        </div>
    );
}

/** Carte blanche de section. */
export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section className={`flex flex-col gap-4 rounded-2xl bg-surface p-5 ${className}`}>
            {(title || action) && (
                <div className="flex items-center justify-between gap-3">
                    {title && <h2 className="text-[17px] font-bold text-foreground">{title}</h2>}
                    {action}
                </div>
            )}
            {children}
        </section>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return <p className="py-10 text-center text-[14px] text-muted">{children}</p>;
}
