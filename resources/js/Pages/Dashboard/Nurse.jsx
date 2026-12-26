import DashboardTable from '@/Ui/DashboardTable';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary } from '@/Ui/TableCells';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import QuickActionCard from '@/Ui/QuickActionCard';
import DashboardPanel from '@/Ui/DashboardPanel';
import PatientTableCell from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { useMemo, useState, useEffect, useRef } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import { facilityUrl } from '@/Utils/facilityUrl';
import useConfirmAction from '@/Hooks/useConfirmAction';

export default function Nurse({ auth, stats }) {
    const confirmAction = useConfirmAction();
    const [isEmergencyModalOpen, setIsEmergencyModalOpen] = useState(false);

    const handleCheckIn = async (appointment) => {
        if (
            await confirmAction(`Mark ${appointment.patient.user.first_name} as ARRIVED and proceed to record vitals?`)
        ) {
            router.post(
                route('appointments.check-in', appointment.appointment_id),
                {},
                {
                    onSuccess: () => {
                        router.get(route('consultations.create'), {
                            patient_id: appointment.patient_id,
                            appointment_id: appointment.appointment_id,
                        });
                    },
                },
            );
        }
    };

    const handleEmergencyTriage = (patientId) => {
        if (patientId) {
            router.get(route('consultations.create'), {
                patient_id: patientId,
                priority: 'emergency',
                is_walk_in: 1,
            });
        }
    };

    const pollingRef = useRef(null);

    useEffect(() => {
        pollingRef.current = setInterval(() => {
            router.reload({ only: ['stats'], preserveState: true, preserveScroll: true });
        }, 30000);
        return () => clearInterval(pollingRef.current);
    }, []);

    const columns = useMemo(
        () => [
            {
                header: 'Time',
                accessorKey: 'appointment_time',
                cell: ({ row }) => <TableCellPrimary>{row.original.appointment_time}</TableCellPrimary>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Doctor',
                accessorKey: 'doctor',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">Dr. {row.original.doctor.user.last_name}</TableCellPrimary>
                ),
            },
            {
                header: 'Action',
                id: 'actions',
                cell: ({ row }) => {
                    if (row.original.status === 'vitals_recorded') {
                        return <StatusBadge status="vitals_recorded" />;
                    }
                    return (
                        <TableActions
                            actions={[
                                {
                                    icon: row.original.status === 'arrived' ? 'heartbeat' : 'door-open',
                                    label: row.original.status === 'arrived' ? 'Record vitals' : 'Check in',
                                    onClick: () => handleCheckIn(row.original),
                                    color: row.original.status === 'arrived' ? 'success' : 'info',
                                },
                            ]}
                        />
                    );
                },
            },
        ],
        [],
    );

    const statItems = [
        { label: 'Checked-in today', value: stats.checked_in_patients || 0, icon: 'user-check', color: 'info' },
        { label: 'Triage queue', value: stats.triage_queue || 0, icon: 'stethoscope', color: 'primary' },
    ];

    const quickActions = [
        {
            label: 'Register patient',
            sub: 'New registry intake',
            icon: 'user-plus',
            color: 'primary',
            url: route('patients.create'),
        },
        {
            label: 'Emergency triage',
            sub: 'Immediate assessment',
            icon: 'notes-medical',
            color: 'danger',
            onClick: () => setIsEmergencyModalOpen(true),
        },
        {
            label: 'View schedule',
            sub: "Today's appointments",
            icon: 'calendar-alt',
            color: 'info',
            url: route('appointments.index'),
        },
    ];

    return (
        <AuthenticatedLayout
            headerTitle={`Care hub — ${auth.user.first_name}`}
            headerDescription={`Triage and patient intake. ${stats.triage_queue || 0} patients are in the triage queue.`}
            breadcrumbs={[{ label: 'Dashboard', active: true }]}
        >
            <Head title="Nurse Dashboard" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Emergency triage',
                        icon: 'notes-medical',
                        onClick: () => setIsEmergencyModalOpen(true),
                        color: 'danger',
                    },
                    {
                        label: 'Register walk-in',
                        icon: 'user-plus',
                        href: route('patients.create'),
                    },
                ]}
            />

            <StatCardGrid items={statItems} cols={2} />

            <div className="grid gap-4 lg:grid-cols-3">
                <DashboardPanel
                    title="Daily triage queue"
                    icon="clock"
                    className="lg:col-span-2"
                    actions={
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            <span
                                className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600"
                                aria-hidden="true"
                            ></span>
                            Live
                        </span>
                    }
                >
                    <DashboardTable
                        columns={columns}
                        data={stats.upcoming_appointments || []}
                        emptyMessage="No pending appointments in queue."
                    />
                </DashboardPanel>

                <DashboardPanel
                    title="Nursing quick actions"
                    icon="bolt"
                    className="self-start"
                    bodyClassName="grid gap-2 p-4"
                >
                    {quickActions.map((a, i) => (
                        <QuickActionCard key={i} {...a} />
                    ))}
                </DashboardPanel>
            </div>

            <Modal show={isEmergencyModalOpen} onClose={() => setIsEmergencyModalOpen(false)} maxWidth="md">
                <ModalHeader
                    title="Emergency triage"
                    subtitle="Choose a patient to start an emergency consultation straight away, ahead of the queue."
                    icon="truck-medical"
                    onClose={() => setIsEmergencyModalOpen(false)}
                />
                <ModalBody>
                    <FormField label="Patient" hint="Search by name or patient ID." className="">
                        <DashboardSelect
                            asyncUrl={facilityUrl('/patients/search')}
                            placeholder="Start typing a name or ID"
                            onChange={(val) => handleEmergencyTriage(val)}
                        />
                    </FormField>
                </ModalBody>
                <ModalFooter>
                    <FormActions submitLabel={null} onCancel={() => setIsEmergencyModalOpen(false)} />
                </ModalFooter>
            </Modal>
        </AuthenticatedLayout>
    );
}

Nurse.layout = AuthenticatedLayout.persistent;
