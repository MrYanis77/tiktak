/**
 * @page Back-office · Écran 20 · Signalements (contenus, commentaires, messages, comptes) : traitement, action sur
 * l’élément (masquer, supprimer, suspendre). Le signaleur et l’auteur sont notifiés. Données : /admin/signalements.
 */
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@heroui/react';
import { useState } from 'react';

import { DataTable } from '@/components/admin/data-table';
import { DetailPanel, Indicators, PageHeader } from '@/components/admin/parts';
import { Badge, FilterBar, Pagination, Panel, SelectInput, StatusBadge, TextArea } from '@/components/admin/ui';
import { adminLayout } from '@/layouts/admin-layout';
import type { Option, Paginated } from '@/types';

type Report = {
    id: number;
    type: 'content' | 'comment' | 'message' | 'user';
    kind: 'report' | 'playback';
    target: { label: string; link: string; status: string } | null;
    reason: string;
    details: string | null;
    reporter: string;
    reporter_id: number | null;
    status: string;
    status_label: string;
    resolution_note: string | null;
    handler: string | null;
    created_at: string;
};

const STATUSES: Option[] = [
    { id: 'new', label: 'Nouveau' },
    { id: 'in_progress', label: 'En cours' },
    { id: 'resolved', label: 'Traité' },
    { id: 'dismissed', label: 'Classé sans suite' },
];
const TYPES: Option[] = [
    { id: 'content', label: 'Contenu' },
    { id: 'comment', label: 'Commentaire' },
    { id: 'message', label: 'Message privé' },
    { id: 'user', label: 'Compte' },
];
const TYPE_LABEL: Record<string, string> = { content: 'Contenu', comment: 'Commentaire', message: 'Message', user: 'Compte' };

/** 20 · Signalements envoyés depuis l'app (écrans 36, 39) */
export default function Signalements({ reports, filters, counts }: { reports: Paginated<Report>; filters: Record<string, string | undefined>; counts: Record<string, number> }) {
    const [selectedId, setSelectedId] = useState<number | null>(reports.data[0]?.id ?? null);
    const selected = reports.data.find((r) => r.id === selectedId);

    return (
        <>
            <Head title="Signalements" />
            <PageHeader title="Signalements" description="Contenus, commentaires, messages et comptes signalés. Traite-les et applique une action si nécessaire." />
            <Indicators
                items={[
                    { value: counts.new, label: 'nouveaux', tone: 'accent' },
                    { value: counts.in_progress, label: 'en cours', tone: 'warning' },
                    { value: counts.resolved_week, label: 'traités cette semaine', tone: 'teal' },
                    { value: reports.meta.total, label: 'avec ces filtres' },
                ]}
            />
            <FilterBar
                query={filters.q}
                placeholder="Rechercher dans les détails…"
                filters={[
                    { key: 'status', label: 'Tous les statuts', value: filters.status, options: STATUSES },
                    { key: 'type', label: 'Tous les types', value: filters.type, options: TYPES },
                ]}
            />

            <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
                <Panel className="min-w-0 flex-1">
                    <DataTable
                        label="Signalements"
                        rows={reports.data}
                        selectedId={selectedId}
                        onSelect={(id) => setSelectedId(Number(id))}
                        empty="Aucun signalement."
                        columns={[
                            { id: 'target', label: 'Élément signalé', isRowHeader: true, className: 'w-[38%]' },
                            { id: 'reason', label: 'Motif' },
                            { id: 'reporter', label: 'Signalé par' },
                            { id: 'status', label: 'Statut' },
                        ]}
                        renderCell={(r, col) =>
                            col === 'target' ? (
                                <div className="flex flex-col gap-0.5">
                                    <span className="truncate font-semibold text-foreground">{r.target?.label ?? 'Élément supprimé'}</span>
                                    <span className="text-[12px] text-muted">{`${TYPE_LABEL[r.type]}${r.kind === 'playback' ? ' · lecture' : ''} · ${r.created_at}`}</span>
                                </div>
                            ) : col === 'reason' ? (
                                <span className="text-muted">{r.reason}</span>
                            ) : col === 'reporter' ? (
                                <span className="text-muted">{r.reporter}</span>
                            ) : (
                                <StatusBadge status={r.status} />
                            )
                        }
                    />
                    <Pagination meta={reports.meta} />
                </Panel>
                {selected && <ReportPanel key={selected.id} report={selected} onClose={() => setSelectedId(null)} />}
            </div>
        </>
    );
}

function ReportPanel({ report, onClose }: { report: Report; onClose: () => void }) {
    const [status, setStatus] = useState(report.status === 'new' ? 'resolved' : report.status);
    const [note, setNote] = useState(report.resolution_note ?? '');
    const [action, setAction] = useState('');

    const actions: Option[] = [
        ...(report.type !== 'user' ? [{ id: 'hide', label: 'Masquer l’élément' }, { id: 'delete', label: 'Supprimer l’élément' }] : []),
        { id: 'suspend', label: report.type === 'user' ? 'Suspendre le compte' : 'Suspendre l’auteur' },
    ];

    return (
        <DetailPanel title={`Signalement #${report.id}`} onClose={onClose}>
            <div className="flex gap-2">
                <StatusBadge status={report.status} />
                <Badge tone="info">{TYPE_LABEL[report.type]}</Badge>
            </div>
            {report.target ? (
                <Link href={report.target.link} className="rounded-xl bg-surface-secondary p-3 text-[14px] font-semibold text-foreground hover:underline">
                    {report.target.label}
                    <span className="ml-2">
                        <StatusBadge status={report.target.status} />
                    </span>
                </Link>
            ) : (
                <p className="text-[13px] text-muted">L’élément signalé a été supprimé.</p>
            )}
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[13px]">
                <dt className="text-muted">Motif</dt>
                <dd className="text-foreground">{report.reason}</dd>
                <dt className="text-muted">Signalé par</dt>
                <dd className="text-foreground">
                    {report.reporter_id ? (
                        <Link href={`/admin/comptes/${report.reporter_id}`} className="text-link">
                            {report.reporter}
                        </Link>
                    ) : (
                        report.reporter
                    )}
                </dd>
                <dt className="text-muted">Reçu</dt>
                <dd className="text-foreground">{report.created_at}</dd>
                {report.handler && (
                    <>
                        <dt className="text-muted">Traité par</dt>
                        <dd className="text-foreground">{report.handler}</dd>
                    </>
                )}
            </dl>
            {report.details && <p className="rounded-xl border border-border p-3 text-[13px] text-foreground">{report.details}</p>}

            <SelectInput label="Nouveau statut" options={STATUSES} value={status} onChange={setStatus} />
            <SelectInput label="Action sur l’élément" options={actions} placeholder="Aucune action" value={action} onChange={setAction} />
            <TextArea label="Note interne / motif" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button className="h-11" onPress={() => router.put(`/admin/signalements/${report.id}`, { status, resolution_note: note || null, action: action || null }, { preserveScroll: true })}>
                Enregistrer
            </Button>
        </DetailPanel>
    );
}

Signalements.layout = adminLayout([{ label: 'Signalements' }]);
