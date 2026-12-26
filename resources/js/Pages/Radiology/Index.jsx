import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import PatientTableCell from '@/Ui/PatientTableCell';
import PriorityBadge from '@/Ui/PriorityBadge';
import TableActions from '@/Ui/TableActions';
import { RefBadge, TableCellPrimary, TableCellSub } from '@/Ui/TableCells';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import { useState, useMemo } from 'react';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function RadiologyRequestsIndex({ requests, filters, auth }) {
    const confirmAction = useConfirmAction();
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [quickFilter, setQuickFilter] = useState(filters.quick_filter || '');
    const { selectedIds, setSelectedIds } = useSelectionState({ idField: 'request_id' });
    const { handleBulkAction } = useBulkAction({
        routeName: 'radiology.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const applyFilters = (searchValue, statusValue = status, quickFilterValue = quickFilter) => {
        router.get(
            route('radiology.index'),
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
        if (await confirmAction('Start processing this radiology request?')) {
            router.post(
                route('radiology.update-status', id),
                {
                    status: 'processing',
                },
                {
                    preserveScroll: true,
                },
            );
        }
    };

    const handleDelete = async (id) => {
        if (await confirmAction('Remove this pending radiology request?')) {
            router.delete(route('radiology.destroy', id), {
                preserveScroll: true,
            });
        }
    };

    const columns = useMemo(
        () => [
            {
                header: 'Order Ref',
                accessorKey: 'request_number',
                cell: ({ row }) => <RefBadge>{row.original.request_number}</RefBadge>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell
                        patient={row.original.patient}
                        patientId={row.original.patient_id}
                        idVariant="patid"
                    />
                ),
            },
            {
                header: 'Scan / Imaging Type',
                accessorKey: 'scan_type',
                cell: ({ row }) => (
                    <div>
                        <TableCellPrimary>{row.original.scan_type}</TableCellPrimary>
                        {row.original.clinical_indication && (
                            <TableCellSub className="max-w-xs truncate">
                                {row.original.clinical_indication}
                            </TableCellSub>
                        )}
                    </div>
                ),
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
                header: 'Ordered By',
                accessorKey: 'requestedBy',
                cell: ({ row }) => <TableCellSub>Dr. {row.original.requestedBy?.last_name || 'System'}</TableCellSub>,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                label: 'View & process',
                                icon: 'eye',
                                href: route('radiology.show', row.original.request_id),
                            },
                            (auth.user.role === 'lab_technician' || auth.user.role === 'admin') &&
                                row.original.status === 'pending' && {
                                    label: 'Start processing',
                                    icon: 'play',
                                    onClick: () => handleProcess(row.original.request_id),
                                },
                            (auth.user.role === 'admin' || auth.user.role === 'doctor') &&
                                row.original.status === 'pending' && {
                                    label: 'Delete request',
                                    icon: 'trash',
                                    onClick: () => handleDelete(row.original.request_id),
                                    color: 'danger',
                                },
                        ].filter(Boolean)}
                    />
                ),
            },
        ],
        [auth.user.role],
    );

    return (
        <AuthenticatedLayout
            headerTitle={auth.user.role === 'patient' ? 'My Radiology & Imaging' : 'Radiology & Imaging Registry'}
            breadcrumbs={
                auth.user.role === 'patient'
                    ? [{ label: 'My Scans', active: true }]
                    : [{ label: 'Radiology Requests', active: true }]
            }
        >
            <Head title={auth.user.role === 'patient' ? 'My Radiology Scans' : 'Radiology & Imaging'} />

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
                            { label: 'Pending Verification', value: 'pending_verification' },
                            { label: 'Verified', value: 'verified' },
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
                            { label: 'Routine', value: 'routine' },
                        ],
                    },
                ]}
                actions={[
                    (auth.user.role === 'doctor' || auth.user.role === 'admin') && {
                        label: 'Order scan',
                        icon: 'plus-circle',
                        href: route('radiology.create'),
                        color: 'pink',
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
                <DashboardSearch
                    placeholder="Search by patient name or request ID..."
                    value={search}
                    onChange={setSearch}
                    onSubmit={(val) => applyFilters(val, status, quickFilter)}
                    onFilterChange={handleQuickFilterChange}
                    filters={[
                        { label: 'Pending', value: 'pending' },
                        { label: 'Pending Verification', value: 'pending_verification' },
                        { label: 'Verified', value: 'verified' },
                        { label: 'Urgent', value: 'urgent' },
                    ]}
                />

                <RegistryTablePanel
                    title="Radiology request registry"
                    icon="x-ray"
                    columns={columns}
                    data={requests.data}
                    pagination={requests}
                    emptyMessage="No radiology requests found matching your search."
                    selectable={auth.user.role !== 'patient'}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="request_id"
                />
            </div>
        </AuthenticatedLayout>
    );
}

RadiologyRequestsIndex.layout = AuthenticatedLayout.persistent;
