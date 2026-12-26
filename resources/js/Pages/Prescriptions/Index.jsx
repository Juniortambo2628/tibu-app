import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import { RefBadge, TableCellStack, TableCellSub } from '@/Ui/TableCells';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import { useState, useMemo } from 'react';

export default function Index({ prescriptions, filters, auth, stats }) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const { selectedIds, setSelectedIds } = useSelectionState({ idField: 'prescription_id' });

    const statItems = useMemo(
        () => [
            {
                label: 'Total Prescriptions',
                value: stats?.total ?? 0,
                icon: 'prescription',
                color: 'primary',
            },
            {
                label: 'Pending',
                value: stats?.pending ?? 0,
                icon: 'clock',
                color: 'warning',
            },
            {
                label: 'Dispensed',
                value: stats?.dispensed ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
            {
                label: 'Prescribed Today',
                value: stats?.today ?? 0,
                icon: 'calendar-day',
                color: 'info',
            },
        ],
        [stats],
    );

    const { handleBulkAction } = useBulkAction({
        routeName: 'prescriptions.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const applyFilters = (searchValue, statusValue = status, quickFilterValue = filters?.quick_filter) => {
        router.get(
            route('prescriptions.index'),
            { search: searchValue, status: statusValue, quick_filter: quickFilterValue },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const handleQuickFilterChange = (val) => {
        applyFilters(search, status, val);
    };

    const handleStatusChange = (val) => {
        setStatus(val || '');
        applyFilters(search, val || '');
    };

    const columns = useMemo(
        () => [
            {
                header: 'RX ID',
                accessorKey: 'prescription_id',
                cell: ({ row }) => <RefBadge>RX-{String(row.original.prescription_id).padStart(5, '0')}</RefBadge>,
            },
            {
                header: 'Date',
                accessorKey: 'prescription_date',
                cell: ({ row }) => <TableCellSub>{row.original.prescription_date}</TableCellSub>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient_id',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Medications',
                accessorKey: 'items',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={
                            <span className="inline-block max-w-xs truncate">
                                {row.original.items
                                    ?.map((i) => i.medicine_name || i.medication?.medication_name || 'Unknown')
                                    .join(', ') || 'No items'}
                            </span>
                        }
                        secondary={`${row.original.items?.length || 0} items`}
                    />
                ),
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => <StatusBadge status={row.original.status} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                label: 'View details',
                                icon: 'eye',
                                href: route('prescriptions.show', row.original.prescription_id),
                            },
                            auth.user.role === 'pharmacist' &&
                                row.original.status === 'pending' && {
                                    label: 'Dispense medication',
                                    icon: 'check-circle',
                                    href: route('prescriptions.show', row.original.prescription_id),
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
            headerTitle={auth.user.role === 'patient' ? 'Prescription History' : 'Prescription Registry'}
            breadcrumbs={[
                { label: 'Pharmacy', url: route('pharmacy.inventory') },
                { label: 'Prescriptions', active: true },
            ]}
        >
            <Head title={auth.user.role === 'patient' ? 'My Prescriptions' : 'Pharmacy'} />

            {auth.user.role !== 'patient' && <StatCardGrid items={statItems} cols={4} />}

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
                            { label: 'Dispensed', value: 'dispensed' },
                            { label: 'Cancelled', value: 'cancelled' },
                        ],
                    },
                    {
                        id: 'patient_type',
                        label: 'Patient type',
                        emptyLabel: 'All RX',
                        value: filters?.quick_filter || '',
                        onChange: handleQuickFilterChange,
                        options: [
                            { label: 'Inpatient', value: 'inpatient' },
                            { label: 'Outpatient', value: 'outpatient' },
                        ],
                    },
                ]}
                bulkActions={[
                    auth.user.role === 'pharmacist' && {
                        label: 'Dispense selected',
                        icon: 'check-double',
                        onClick: () => handleBulkAction('dispense'),
                    },
                    {
                        label: 'Void selected',
                        icon: 'ban',
                        onClick: () => handleBulkAction('void'),
                        color: 'danger',
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <div className="px-0 py-0">
                <DashboardSearch
                    placeholder="Search by patient name or RX number..."
                    value={search}
                    onChange={setSearch}
                    onSubmit={applyFilters}
                    onFilterChange={handleQuickFilterChange}
                    filters={[
                        { label: 'Today', value: 'today' },
                        { label: 'Pending', value: 'pending' },
                        { label: 'Dispensed', value: 'dispensed' },
                    ]}
                />

                <RegistryTablePanel
                    title="Prescription registry"
                    icon="pills"
                    columns={columns}
                    data={prescriptions.data}
                    pagination={prescriptions}
                    emptyMessage="No prescriptions found."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="prescription_id"
                />
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
