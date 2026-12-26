import { useMemo } from 'react';
import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { Spinner } from '@okjt/ui';
import EmptyState from '@/Ui/EmptyState';
import PaginationFooter from '@/Ui/PaginationFooter';
import { CARD, useInCard } from '@/Ui/DashboardPanel';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const SELECTION = 'selection';
/** The selection checkbox (the table's, and a grid card's). */
export const CHECKBOX = 'h-4 w-4 cursor-pointer rounded border-contrast/20 accent-[var(--color-accent)]';
const checkboxClass = CHECKBOX;

/**
 * A list of records in the kit's table look (AdminDataTable's head, rows and
 * pagination), on TanStack Table column definitions. Sorting and paging go
 * through the server: `onSort(columnId)` and Laravel's paginator.
 *
 * Not AdminDataTable itself: it sorts, searches and pages in the browser, and
 * Tibu's lists do all three on the server (with UnifiedToolbar for search).
 *
 *   columns      TanStack column definitions; `enableSorting` makes a head sortable
 *   pagination   a Laravel paginator (or resource collection)
 *   selectable   checkboxes; selectedIds and onSelectionChange(ids) hold them
 *   noCard       no card around it; inside a DashboardPanel (or RegistryTablePanel,
 *                which is one) it has none anyway
 *
 * `headerBgClassName` is accepted for older callers: the head is the kit's.
 */
export default function DashboardTable({
    data,
    columns,
    isLoading = false,
    emptyMessage = 'No records found.',
    emptyIcon = 'folder-open',
    emptyHint = null,
    emptyAction = null,
    pagination = null,
    className = '',
    // eslint-disable-next-line no-unused-vars
    headerBgClassName,
    onSort = null,
    sortColumn = null,
    sortDirection = 'desc',
    selectable = false,
    selectedIds = [],
    onSelectionChange = null,
    idField = 'id',
    noCard = false,
}) {
    const inCard = useInCard();
    const finalColumns = useMemo(() => {
        if (!selectable) return columns;

        const toggle = (id) =>
            onSelectionChange?.(selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id]);

        const selectionColumn = {
            id: SELECTION,
            header: () => (
                <input
                    type="checkbox"
                    aria-label="Select all"
                    className={checkboxClass}
                    checked={data.length > 0 && selectedIds.length === data.length}
                    onChange={(e) => onSelectionChange?.(e.target.checked ? data.map((item) => item[idField]) : [])}
                />
            ),
            cell: ({ row }) => (
                <input
                    type="checkbox"
                    aria-label="Select row"
                    className={checkboxClass}
                    checked={selectedIds.includes(row.original[idField])}
                    onChange={() => toggle(row.original[idField])}
                />
            ),
        };

        return [selectionColumn, ...columns];
    }, [columns, selectable, selectedIds, data, idField, onSelectionChange]);

    const table = useReactTable({ data, columns: finalColumns, getCoreRowModel: getCoreRowModel() });
    const rows = table.getRowModel().rows;

    const sortIcon = (id) => (sortColumn === id ? (sortDirection === 'asc' ? 'sort-up' : 'sort-down') : 'sort');

    const content = (
        <>
            <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                    <thead>
                        {table.getHeaderGroups().map((group) => (
                            <tr key={group.id} className="border-b border-contrast/5 bg-contrast/[0.02]">
                                {group.headers.map((header) => {
                                    const isSelection = header.id === SELECTION;
                                    const sortable = header.column.columnDef.enableSorting && onSort;
                                    const label = header.isPlaceholder
                                        ? null
                                        : flexRender(header.column.columnDef.header, header.getContext());
                                    return (
                                        <th
                                            key={header.id}
                                            scope="col"
                                            aria-sort={
                                                sortable && sortColumn === header.column.id
                                                    ? sortDirection === 'asc'
                                                        ? 'ascending'
                                                        : 'descending'
                                                    : undefined
                                            }
                                            className={cx(
                                                'whitespace-nowrap px-4 py-3 text-xs font-semibold text-soft',
                                                isSelection ? 'w-10 text-center' : 'text-left',
                                            )}
                                        >
                                            {sortable ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onSort(header.column.id)}
                                                    className="inline-flex items-center gap-2 border-0 bg-transparent p-0 font-semibold text-soft hover:text-ink"
                                                >
                                                    {label}
                                                    <Icon
                                                        name={sortIcon(header.column.id)}
                                                        className={sortColumn === header.column.id ? '' : 'opacity-30'}
                                                    />
                                                </button>
                                            ) : (
                                                label
                                            )}
                                        </th>
                                    );
                                })}
                            </tr>
                        ))}
                    </thead>
                    <tbody className="divide-y divide-contrast/5">
                        {isLoading ? (
                            <tr>
                                <td colSpan={finalColumns.length} className="px-4 py-12 text-center">
                                    <span
                                        className="inline-flex items-center gap-2 text-sm font-medium text-muted"
                                        role="status"
                                    >
                                        <Spinner size="sm" />
                                        Loading…
                                    </span>
                                </td>
                            </tr>
                        ) : rows.length > 0 ? (
                            rows.map((row) => (
                                <tr key={row.id} className="transition-colors hover:bg-contrast/[0.02]">
                                    {row.getVisibleCells().map((cell) => (
                                        <td
                                            key={cell.id}
                                            className={cx(
                                                'px-4 py-3 align-middle text-sm text-body',
                                                cell.column.id === SELECTION && 'text-center',
                                            )}
                                        >
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={finalColumns.length} className="p-0">
                                    <EmptyState
                                        icon={emptyIcon}
                                        title={emptyMessage}
                                        message={emptyHint}
                                        action={emptyAction}
                                    />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <PaginationFooter pagination={pagination} />
        </>
    );

    if (noCard || inCard) return <div className={className}>{content}</div>;

    return <div className={cx(CARD, 'overflow-hidden', className)}>{content}</div>;
}
