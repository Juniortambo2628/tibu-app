import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import StatCardGrid from '@/Ui/StatCardGrid';
import TableActions from '@/Ui/TableActions';
import PriorityBadge from '@/Ui/PriorityBadge';
import { RefBadge, TableCellPrimary, TableCellSub } from '@/Ui/TableCells';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import PatientTableCell from '@/Ui/PatientTableCell';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import { useState, useMemo } from 'react';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function LabRequestsIndex({ requests, filters, stats = {}, auth }) {
    const confirmAction = useConfirmAction();
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [quickFilter, setQuickFilter] = useState(filters.quick_filter || '');
    const { selectedIds, setSelectedIds } = useSelectionState({ idField: 'request_id' });
    const { handleBulkAction } = useBulkAction({
        routeName: 'lab.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const applyFilters = (searchValue, statusValue = status, quickFilterValue = quickFilter) => {
        router.get(
            route('lab.index'),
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

    const handleProcess = async (id) => {
        if (await confirmAction('Start processing this lab request?')) {
            router.post(
                route('lab.update-status', id),
                {
                    status: 'processing',
                },
                {
                    preserveScroll: true,
                },
            );
        }
    };

    const columns = useMemo(
        () => [
            {
                header: 'Req ID',
                accessorKey: 'request_id',
                cell: ({ row }) => <RefBadge>LAB-{row.original.request_id}</RefBadge>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient_id',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Test Type',
                accessorKey: 'test_type.test_name',
                cell: ({ row }) => <TableCellPrimary>{row.original.test_type?.test_name || 'N/A'}</TableCellPrimary>,
            },
            {
                header: 'Priority',
                accessorKey: 'priority',
                cell: ({ row }) => <PriorityBadge priority={row.original.priority} />,
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => <StatusBadge status={row.original.status} />,
            },
            {
                header: 'Requested By',
                accessorKey: 'doctor.user.last_name',
                cell: ({ row }) => {
                    // The ordering doctor; older requests without one show who placed them.
                    const doctor = row.original.doctor?.user;
                    const by = row.original.requestedBy;
                    if (doctor) return <TableCellSub>Dr. {doctor.last_name}</TableCellSub>;
                    return (
                        <TableCellSub>{by ? `${by.first_name ?? ''} ${by.last_name ?? ''}`.trim() : '—'}</TableCellSub>
                    );
                },
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => {
                    const actions = [
                        {
                            label: 'View details',
                            icon: 'eye',
                            href: route('lab.show', row.original.request_id),
                        },
                        auth.user.role === 'lab_technician' &&
                            row.original.status === 'pending' && {
                                label: 'Start processing',
                                icon: 'vial',
                                onClick: () => handleProcess(row.original.request_id),
                            },
                    ].filter(Boolean);

                    return <TableActions actions={actions} />;
                },
            },
        ],
        [auth.user.role],
    );

    const statItems = useMemo(
        () => [
            { label: 'Pending', value: stats.pending || 0, icon: 'clock', color: 'warning' },
            { label: 'Processing', value: stats.processing || 0, icon: 'vial', color: 'info' },
            { label: 'Completed', value: stats.completed || 0, icon: 'check-circle', color: 'success' },
            { label: 'Urgent', value: stats.urgent || 0, icon: 'bolt', color: 'danger' },
        ],
        [stats],
    );

    const showStats = auth.user.role !== 'patient';

    return (
        <AuthenticatedLayout
            headerTitle={auth.user.role === 'patient' ? 'Laboratory Results' : 'Laboratory Registry'}
            breadcrumbs={
                auth.user.role === 'patient'
                    ? [{ label: 'Lab Results', active: true }]
                    : [{ label: 'Lab Requests', active: true }]
            }
        >
            <Head title={auth.user.role === 'patient' ? 'My Labs' : 'Laboratory'} />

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
                            { label: 'Processing', value: 'processing' },
                            { label: 'Completed', value: 'completed' },
                            { label: 'Cancelled', value: 'cancelled' },
                        ],
                    },
                    {
                        id: 'priority',
                        label: 'Priority',
                        emptyLabel: 'All priorities',
                        value: quickFilter,
                        onChange: handleQuickFilterChange,
                        options: [
                            { label: 'Urgent', value: 'urgent' },
                            { label: 'Normal', value: 'normal' },
                        ],
                    },
                ]}
                actions={[
                    ['admin', 'lab_technician', 'nurse'].includes(auth.user.role) && {
                        label: 'Register sample',
                        icon: 'vial',
                        href: route('lab.samples.register'),
                        color: 'success',
                    },
                    ['admin', 'lab_technician'].includes(auth.user.role) && {
                        label: 'Lab results',
                        icon: 'file-medical-alt',
                        href: route('lab.results'),
                    },
                    auth.user.role === 'lab_technician' && {
                        label: 'Test catalog',
                        icon: 'vials',
                        href: route('lab.tests'),
                    },
                ].filter(Boolean)}
                bulkActions={[
                    { label: 'Mark complete', icon: 'check-circle', onClick: () => handleBulkAction('complete') },
                    {
                        label: 'Cancel selected',
                        icon: 'times-circle',
                        onClick: () => handleBulkAction('cancel'),
                        color: 'danger',
                    },
                    {
                        label: 'Delete selected',
                        icon: 'trash-alt',
                        onClick: () => handleBulkAction('delete'),
                        color: 'danger',
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <div className="px-0">
                {showStats && <StatCardGrid items={statItems} />}

                <DashboardSearch
                    placeholder="Search by patient name or request ID..."
                    value={search}
                    onChange={setSearch}
                    onSubmit={(val) => applyFilters(val, status, quickFilter)}
                    onFilterChange={handleQuickFilterChange}
                    filters={[
                        { label: 'Pending', value: 'pending' },
                        { label: 'Completed', value: 'completed' },
                        { label: 'Urgent', value: 'urgent' },
                    ]}
                />

                <RegistryTablePanel
                    title="Lab request registry"
                    icon="flask"
                    columns={columns}
                    data={requests.data}
                    pagination={requests}
                    emptyMessage="No lab requests found matching your search."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="request_id"
                />
            </div>
        </AuthenticatedLayout>
    );
}

LabRequestsIndex.layout = AuthenticatedLayout.persistent;
