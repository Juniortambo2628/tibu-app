import DashboardTable from '@/Ui/DashboardTable';
import TableActions from '@/Ui/TableActions';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import DashboardPanel from '@/Ui/DashboardPanel';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { BUTTON_SM } from '@/Ui/Buttons';
import { useMemo } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link } from '@inertiajs/react';
import { formatDateOnly } from '@/Utils/dateUtils';

export default function Pharmacist({ auth, stats }) {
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
                header: 'Prescribing physician',
                accessorKey: 'doctor',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={`Dr. ${row.original.doctor?.user?.first_name || row.original.doctor?.first_name || ''} ${row.original.doctor?.user?.last_name || row.original.doctor?.last_name || ''}`.trim()}
                    />
                ),
            },
            {
                header: 'Prescription date',
                accessorKey: 'prescription_date',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">
                        {formatDateOnly(row.original.prescription_date)}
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
                                icon: 'prescription-bottle',
                                label: 'Dispense meds',
                                href: route('prescriptions.show', row.original.prescription_id),
                                color: 'success',
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const statItems = [
        {
            label: 'Pending dispensing',
            value: stats.pending_prescriptions || 0,
            icon: 'prescription',
            color: 'warning',
        },
        { label: 'Dispensed today', value: stats.dispensed_today || 0, icon: 'check-circle', color: 'success' },
        { label: 'Low stock', value: stats.low_stock || 0, icon: 'exclamation-triangle', color: 'danger' },
    ];

    return (
        <AuthenticatedLayout
            headerTitle={`Dispensing station — ${auth.user.first_name}`}
            headerDescription={`Prescriptions and inventory. ${stats.pending_prescriptions || 0} orders are waiting to be dispensed.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Pharmacy Dashboard" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Inventory',
                        icon: 'boxes',
                        href: route('pharmacy.inventory'),
                        color: 'gray',
                    },
                    {
                        label: 'Medicine registry',
                        icon: 'pills',
                        href: route('pharmacy.medicines'),
                    },
                ]}
            />

            <StatCardGrid items={statItems} cols={3} />

            <DashboardPanel
                title="Active prescription queue"
                icon="history"
                actions={
                    <Link href={route('prescriptions.index')} className={BUTTON_SM}>
                        Full registry
                    </Link>
                }
            >
                <DashboardTable
                    columns={columns}
                    data={stats.recent_prescriptions || []}
                    emptyMessage="No pending prescriptions in the queue."
                />
            </DashboardPanel>
        </AuthenticatedLayout>
    );
}

Pharmacist.layout = AuthenticatedLayout.persistent;
