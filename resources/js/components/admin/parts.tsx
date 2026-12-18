import { Button, Card } from '@heroui/react';
import { PanelRightClose } from 'lucide-react';
import type { ReactNode } from 'react';

/** « En-tête de page » : titre + description + actions. */
export function PageHeader({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
                <h1 className="text-[26px] leading-[32px] font-bold break-words text-foreground sm:text-[32px] sm:leading-[40px]">{title}</h1>
                <p className="text-[14px] text-muted">{description}</p>
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
    );
}

/** « Indicateurs » : cartes de chiffres clés. */
export function Indicators({ items }: { items: { value: string | number; label: string; tone?: 'teal' | 'accent' | 'danger' | 'warning' }[] }) {
    const tones = { teal: 'text-success', accent: 'text-accent-soft-foreground', danger: 'text-danger-soft-flow-foreground', warning: 'text-warning' };
    return (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {items.map((item) => (
                <Card key={item.label} className="gap-1 rounded-xl bg-surface p-4">
                    <p className={`text-[26px] leading-[34px] font-semibold ${tones[item.tone ?? 'accent']}`}>{item.value}</p>
                    <p className="text-[13px] text-muted">{item.label}</p>
                </Card>
            ))}
        </div>
    );
}

/** « Panneau de détail » (380 px) avec bouton de fermeture. */
export function DetailPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    return (
        <Card className="w-full shrink-0 gap-4 self-start rounded-2xl bg-surface p-5 xl:sticky xl:top-6 xl:w-[400px]">
            <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-foreground">{title}</h2>
                <Button isIconOnly variant="ghost" size="sm" aria-label="Fermer le panneau" onPress={onClose}>
                    <PanelRightClose size={20} />
                </Button>
            </div>
            {children}
        </Card>
    );
}
