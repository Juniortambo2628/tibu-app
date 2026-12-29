import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FactList from '@/Ui/FactList';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { BUTTON_BLOCK, BUTTON_SM } from '@/Ui/Buttons';
import { useMemo } from 'react';
import DashboardTable from '@/Ui/DashboardTable';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellStack, TableDoctorCell } from '@/Ui/TableCells';
import { formatCurrency } from '@/Utils/formatUtils';

export default function Patient({ auth, stats, recentActivity }) {
    const appointmentColumns = useMemo(
        () => [
            {
                header: 'Date & Time',
                accessorKey: 'appointment_date',
                cell: ({ row }) => (
                    <TableCellStack primary={row.original.appointment_date} secondary={row.original.appointment_time} />
                ),
            },
            {
                header: 'Doctor',
                accessorKey: 'doctor',
                cell: ({ row }) => (
                    <TableDoctorCell doctor={row.original.doctor} fallback={row.original.doctor?.user?.last_name} />
                ),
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
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View details',
                                href: route('appointments.show', row.original.appointment_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    return (
        <AuthenticatedLayout
            headerTitle={`Welcome back, ${auth.user.first_name}`}
            headerDescription={`Your health portal. You have ${stats.my_appointments?.length || 0} upcoming visits scheduled.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Patient Dashboard" />

            <UnifiedToolbar
                actions={[
                    ...(recentActivity || []).map((activity, i) => ({
                        label: activity.subtitle || activity.btnText || 'Medical report',
                        icon: activity.icon || 'file-medical',
                        href: activity.url,
                        color: i === 0 ? 'primary' : 'gray',
                    })),
                    {
                        label: 'Book visit',
                        icon: 'calendar-plus',
                        href: route('appointments.create'),
                    },
                ]}
            />

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <DashboardPanel
                    title="Billing overview"
                    icon="file-invoice-dollar"
                    className="self-start"
                    bodyClassName="p-4"
                >
                    <div className="mb-3 rounded-xl bg-tint px-4 py-5 text-center">
                        <div className="text-xs font-medium text-muted">Total outstanding</div>
                        <div className="mt-1 text-2xl font-semibold text-ink">
                            {formatCurrency(stats.dynamic_billing?.actual_cost || 0)}
                        </div>
                    </div>
                    <FactList
                        variant="compact"
                        items={[
                            { label: 'Unpaid invoices', value: stats.dynamic_billing?.pending_invoices_count || 0 },
                            {
                                label: 'Estimated total',
                                value: formatCurrency(stats.dynamic_billing?.recommended_cost || 0),
                            },
                        ]}
                    />
                    <Link href={route('invoices.index')} className={`${BUTTON_BLOCK} mt-4`}>
                        Review all billing
                    </Link>
                </DashboardPanel>

                <DashboardPanel
                    title="My appointments"
                    icon="calendar-check"
                    className="xl:col-span-2"
                    actions={
                        <Link href={route('appointments.index')} className={BUTTON_SM}>
                            View history
                        </Link>
                    }
                >
                    <DashboardTable
                        columns={appointmentColumns}
                        data={stats.my_appointments || []}
                        emptyMessage="You have no upcoming appointments scheduled."
                    />
                </DashboardPanel>
            </div>
        </AuthenticatedLayout>
    );
}

Patient.layout = AuthenticatedLayout.persistent;
