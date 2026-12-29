import QuickActionCard from '@/Ui/QuickActionCard';
import DashboardPanel from '@/Ui/DashboardPanel';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import { SegmentedControl } from '@okjt/ui';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import DashboardTable from '@/Ui/DashboardTable';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary } from '@/Ui/TableCells';
import { formatTime } from '@/Utils/dateUtils';

export default function Doctor({ auth, stats }) {
    const [activeTab, setActiveTab] = useState('start');

    const statItems = [
        {
            label: "Today's Visits",
            value: stats.today_appointments?.length || 0,
            icon: 'calendar-check',
            color: 'info',
        },
        {
            label: 'Pending Reviews',
            value: (stats.in_progress_consultations?.length || 0) + (stats.released_labs?.length || 0),
            icon: 'clock',
            color: 'warning',
        },
        {
            label: 'Completed (Today)',
            value: stats.completed_today?.length || 0,
            icon: 'check-double',
            color: 'success',
        },
    ];

    const quickActions = [
        {
            label: 'Patient Registry',
            sub: 'Search and view records',
            icon: 'users',
            color: 'primary',
            url: route('patients.index'),
        },
        {
            label: 'Lab Results',
            sub: 'Check processed reports',
            icon: 'flask',
            color: 'success',
            url: route('lab.results'),
        },
        {
            label: 'Prescription Logs',
            sub: 'Previous patient meds',
            icon: 'prescription',
            color: 'warning',
            url: route('prescriptions.index'),
        },
    ];

    // Columns for Start Assessment
    const startColumns = useMemo(
        () => [
            {
                header: 'Time',
                accessorKey: 'appointment_time',
                cell: ({ row }) => <TableCellPrimary>{row.original.appointment_time || 'Walk-in'}</TableCellPrimary>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Type',
                accessorKey: 'appointment_type',
                cell: ({ row }) => (
                    <StatusBadge status={row.original.appointment_type || 'scheduled'} className="capitalize" />
                ),
            },
            {
                header: 'Action',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'stethoscope',
                                label: 'Start assessment',
                                href: route('consultations.create', {
                                    appointment_id: row.original.appointment_id,
                                    patient_id: row.original.patient_id,
                                }),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    // Columns for Waiting Investigation / Drafts
    const waitingColumns = useMemo(
        () => [
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Status',
                accessorKey: 'consultation_status',
                cell: ({ row }) => (
                    <StatusBadge status={row.original.type === 'lab_ready' ? 'verified' : 'in_progress'} />
                ),
            },
            {
                header: 'Action',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'edit',
                                label: 'Resume assessment',
                                href: route('consultations.edit', row.original.consultation_id),
                                color: 'warning',
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    // Columns for Completed
    const completedColumns = useMemo(
        () => [
            {
                header: 'Time Completed',
                accessorKey: 'updated_at',
                cell: ({ row }) => <TableCellPrimary>{formatTime(row.original.updated_at)}</TableCellPrimary>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Diagnosis summary',
                accessorKey: 'diagnosis_summary',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">
                        {row.original.diagnosis_summary || 'No summary recorded'}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Action',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View records',
                                href: route('consultations.show', row.original.consultation_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    // Prep waiting list: combine in-progress drafts with released labs
    const waitingList = useMemo(() => {
        const drafts = (stats.in_progress_consultations || []).map((c) => ({ ...c, type: 'draft' }));
        const labs = (stats.released_labs || []).map((c) => ({ ...c, type: 'lab_ready' }));
        return [...drafts, ...labs];
    }, [stats.in_progress_consultations, stats.released_labs]);

    const tabs = [
        { value: 'start', label: `Start assessment (${stats.today_appointments?.length || 0})` },
        { value: 'waiting', label: `Waiting investigation (${waitingList.length})` },
        { value: 'completed', label: `Completed (${stats.completed_today?.length || 0})` },
    ];

    return (
        <AuthenticatedLayout
            headerTitle={`Medical center — Dr. ${auth.user.first_name}`}
            headerDescription={`Your patients and reviews. You have ${stats.today_appointments?.length || 0} consultations scheduled for today.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Doctor Dashboard" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Patient registry',
                        icon: 'search',
                        href: route('patients.index'),
                    },
                ]}
            />

            <StatCardGrid items={statItems} cols={3} />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <DashboardPanel
                    title="Patient schedule tracker"
                    icon="calendar-alt"
                    className="lg:col-span-2"
                    actions={
                        <SegmentedControl
                            aria-label="Which patients"
                            size="sm"
                            className="flex-wrap"
                            value={activeTab}
                            onChange={setActiveTab}
                            options={tabs}
                        />
                    }
                >
                    {activeTab === 'start' && (
                        <DashboardTable
                            columns={startColumns}
                            data={stats.today_appointments || []}
                            emptyMessage="No appointments scheduled for today."
                        />
                    )}
                    {activeTab === 'waiting' && (
                        <DashboardTable
                            columns={waitingColumns}
                            data={waitingList}
                            emptyMessage="No patients currently waiting on investigations or drafts."
                        />
                    )}
                    {activeTab === 'completed' && (
                        <DashboardTable
                            columns={completedColumns}
                            data={stats.completed_today || []}
                            emptyMessage="No consultations completed today."
                        />
                    )}
                </DashboardPanel>

                <DashboardPanel
                    title="Quick clinical actions"
                    icon="bolt"
                    className="self-start"
                    bodyClassName="grid gap-2 p-4"
                >
                    {quickActions.map((a, i) => (
                        <QuickActionCard key={i} {...a} />
                    ))}
                </DashboardPanel>
            </div>
        </AuthenticatedLayout>
    );
}

Doctor.layout = AuthenticatedLayout.persistent;
