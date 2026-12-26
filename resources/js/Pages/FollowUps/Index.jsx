import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import { TableCellPrimary } from '@/Ui/TableCells';

export default function Index({ followUps, filters, stats, followUpTypes, auth }) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [type, setType] = useState(filters.type || '');
    const isUpcoming = filters.view === 'upcoming';

    const applyFilters = (searchValue, statusValue = status, typeValue = type, view = filters.view) => {
        router.get(
            route(isUpcoming ? 'follow-ups.upcoming' : 'follow-ups.index'),
            {
                search: searchValue,
                status: statusValue,
                type: typeValue,
                view,
            },
            { preserveState: true, replace: true },
        );
    };

    const typeOptions = useMemo(
        () => Object.entries(followUpTypes || {}).map(([value, label]) => ({ label, value })),
        [followUpTypes],
    );

    const columns = useMemo(
        () => [
            {
                header: 'Date',
                accessorKey: 'follow_up_date',
                cell: (info) => <TableCellPrimary>{info.getValue()}</TableCellPrimary>,
            },
            {
                header: 'Patient',
                id: 'patient',
                cell: (info) => (
                    <PatientTableCell patient={info.row.original.patient} patientId={info.row.original.patient_id} />
                ),
            },
            {
                header: 'Type',
                accessorKey: 'follow_up_type_label',
                cell: (info) => <TableCellPrimary>{info.getValue()}</TableCellPrimary>,
            },
            {
                header: 'Reason',
                accessorKey: 'reason',
                cell: (info) => (
                    <TableCellPrimary className="text-muted truncate" style={{ maxWidth: '220px' }}>
                        {info.getValue()}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: (info) => <StatusBadge status={info.getValue()} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: (info) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View follow-up',
                                href: route('follow-ups.show', info.row.original.follow_up_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const statItems = useMemo(
        () => [
            {
                label: 'Scheduled this month',
                value: stats?.scheduled_month ?? 0,
                icon: 'calendar-check',
                color: 'primary',
            },
            {
                label: 'Completed this month',
                value: stats?.completed_month ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
            {
                label: 'Due within 7 days',
                value: stats?.upcoming_week ?? 0,
                icon: 'calendar-day',
                color: 'warning',
            },
        ],
        [stats],
    );

    return (
        <AuthenticatedLayout
            headerTitle={isUpcoming ? 'Upcoming Follow-ups' : 'Follow-ups'}
            breadcrumbs={[{ label: 'Follow-ups', active: true }]}
        >
            <Head title="Follow-ups" />

            <StatCardGrid items={statItems} cols={3} />

            <UnifiedToolbar
                filterGroups={[
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'All statuses',
                        value: status,
                        onChange: (val) => {
                            setStatus(val || '');
                            applyFilters(search, val || '', type);
                        },
                        options: [
                            { label: 'Scheduled', value: 'scheduled' },
                            { label: 'Completed', value: 'completed' },
                            { label: 'Cancelled', value: 'cancelled' },
                            { label: 'No Show', value: 'no_show' },
                        ],
                    },
                    {
                        id: 'type',
                        label: 'Type',
                        emptyLabel: 'All types',
                        value: type,
                        onChange: (val) => {
                            setType(val || '');
                            applyFilters(search, status, val || '');
                        },
                        options: typeOptions.filter((o) => o.value !== ''),
                    },
                ]}
                actions={[
                    ['admin', 'doctor', 'nurse'].includes(auth.user.role) && {
                        label: 'Schedule follow-up',
                        icon: 'plus-circle',
                        href: route('follow-ups.create'),
                        color: 'success',
                    },
                    {
                        label: isUpcoming ? 'All follow-ups' : 'Upcoming',
                        icon: 'calendar-day',
                        href: isUpcoming ? route('follow-ups.index') : route('follow-ups.upcoming'),
                    },
                ].filter(Boolean)}
            />

            <DashboardSearch
                placeholder="Search by patient or reason..."
                value={search}
                onChange={setSearch}
                onSubmit={(val) => applyFilters(val, status, type)}
            />

            <RegistryTablePanel
                title="Follow-up registry"
                icon="clipboard-list"
                data={followUps.data}
                columns={columns}
                pagination={followUps}
                emptyMessage="No follow-ups found."
                idField="follow_up_id"
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
