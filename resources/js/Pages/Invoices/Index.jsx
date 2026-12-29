import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';

import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import { RefBadge, TableCellPrimary, TableCellSub } from '@/Ui/TableCells';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import PatientTableCell from '@/Ui/PatientTableCell';
import { formatNumber, formatCurrency } from '@/Utils/formatUtils';
import StatCardGrid from '@/Ui/StatCardGrid';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';

export default function Index({ invoices, filters, auth, stats }) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [quickFilter, setQuickFilter] = useState(filters.quick_filter || '');
    const { selectedIds, setSelectedIds } = useSelectionState({ idField: 'invoice_id' });

    const statItems = useMemo(
        () => [
            {
                label: 'Total Invoices',
                value: stats?.total ?? 0,
                icon: 'file-invoice-dollar',
                color: 'primary',
            },
            {
                label: 'Unpaid Invoices',
                value: stats?.unpaid ?? 0,
                icon: 'exclamation-circle',
                color: 'warning',
            },
            {
                label: 'Paid Invoices',
                value: stats?.paid ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
            {
                label: 'Total Invoiced',
                value: formatCurrency(stats?.total_amount ?? 0),
                icon: 'money-bill-wave',
                color: 'info',
            },
        ],
        [stats],
    );

    const { handleBulkAction } = useBulkAction({
        routeName: 'invoices.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const applyFilters = (searchValue, statusValue = status, quickFilterValue = quickFilter) => {
        router.get(
            route('invoices.index'),
            { search: searchValue, status: statusValue, quick_filter: quickFilterValue },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const handleStatusChange = (val) => {
        setStatus(val || '');
        applyFilters(search, val || '', quickFilter);
    };

    const handleQuickFilterChange = (val) => {
        setQuickFilter(val);
        applyFilters(search, status, val);
    };

    const columns = useMemo(
        () => [
            {
                header: 'Invoice #',
                accessorKey: 'invoice_number',
                cell: (info) => <RefBadge>{info.getValue()}</RefBadge>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient.user.first_name',
                cell: (info) => (
                    <PatientTableCell patient={info.row.original.patient} patientId={info.row.original.patient_id} />
                ),
            },
            {
                header: 'Amount',
                accessorKey: 'total_amount',
                cell: (info) => (
                    <TableCellPrimary>
                        <span className="mr-1 inline text-xs text-muted">KES</span>
                        {formatNumber(info.getValue())}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: (info) => <StatusBadge status={info.getValue()} />,
                enableSorting: false,
            },
            {
                header: 'Date',
                accessorKey: 'invoice_date',
                cell: (info) => <TableCellSub>{info.getValue()}</TableCellSub>,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: (info) => (
                    <TableActions
                        actions={[
                            {
                                label: 'View document',
                                icon: 'eye',
                                href: route('invoices.show', info.row.original.invoice_id),
                            },
                            ['pending', 'partially_paid', 'overdue'].includes(info.row.original.status) && {
                                label: 'Collect payment',
                                icon: 'money-bill-wave',
                                href: route('payments.create', { invoice_id: info.row.original.invoice_id }),
                                color: 'success',
                            },
                        ].filter(Boolean)}
                    />
                ),
            },
        ],
        [],
    );

    return (
        <AuthenticatedLayout
            headerTitle="Financial Registry"
            breadcrumbs={[
                { label: 'Billing', url: route('invoices.index') },
                { label: 'Revenue Registry', active: true },
            ]}
        >
            <Head title="Billing" />

            <StatCardGrid items={statItems} cols={4} />

            <UnifiedToolbar
                filterGroups={[
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'All statuses',
                        value: status,
                        onChange: handleStatusChange,
                        options: [
                            { label: 'Pending', value: 'pending' },
                            { label: 'Paid', value: 'paid' },
                            { label: 'Overdue', value: 'overdue' },
                            { label: 'Cancelled', value: 'cancelled' },
                        ],
                    },
                    {
                        id: 'payment',
                        label: 'Payment',
                        emptyLabel: 'All types',
                        value: quickFilter,
                        onChange: handleQuickFilterChange,
                        options: [
                            { label: 'Cash', value: 'cash' },
                            { label: 'Insurance', value: 'insurance' },
                        ],
                    },
                ]}
                actions={[
                    (auth.user.role === 'admin' || auth.user.role === 'receptionist') && {
                        label: 'New invoice',
                        icon: 'file-medical',
                        color: 'success',
                        href: route('invoices.create'),
                    },
                    (auth.user.role === 'admin' || auth.user.role === 'receptionist') && {
                        label: 'Export CSV',
                        icon: 'file-csv',
                        href: route('invoices.export.csv', filters),
                    },
                ]}
                bulkActions={[
                    {
                        label: 'Void selected',
                        icon: 'ban',
                        onClick: () => handleBulkAction('void'),
                        color: 'danger',
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <div className="px-0">
                <DashboardSearch
                    placeholder="Search invoices"
                    value={search}
                    onChange={setSearch}
                    onSubmit={(val) => applyFilters(val, status, quickFilter)}
                    onFilterChange={handleQuickFilterChange}
                    filters={[
                        { label: 'Unpaid', value: 'unpaid' },
                        { label: 'Paid', value: 'paid' },
                        { label: 'Overdue', value: 'overdue' },
                    ]}
                />

                <RegistryTablePanel
                    title="Invoice registry"
                    icon="file-invoice"
                    data={invoices.data}
                    columns={columns}
                    pagination={invoices}
                    emptyMessage="No financial records found matching your search."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="invoice_id"
                />
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
