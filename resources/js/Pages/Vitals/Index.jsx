import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import PatientTableCell from '@/Ui/PatientTableCell';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import { TableCellPrimary } from '@/Ui/TableCells';

export default function Index({ appointments }) {
    const columns = [
        {
            header: 'Timestamp',
            accessorKey: 'appointment_time',
            cell: (info) => <TableCellPrimary>{info.getValue() || 'Walk-in'}</TableCellPrimary>,
        },
        {
            header: 'Subject Identity',
            id: 'subject_identity',
            cell: ({ row }) => {
                const apt = row.original;
                return <PatientTableCell patient={apt.patient} patientId={apt.patient_id} />;
            },
        },
        {
            header: 'Monitoring State',
            accessorKey: 'status',
            cell: (info) => {
                const status = info.getValue();
                return ['scheduled', 'arrived'].includes(status) ? (
                    <StatusBadge status="pending" />
                ) : (
                    <StatusBadge status="completed" />
                );
            },
        },
        {
            header: 'Action',
            id: 'actions',
            cell: ({ row }) => {
                const apt = row.original;
                if (!['scheduled', 'arrived'].includes(apt.status)) {
                    return null;
                }
                return (
                    <TableActions
                        actions={[
                            {
                                label: 'Record vitals',
                                icon: 'stethoscope',
                                href: route('consultations.create', {
                                    appointment_id: apt.appointment_id,
                                    patient_id: apt.patient_id,
                                }),
                            },
                        ]}
                    />
                );
            },
        },
    ];

    return (
        <AuthenticatedLayout
            headerTitle="Daily Triage Queue"
            breadcrumbs={[
                { label: 'Clinical', active: false },
                { label: 'Vitals', active: true },
            ]}
        >
            <Head title="Vitals & Triage" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Ad hoc vitals',
                        icon: 'plus',
                        href: route('vitals.create'),
                    },
                ]}
            />

            <RegistryTablePanel
                title="Today's triage queue"
                icon="heartbeat"
                columns={columns}
                data={appointments || []}
                emptyMessage="No appointments found for today."
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
