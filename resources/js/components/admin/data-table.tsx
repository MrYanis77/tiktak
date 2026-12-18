import { Table } from '@heroui/react';
import type { ReactNode } from 'react';

import { Empty } from './ui';

type Column = { id: string; label: string; isRowHeader?: boolean; className?: string };

type DataTableProps<T extends { id: string | number }> = {
    label: string;
    columns: Column[];
    rows: T[];
    renderCell: (row: T, columnId: string) => ReactNode;
    selectedId?: string | number | null;
    onSelect?: (id: string) => void;
    rowHeight?: string;
    empty?: string;
};

/**
 * « Tableau » de la maquette, construit sur la Table HeroUI (React Aria).
 * Sous 768 px, chaque ligne devient une fiche (libellé : valeur) : rien ne déborde ni n'est coupé.
 */
export function DataTable<T extends { id: string | number }>({
    label,
    columns,
    rows,
    renderCell,
    selectedId,
    onSelect,
    rowHeight = 'h-16',
    empty = 'Aucun résultat.',
}: DataTableProps<T>) {
    if (rows.length === 0) return <Empty>{empty}</Empty>;

    const header = columns.find((c) => c.isRowHeader) ?? columns[0];
    // Colonnes sans titre = actions (boutons), affichées en pied de fiche.
    const actions = columns.filter((c) => c.label === '' && c.id !== header.id);
    const fields = columns.filter((c) => c.id !== header.id && !actions.includes(c));

    return (
        <>
            <Table className="hidden bg-transparent md:block">
                <Table.ScrollContainer>
                    <Table.Content
                        aria-label={label}
                        selectionMode={onSelect ? 'single' : 'none'}
                        selectionBehavior="replace"
                        selectedKeys={selectedId !== null && selectedId !== undefined ? new Set([String(selectedId)]) : new Set()}
                        onSelectionChange={(keys) => {
                            const [first] = keys === 'all' ? [] : [...keys];
                            if (first !== undefined) onSelect?.(String(first));
                        }}
                    >
                        <Table.Header>
                            {columns.map((c) => (
                                <Table.Column key={c.id} id={c.id} isRowHeader={c.isRowHeader} className={`h-11 text-[12px] font-semibold text-muted ${c.className ?? ''}`}>
                                    {c.label}
                                </Table.Column>
                            ))}
                        </Table.Header>
                        <Table.Body>
                            {rows.map((row) => (
                                <Table.Row
                                    key={String(row.id)}
                                    id={String(row.id)}
                                    className={`${rowHeight} ${onSelect ? 'cursor-pointer' : ''} border-t border-border data-[selected=true]:bg-accent-soft/60 data-[hovered=true]:bg-surface-secondary`}
                                >
                                    {columns.map((c) => (
                                        <Table.Cell key={c.id} className={`text-[13px] ${c.className ?? ''}`}>
                                            {renderCell(row, c.id)}
                                        </Table.Cell>
                                    ))}
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table.Content>
                </Table.ScrollContainer>
            </Table>

            {/* Smartphone et petite tablette : une fiche par ligne. */}
            <ul aria-label={label} className="flex flex-col gap-2 md:hidden">
                {rows.map((row) => {
                    const selected = selectedId !== null && selectedId !== undefined && String(selectedId) === String(row.id);
                    return (
                        <li
                            key={String(row.id)}
                            className={`min-w-0 rounded-xl border p-3 ${selected ? 'border-accent bg-accent-soft/40' : 'border-border'} ${onSelect ? 'cursor-pointer' : ''}`}
                            onClick={onSelect ? () => onSelect(String(row.id)) : undefined}
                        >
                            <div className="min-w-0 text-[14px] break-words">{renderCell(row, header.id)}</div>
                            {fields.length > 0 && (
                                <dl className="mt-2 grid grid-cols-[minmax(0,40%)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
                                    {fields.map((c) => (
                                        <div key={c.id} className="contents">
                                            <dt className="text-muted">{c.label}</dt>
                                            <dd className="min-w-0 break-words">{renderCell(row, c.id)}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                            {actions.length > 0 && (
                                <div className="mt-2 flex flex-wrap justify-end gap-1 border-t border-border pt-2" onClick={(e) => e.stopPropagation()}>
                                    {actions.map((c) => (
                                        <div key={c.id}>{renderCell(row, c.id)}</div>
                                    ))}
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </>
    );
}
