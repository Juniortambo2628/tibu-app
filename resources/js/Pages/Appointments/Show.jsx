import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import FactList from '@/Ui/FactList';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, Link, router } from '@inertiajs/react';
import { useMemo } from 'react';
import UserAvatar from '@/Ui/UserAvatar';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardPanel from '@/Ui/DashboardPanel';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatCardGrid from '@/Ui/StatCardGrid';
import TableActions from '@/Ui/TableActions';
import PriorityBadge from '@/Ui/PriorityBadge';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { RefBadge, TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import { formatDateTime } from '@/Utils/dateUtils';
import { useFacility, formatKes } from '@/Utils/useFacility';
import useConfirmAction from '@/Hooks/useConfirmAction';
import Tag from '@/Ui/Tag';
import { cx } from '@/Ui/tones';
import { BUTTON_BLOCK } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';
import CallPanel from './Partials/CallPanel';

const formatTime = (value) => {
    if (!value) return '—';
    const str = value.toString();
    return str.length >= 5 ? str.slice(0, 5) : str;
};

export default function Show({ appointment, call, auth }) {
    const confirmAction = useConfirmAction();
    const facility = useFacility();
    const isPatient = auth.user.role === 'patient';
    const isReceptionist = auth.user.role === 'receptionist';
    const paid = appointment.status === 'confirmed';
    const canViewClinical = !isReceptionist;

    const patient = appointment.patient;
    const doctor = appointment.doctor;
    const consultations = appointment.consultations || [];
    const labRequests = appointment.lab_test_requests || [];
    const prescriptions = appointment.prescriptions || [];

    const prescriptionRows = useMemo(
        () =>
            prescriptions.flatMap((rx) =>
                (rx.items || []).map((item) => ({
                    ...item,
                    prescription_id: rx.prescription_id,
                    prescription_status: rx.status,
                    prescription_date: rx.prescription_date,
                })),
            ),
        [prescriptions],
    );

    const updateStatus = async (status) => {
        if (await confirmAction(`Change visit status to "${formatLabel(status)}"?`)) {
            router.patch(
                route('appointments.update', appointment.appointment_id),
                { status },
                {
                    preserveScroll: true,
                },
            );
        }
    };

    const checkIn = async () => {
        if (await confirmAction('Confirm patient arrival for this visit?')) {
            router.post(
                route('appointments.check-in', appointment.appointment_id),
                {},
                {
                    preserveScroll: true,
                },
            );
        }
    };

    const confirmTelehealthPayment = async () => {
        if (
            await confirmAction(
                'Confirm payment received? This will generate the meeting link and send it to the patient.',
            )
        ) {
            router.post(
                route('appointments.confirm-telehealth-payment', appointment.appointment_id),
                {},
                {
                    preserveScroll: true,
                },
            );
        }
    };

    const statItems = [
        {
            label: 'Visit date',
            value: appointment.appointment_date || '—',
            icon: 'calendar-day',
            color: 'pink',
        },
        {
            label: 'Scheduled time',
            value: appointment.end_time
                ? `${formatTime(appointment.appointment_time)} – ${formatTime(appointment.end_time)}`
                : formatTime(appointment.appointment_time),
            icon: 'clock',
            color: 'teal',
        },
        {
            label: 'Visit type',
            value: formatLabel(appointment.appointment_type),
            icon: 'tag',
            color: 'info',
        },
        {
            label: 'Visit status',
            value: formatLabel(appointment.status),
            icon: 'info-circle',
            color:
                appointment.status === 'completed'
                    ? 'success'
                    : appointment.status === 'cancelled'
                      ? 'danger'
                      : 'warning',
            sub: `${consultations.length} consultation${consultations.length === 1 ? '' : 's'}`,
        },
    ];

    const consultationColumns = useMemo(
        () => [
            {
                header: 'Record',
                accessorKey: 'consultation_id',
                cell: ({ row }) => <RefBadge variant="info">CON-{row.original.consultation_id}</RefBadge>,
            },
            {
                header: 'Date',
                accessorKey: 'consultation_date',
                cell: ({ row }) => (
                    <TableCellPrimary>{formatDateTime(row.original.consultation_date)}</TableCellPrimary>
                ),
            },
            {
                header: 'Diagnosis',
                accessorKey: 'diagnosis',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.diagnosis || 'General assessment'}
                        secondary={row.original.chief_complaint}
                    />
                ),
            },
            {
                header: 'Status',
                accessorKey: 'consultation_status',
                cell: ({ row }) => <StatusBadge status={row.original.consultation_status || 'in_progress'} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View consultation',
                                href: route('consultations.show', row.original.consultation_id),
                            },
                            {
                                icon: 'edit',
                                label: 'Edit record',
                                href: route('consultations.edit', row.original.consultation_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const labColumns = useMemo(
        () => [
            {
                header: 'Request',
                accessorKey: 'request_id',
                cell: ({ row }) => <RefBadge variant="info">LAB-{row.original.request_id}</RefBadge>,
            },
            {
                header: 'Test',
                id: 'test',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.test_type?.test_name || 'Lab test'}
                        secondary={row.original.test_type?.category}
                    />
                ),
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
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            { icon: 'eye', label: 'View request', href: route('lab.show', row.original.request_id) },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const prescriptionColumns = useMemo(
        () => [
            {
                header: 'Prescription',
                accessorKey: 'prescription_id',
                cell: ({ row }) => <RefBadge variant="info">RX-{row.original.prescription_id}</RefBadge>,
            },
            {
                header: 'Medication',
                id: 'medication',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.medication?.medication_name || row.original.medicine_name || 'Medication'}
                        secondary={[row.original.medication?.strength, row.original.dosage].filter(Boolean).join(' · ')}
                    />
                ),
            },
            {
                header: 'Regimen',
                id: 'regimen',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">
                        {[row.original.frequency, row.original.duration].filter(Boolean).join(' · ') || '—'}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Status',
                accessorKey: 'prescription_status',
                cell: ({ row }) => <StatusBadge status={row.original.prescription_status || 'pending'} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View prescription',
                                onClick: () => router.visit(route('prescriptions.show', row.original.prescription_id)),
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
            headerTitle="Visit record"
            breadcrumbs={[
                { label: 'Appointments', url: route('appointments.index') },
                { label: `APT-${appointment.appointment_id}`, active: true },
            ]}
        >
            <Head title={`Appointment APT-${appointment.appointment_id}`} />

            <StatCardGrid items={statItems} cols={4} />

            <div className="grid grid-cols-1 gap-4 pb-6 xl:grid-cols-3">
                {/* Patient & provider */}
                <div className="space-y-4">
                    <DashboardPanel title="Patient" icon="user-injured" bodyClassName="p-4">
                        <div className="mb-4 flex flex-col items-center text-center">
                            <UserAvatar user={patient?.user} size="xl" className="mb-3" />
                            <h2 className="text-lg font-semibold text-ink">
                                {patient?.user?.first_name} {patient?.user?.last_name}
                            </h2>
                            <PatientIdLabel
                                id={appointment.patient_id}
                                variant="pat-id"
                                className="mb-3 text-xs text-muted"
                            />
                            <StatusBadge status={appointment.status} />
                        </div>

                        <FactList
                            variant="compact"
                            showEmpty
                            className="mb-4"
                            items={[
                                { label: 'Phone', value: patient?.user?.phone },
                                { label: 'Email', value: patient?.user?.email },
                            ]}
                        />

                        {(patient?.blood_group || patient?.gender) && (
                            <div className="mb-4 flex flex-wrap gap-2">
                                {patient?.gender && <Tag tone="brand">{patient.gender}</Tag>}
                                {patient?.blood_group && <Tag tone="danger">{patient.blood_group}</Tag>}
                            </div>
                        )}

                        <Link href={route('patients.show', appointment.patient_id)} className={BUTTON_BLOCK}>
                            View patient profile
                        </Link>
                    </DashboardPanel>

                    <DashboardPanel title="Assigned provider" icon="user-md" bodyClassName="p-4">
                        <FactList
                            variant="compact"
                            showEmpty
                            items={[
                                {
                                    label: 'Physician',
                                    value: (
                                        <>
                                            Dr. {doctor?.user?.first_name} {doctor?.user?.last_name}
                                        </>
                                    ),
                                },
                                {
                                    label: 'Specialization',
                                    value: doctor?.specialization,
                                    fallback: 'General practice',
                                },
                                { label: 'Department', value: doctor?.department_name || doctor?.department },
                            ]}
                        />
                    </DashboardPanel>
                </div>

                {/* The visit */}
                <div className="space-y-4 xl:col-span-2">
                    <DashboardPanel title="Visit summary" icon="clipboard-list" bodyClassName="p-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <section>
                                <h3 className="mb-2 text-xs font-semibold text-muted">Reason for visit</h3>
                                <p className="rounded-xl border-l-4 border-accent bg-accent/5 p-3 text-sm text-body">
                                    {appointment.reason || 'Routine visit — no specific reason recorded.'}
                                </p>
                            </section>
                            <section>
                                <h3 className="mb-2 text-xs font-semibold text-muted">Triage & internal notes</h3>
                                <p className="rounded-xl bg-tint p-3 text-sm text-body">
                                    {appointment.notes || 'No triage or internal notes recorded.'}
                                </p>
                            </section>
                        </div>

                        {appointment.appointment_type === 'telehealth' && (
                            <div
                                role="status"
                                className={cx(
                                    'mt-4 flex items-center gap-3 rounded-xl px-4 py-3 text-sm',
                                    paid ? 'bg-emerald-50 text-emerald-900' : 'bg-sky-50 text-sky-900',
                                )}
                            >
                                <Icon name="video" className="text-lg" />
                                <div>
                                    <strong className="block font-semibold">Telehealth appointment</strong>
                                    {paid ? (
                                        <span>Payment confirmed. The meeting link has been sent to the patient.</span>
                                    ) : appointment.telehealth_payment_submitted_at ? (
                                        <span>
                                            The patient sent M-Pesa code{' '}
                                            <strong>{appointment.telehealth_payment_reference}</strong>
                                            {!isPatient && ' — check it, then choose “Confirm payment”'}.
                                            {!isPatient && appointment.has_telehealth_receipt && (
                                                <>
                                                    {' '}
                                                    <a
                                                        href={route(
                                                            'appointments.telehealth-receipt',
                                                            appointment.appointment_id,
                                                        )}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="font-semibold underline"
                                                    >
                                                        View the receipt
                                                    </a>
                                                </>
                                            )}
                                        </span>
                                    ) : (
                                        <span>
                                            Waiting for payment. Once{' '}
                                            {formatKes(
                                                appointment.telehealth_payment_amount || facility.telehealth_fee,
                                            )}{' '}
                                            {facility.mpesa_till_number
                                                ? `is paid to till ${facility.mpesa_till_number}`
                                                : 'is paid'}
                                            , choose “Confirm payment” to send the meeting link.
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}

                        {call && <CallPanel appointmentId={appointment.appointment_id} call={call} />}

                        <dl className="mt-4 grid grid-cols-2 gap-3 2xl:grid-cols-4">
                            {[
                                ['Booked on', formatDateTime(appointment.created_at)],
                                ['Last updated', formatDateTime(appointment.updated_at)],
                                ['Lab requests', labRequests.length],
                                ['Prescriptions', prescriptions.length],
                            ].map(([label, value]) => (
                                <div key={label} className="rounded-xl border border-tone-100 px-3 py-2">
                                    <dt className="text-xs text-muted">{label}</dt>
                                    <dd className="text-sm font-semibold text-body">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </DashboardPanel>

                    {canViewClinical && (
                        <RegistryTablePanel
                            title="Clinical consultations"
                            icon="stethoscope"
                            columns={consultationColumns}
                            data={consultations}
                            emptyMessage="No consultations linked to this visit yet."
                            idField="consultation_id"
                        />
                    )}

                    {canViewClinical && (
                        <RegistryTablePanel
                            title="Laboratory requests"
                            icon="flask"
                            columns={labColumns}
                            data={labRequests}
                            emptyMessage="No lab tests requested for this visit."
                            idField="request_id"
                        />
                    )}

                    {canViewClinical && (
                        <RegistryTablePanel
                            title="Pharmacy orders"
                            icon="pills"
                            columns={prescriptionColumns}
                            data={prescriptionRows}
                            emptyMessage="No prescriptions issued for this visit."
                            idField="item_id"
                        />
                    )}

                    {isReceptionist && (
                        <DashboardPanel title="Clinical records" icon="lock" bodyClassName="p-4">
                            <p className="text-sm text-muted">
                                Clinical consultations, lab results, and pharmacy orders are restricted to clinical
                                staff. Use check-in and status actions from the toolbar below.
                            </p>
                        </DashboardPanel>
                    )}
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    auth.user.role === 'nurse' && {
                        label: 'Record vitals',
                        icon: 'heartbeat',
                        href: route('consultations.create', {
                            patient_id: appointment.patient_id,
                            appointment_id: appointment.appointment_id,
                        }),
                    },
                    auth.user.role === 'doctor' && {
                        label: 'Start consultation',
                        icon: 'stethoscope',
                        href: route('consultations.create', {
                            patient_id: appointment.patient_id,
                            appointment_id: appointment.appointment_id,
                        }),
                    },
                    ['admin', 'receptionist'].includes(auth.user.role) &&
                        appointment.appointment_type === 'telehealth' &&
                        !['completed', 'cancelled', 'confirmed'].includes(appointment.status) && {
                            label: 'Confirm payment',
                            icon: 'credit-card',
                            onClick: confirmTelehealthPayment,
                            color: 'success',
                        },
                    ['admin', 'doctor'].includes(auth.user.role) && {
                        label: 'New prescription',
                        icon: 'prescription',
                        href: route('prescriptions.create', {
                            patient_id: appointment.patient_id,
                            appointment_id: appointment.appointment_id,
                        }),
                    },
                    ['admin', 'doctor', 'receptionist'].includes(auth.user.role) &&
                        ['scheduled', 'confirmed'].includes(appointment.status) && {
                            label: 'Confirm arrival',
                            icon: 'check-circle',
                            onClick: checkIn,
                            color: 'success',
                        },
                    ['admin', 'doctor', 'receptionist'].includes(auth.user.role) &&
                        ['arrived', 'confirmed'].includes(appointment.status) && {
                            label: 'Mark complete',
                            icon: 'flag-checkered',
                            onClick: () => updateStatus('completed'),
                            color: 'success',
                        },
                    ['admin', 'doctor', 'receptionist'].includes(auth.user.role) &&
                        !['completed', 'cancelled', 'no_show'].includes(appointment.status) && {
                            label: 'Mark no-show',
                            icon: 'user-slash',
                            onClick: () => updateStatus('no_show'),
                            color: 'gray',
                        },
                    ['admin', 'doctor', 'receptionist'].includes(auth.user.role) &&
                        !['completed', 'cancelled'].includes(appointment.status) && {
                            label: 'Cancel visit',
                            icon: 'times-circle',
                            onClick: () => updateStatus('cancelled'),
                            color: 'danger',
                        },
                    {
                        label: 'Back to registry',
                        icon: 'arrow-left',
                        href: route('appointments.index'),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
