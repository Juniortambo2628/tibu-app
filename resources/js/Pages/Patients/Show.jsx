import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import FactList from '@/Ui/FactList';
import MetaGrid from '@/Ui/MetaGrid';
import Note from '@/Ui/Note';
import { Head, Link, useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import StatusBadge from '@/Ui/StatusBadge';
import UserAvatar from '@/Ui/UserAvatar';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardPanel from '@/Ui/DashboardPanel';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatCardGrid from '@/Ui/StatCardGrid';
import TableActions from '@/Ui/TableActions';
import PriorityBadge from '@/Ui/PriorityBadge';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { RefBadge, TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import { formatDateTime, formatDateOnly } from '@/Utils/dateUtils';
import Tag from '@/Ui/Tag';
import { formatLabel } from '@/Utils/formatUtils';
import VoidDialog from '@/Ui/VoidDialog';
import { BUTTON_BLOCK, BUTTON_SM } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

/** The small heading over a group of details. */
const EYEBROW = 'mb-2 text-xs font-semibold text-muted';

export default function Show({ patient, clinical_summary, auth }) {
    const isReceptionist = auth.user.role === 'receptionist';
    const canViewClinical = ['doctor', 'admin', 'nurse'].includes(auth.user.role);

    const appointments = patient.appointments || [];
    const consultations = patient.consultations || [];
    const prescriptions = patient.prescriptions || [];
    const vitals = patient.vitals || [];
    const latestVital = vitals[0];

    const [voidingVital, setVoidingVital] = useState(null);
    const {
        data: voidData,
        setData: setVoidData,
        delete: destroyVital,
        processing: voidProcessing,
        reset: resetVoid,
    } = useForm({
        void_reason: '',
    });

    const age = patient.age ?? '—';
    const dob = patient.date_of_birth || patient.user?.date_of_birth;

    const statItems = [
        {
            label: 'Age',
            value: age !== '—' ? `${age} years` : '—',
            icon: 'birthday-cake',
            color: 'pink',
            sub: dob ? formatDateOnly(dob) : undefined,
        },
        {
            label: 'Scheduled visits',
            value: appointments.length,
            icon: 'calendar-check',
            color: 'teal',
            sub: appointments.filter((a) => ['scheduled', 'confirmed', 'arrived'].includes(a.status)).length
                ? `${appointments.filter((a) => ['scheduled', 'confirmed', 'arrived'].includes(a.status)).length} upcoming`
                : undefined,
        },
        {
            label: 'Consultations',
            value: canViewClinical ? consultations.length : '—',
            icon: 'stethoscope',
            color: 'info',
        },
        {
            label: 'Vitals on file',
            value: vitals.length,
            icon: 'heartbeat',
            color: 'warning',
            sub: latestVital?.blood_pressure ? `Latest BP ${latestVital.blood_pressure}` : undefined,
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
                header: 'Physician',
                id: 'doctor',
                cell: ({ row }) => (
                    <TableCellPrimary>Dr. {row.original.doctor?.user?.last_name || 'Staff'}</TableCellPrimary>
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
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const appointmentColumns = useMemo(
        () => [
            {
                header: 'Visit',
                accessorKey: 'appointment_id',
                cell: ({ row }) => <RefBadge variant="pink">APT-{row.original.appointment_id}</RefBadge>,
            },
            {
                header: 'Schedule',
                id: 'schedule',
                cell: ({ row }) => (
                    <TableCellStack primary={row.original.appointment_date} secondary={row.original.appointment_time} />
                ),
            },
            {
                header: 'Provider',
                id: 'doctor',
                cell: ({ row }) => (
                    <TableCellPrimary>Dr. {row.original.doctor?.user?.last_name || 'Staff'}</TableCellPrimary>
                ),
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
                            {
                                icon: 'eye',
                                label: 'View appointment',
                                href: route('appointments.show', row.original.appointment_id),
                            },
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
                cell: ({ row }) => (
                    <RefBadge variant="info">
                        {row.original.prescription_number || `RX-${row.original.prescription_id}`}
                    </RefBadge>
                ),
            },
            {
                header: 'Date',
                accessorKey: 'prescription_date',
                cell: ({ row }) => <TableCellPrimary>{row.original.prescription_date}</TableCellPrimary>,
            },
            {
                header: 'Medications',
                accessorKey: 'items',
                cell: ({ row }) => {
                    const items = row.original.items || [];
                    return (
                        <TableCellPrimary className="max-w-[400px] truncate">
                            {items.map((i) => i.medication?.medication_name || i.medicine_name || 'Item').join(' · ') ||
                                '—'}
                        </TableCellPrimary>
                    );
                },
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
                            {
                                icon: 'eye',
                                label: 'View prescription',
                                href: route('prescriptions.show', row.original.prescription_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const vitalColumns = useMemo(
        () => [
            {
                header: 'Recorded',
                accessorKey: 'measured_at',
                cell: ({ row }) => <TableCellPrimary>{formatDateTime(row.original.measured_at)}</TableCellPrimary>,
            },
            {
                header: 'Blood pressure',
                accessorKey: 'blood_pressure',
                cell: ({ row }) => <TableCellPrimary>{row.original.blood_pressure || '—'}</TableCellPrimary>,
            },
            {
                header: 'Vitals',
                id: 'vitals',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={
                            [
                                row.original.temperature && `${row.original.temperature}°C`,
                                row.original.heart_rate && `${row.original.heart_rate} bpm`,
                            ]
                                .filter(Boolean)
                                .join(' · ') || '—'
                        }
                        secondary={[
                            row.original.respiratory_rate && `RR ${row.original.respiratory_rate}`,
                            row.original.oxygen_saturation && `SpO₂ ${row.original.oxygen_saturation}%`,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    />
                ),
            },
            {
                header: 'Priority',
                accessorKey: 'priority',
                cell: ({ row }) => <PriorityBadge priority={row.original.priority || 'normal'} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'edit',
                                label: 'Edit vitals',
                                href: route('vitals.edit', row.original.vital_id),
                            },
                            {
                                icon: 'ban',
                                label: 'Void record',
                                color: 'danger',
                                onClick: () => setVoidingVital(row.original),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const clinicalFields = clinical_summary
        ? [
              { title: 'Past medical history', value: clinical_summary.past_medical_history },
              { title: 'Surgical history', value: clinical_summary.surgical_history },
              { title: 'Family history', value: clinical_summary.family_history },
              { title: 'Social history', value: clinical_summary.social_history },
              { title: 'Gynecological history', value: clinical_summary.gynecological_history },
              { title: 'Obstetric history', value: clinical_summary.obstetric_history },
              { title: 'Parity', value: clinical_summary.parity },
              { title: 'Current pregnancy', value: clinical_summary.current_pregnancy },
          ].filter((f) => f.value)
        : [];

    return (
        <AuthenticatedLayout
            headerTitle="Patient record"
            breadcrumbs={[
                { label: 'Patients', url: route('patients.index') },
                { label: `PAT-${patient.patient_id}`, active: true },
            ]}
        >
            <Head title={`Patient: ${patient.user?.first_name || 'profile'}`} />

            <StatCardGrid items={statItems} cols={4} />

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5 2xl:grid-cols-3">
                <div className="grid gap-4 xl:col-span-2 2xl:col-span-1">
                    <DashboardPanel title="Patient profile" icon="user-injured" bodyClassName="p-4">
                        <div className="mb-4 flex flex-col items-center text-center">
                            <UserAvatar user={patient.user} size="xl" className="mb-3" />
                            <h2 className="text-lg font-semibold text-ink">
                                {patient.user?.first_name} {patient.user?.last_name}
                            </h2>
                            <PatientIdLabel id={patient.patient_id} variant="pat-id" />
                            {patient.patient_number && (
                                <div className="text-xs text-muted">Ref: {patient.patient_number}</div>
                            )}
                            <div className="mt-3 flex flex-wrap justify-center gap-2">
                                {patient.gender && <Tag tone="brand">{formatLabel(patient.gender)}</Tag>}
                                {patient.blood_group && <Tag tone="danger">{patient.blood_group}</Tag>}
                                {patient.marital_status && (
                                    <Tag tone="neutral">{formatLabel(patient.marital_status)}</Tag>
                                )}
                            </div>
                        </div>

                        <MetaGrid
                            className="mb-4"
                            items={[
                                ['Phone', patient.user?.phone || '—'],
                                ['Email', patient.user?.email || '—'],
                                ['Date of birth', dob ? formatDateOnly(dob) : '—'],
                                ['Registered', formatDateOnly(patient.created_at)],
                            ]}
                        />

                        {(patient.address || patient.user?.address) && (
                            <Note title="Address" className="mb-4">
                                {patient.address || patient.user?.address}
                            </Note>
                        )}

                        <div className="grid gap-2">
                            <Link href={route('patients.edit', patient.patient_id)} className={BUTTON_BLOCK}>
                                Edit patient profile
                            </Link>
                            {canViewClinical && (
                                <Link
                                    href={route('patients.shared-records', patient.patient_id)}
                                    className={BUTTON_BLOCK}
                                >
                                    <Icon name="hospital-user" />
                                    Records from other facilities
                                </Link>
                            )}
                        </div>
                    </DashboardPanel>

                    <DashboardPanel title="Emergency contact" icon="user-shield" bodyClassName="p-4">
                        <FactList
                            variant="compact"
                            showEmpty
                            items={[
                                { label: 'Next of kin', value: patient.emergency_name, fallback: 'Not specified' },
                                { label: 'Phone', value: patient.emergency_contact },
                            ]}
                        />
                    </DashboardPanel>

                    {(patient.insurance_provider || patient.insurance_id) && (
                        <DashboardPanel title="Insurance" icon="shield-alt" bodyClassName="p-4">
                            <FactList
                                variant="compact"
                                showEmpty
                                items={[
                                    { label: 'Provider', value: patient.insurance_provider },
                                    { label: 'Member ID', value: patient.insurance_id },
                                ]}
                            />
                        </DashboardPanel>
                    )}

                    {canViewClinical && (patient.allergies || patient.chronic_diseases) && (
                        <DashboardPanel
                            title="Clinical alerts"
                            icon="exclamation-triangle"
                            bodyClassName="grid gap-3 p-4"
                        >
                            {patient.allergies && (
                                <Note title="Allergies" alert>
                                    {patient.allergies}
                                </Note>
                            )}
                            {patient.chronic_diseases && (
                                <Note title="Chronic conditions">{patient.chronic_diseases}</Note>
                            )}
                        </DashboardPanel>
                    )}
                </div>

                <div className="grid gap-4 xl:col-span-3 2xl:col-span-2">
                    <DashboardPanel title="Demographics and biometrics" icon="id-card" bodyClassName="p-4">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            <section>
                                <h3 className={EYEBROW}>Physical profile</h3>
                                <MetaGrid
                                    items={[
                                        ['Height', patient.height ? `${patient.height} cm` : '—'],
                                        ['Weight', patient.weight ? `${patient.weight} kg` : '—'],
                                        ['Occupation', patient.occupation || '—'],
                                        ['Prescriptions', canViewClinical ? prescriptions.length : 'Restricted'],
                                    ]}
                                />
                            </section>
                            <section>
                                <h3 className={EYEBROW}>Latest vitals</h3>
                                {latestVital ? (
                                    <MetaGrid
                                        items={[
                                            ['Blood pressure', latestVital.blood_pressure || '—'],
                                            [
                                                'Temperature',
                                                latestVital.temperature ? `${latestVital.temperature}°C` : '—',
                                            ],
                                            ['Pulse', latestVital.heart_rate ? `${latestVital.heart_rate} bpm` : '—'],
                                            [
                                                'SpO₂',
                                                latestVital.oxygen_saturation
                                                    ? `${latestVital.oxygen_saturation}%`
                                                    : '—',
                                            ],
                                        ]}
                                    />
                                ) : (
                                    <p className="rounded-xl bg-tint p-3 text-sm text-muted">No vitals recorded yet.</p>
                                )}
                            </section>
                        </div>
                    </DashboardPanel>

                    {canViewClinical && clinicalFields.length > 0 && (
                        <DashboardPanel
                            title="Clinical background"
                            icon="notes-medical"
                            description={
                                clinical_summary?.consultation_date
                                    ? `From the consultation on ${formatDateTime(clinical_summary.consultation_date)}`
                                    : undefined
                            }
                            bodyClassName="p-4"
                            actions={
                                clinical_summary?.consultation_id && (
                                    <Link
                                        href={route('consultations.show', clinical_summary.consultation_id)}
                                        className={BUTTON_SM}
                                    >
                                        View the consultation
                                    </Link>
                                )
                            }
                        >
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                {clinicalFields.map((field) => (
                                    <Note key={field.title} title={field.title}>
                                        {typeof field.value === 'object'
                                            ? JSON.stringify(field.value, null, 2)
                                            : field.value}
                                    </Note>
                                ))}
                            </div>
                        </DashboardPanel>
                    )}

                    <RegistryTablePanel
                        title="Appointments"
                        icon="calendar-alt"
                        columns={appointmentColumns}
                        data={appointments}
                        emptyMessage="No appointments recorded for this patient."
                        idField="appointment_id"
                    />

                    {canViewClinical && (
                        <RegistryTablePanel
                            title="Consultations"
                            icon="stethoscope"
                            columns={consultationColumns}
                            data={consultations}
                            emptyMessage="No consultations on file."
                            idField="consultation_id"
                        />
                    )}

                    {canViewClinical && vitals.length > 0 && (
                        <RegistryTablePanel
                            title="Vitals history"
                            icon="heartbeat"
                            columns={vitalColumns}
                            data={vitals}
                            emptyMessage="No vitals recorded."
                            idField="vital_id"
                        />
                    )}

                    {canViewClinical && prescriptions.length > 0 && (
                        <RegistryTablePanel
                            title="Prescriptions"
                            icon="pills"
                            columns={prescriptionColumns}
                            data={prescriptions}
                            emptyMessage="No prescriptions issued."
                            idField="prescription_id"
                        />
                    )}

                    {isReceptionist && (
                        <DashboardPanel title="Clinical records" icon="lock" bodyClassName="p-4">
                            <p className="text-sm text-muted">
                                Consultations, vitals and prescriptions are for clinical staff only. Appointments and
                                the profile are in the toolbar below.
                            </p>
                        </DashboardPanel>
                    )}
                </div>
            </div>

            <UnifiedToolbar
                actions={[
                    ['doctor', 'nurse', 'admin'].includes(auth.user.role) && {
                        label: 'Record vitals',
                        icon: 'heartbeat',
                        href: route('vitals.create', { patient_id: patient.patient_id }),
                    },
                    ['doctor', 'nurse', 'admin', 'lab_technician'].includes(auth.user.role) && {
                        label: 'New consultation',
                        icon: 'stethoscope',
                        href: route('consultations.create', { patient_id: patient.patient_id }),
                    },
                    ['admin', 'doctor'].includes(auth.user.role) && {
                        label: 'New prescription',
                        icon: 'prescription',
                        href: route('prescriptions.create', { patient_id: patient.patient_id }),
                    },
                    {
                        label: 'Schedule visit',
                        icon: 'calendar-plus',
                        href: route('appointments.create', { patient_id: patient.patient_id }),
                        color: 'pink',
                    },
                    {
                        label: 'Edit profile',
                        icon: 'user-edit',
                        href: route('patients.edit', patient.patient_id),
                        color: 'gray',
                    },
                    auth.user.role === 'admin' && {
                        label: 'Who opened this',
                        icon: 'history',
                        href: route('admin.audit-log.index', { patient_id: patient.patient_id }),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />

            <VoidDialog
                show={!!voidingVital}
                title="Void this vitals record?"
                subtitle={
                    voidingVital
                        ? `Recorded on ${formatDateTime(voidingVital.measured_at)}. It stays in the audit trail.`
                        : undefined
                }
                reason={voidData.void_reason}
                onReasonChange={(value) => setVoidData('void_reason', value)}
                placeholder="e.g. duplicate entry, incorrect values"
                confirmLabel="Void record"
                processing={voidProcessing}
                onConfirm={() =>
                    destroyVital(route('vitals.destroy', voidingVital.vital_id), {
                        preserveScroll: true,
                        onSuccess: () => {
                            setVoidingVital(null);
                            resetVoid();
                        },
                    })
                }
                onClose={() => {
                    setVoidingVital(null);
                    resetVoid();
                }}
            />
        </AuthenticatedLayout>
    );
}

Show.layout = AuthenticatedLayout.persistent;
