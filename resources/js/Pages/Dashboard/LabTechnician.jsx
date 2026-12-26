import DashboardTable from '@/Ui/DashboardTable';
import TableActions from '@/Ui/TableActions';
import PriorityBadge from '@/Ui/PriorityBadge';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary } from '@/Ui/TableCells';
import DashboardPanel from '@/Ui/DashboardPanel';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { BUTTON_SM } from '@/Ui/Buttons';
import { useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function LabTechnician({ auth, stats }) {
    const confirmAction = useConfirmAction();
    const handleProcess = async (id) => {
        if (await confirmAction('Start processing this lab request?')) {
            router.post(
                route('lab.update-status', id),
                {
                    status: 'processing',
                },
                {
                    preserveScroll: true,
                    onSuccess: () => router.visit(route('lab.show', id)),
                },
            );
        }
    };

    const columns = useMemo(
        () => [
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Test type',
                accessorKey: 'test_type',
                cell: ({ row }) => <TableCellPrimary>{row.original.test_type?.test_name || 'N/A'}</TableCellPrimary>,
            },
            {
                header: 'Priority',
                accessorKey: 'priority',
                cell: ({ row }) => <PriorityBadge priority={row.original.priority || 'normal'} />,
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => <StatusBadge status={row.original.status} />,
            },
            {
                header: 'Action',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={
                            row.original.status === 'pending'
                                ? [
                                      {
                                          icon: 'play',
                                          label: 'Start work',
                                          onClick: () => handleProcess(row.original.request_id),
                                      },
                                  ]
                                : [
                                      {
                                          icon: 'flask',
                                          label: 'Enter results',
                                          href: route('lab.show', row.original.request_id),
                                      },
                                  ]
                        }
                    />
                ),
            },
        ],
        [],
    );

    const statItems = [
        {
            label: 'Awaiting processing',
            value: stats.pending_requests || 0,
            icon: 'hourglass-start',
            color: 'primary',
        },
        { label: 'Completed today', value: stats.completed_today || 0, icon: 'check-double', color: 'success' },
    ];

    return (
        <AuthenticatedLayout
            headerTitle={`Lab station — ${auth.user.first_name}`}
            headerDescription={`Diagnostic requests and reports. ${stats.pending_requests || 0} tests are waiting to be processed.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Lab Dashboard" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Request registry',
                        icon: 'list-ul',
                        href: route('lab.index'),
                        color: 'gray',
                    },
                    {
                        label: 'Test catalog',
                        icon: 'vials',
                        href: route('lab.tests'),
                    },
                ]}
            />

            <StatCardGrid items={statItems} cols={2} />

            <DashboardPanel
                title="Active diagnostics queue"
                icon="microscope"
                actions={
                    <Link href={route('lab.index')} className={BUTTON_SM}>
                        Full registry
                    </Link>
                }
            >
                <DashboardTable
                    columns={columns}
                    data={stats.recent_requests || []}
                    emptyMessage="No pending diagnostic requests."
                />
            </DashboardPanel>
        </AuthenticatedLayout>
    );
}

LabTechnician.layout = AuthenticatedLayout.persistent;
