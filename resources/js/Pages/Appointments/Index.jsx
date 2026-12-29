import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import useSelectionState from '@/Hooks/useSelectionState';
import useViewToggle from '@/Hooks/useViewToggle';
import useBulkAction from '@/Hooks/useBulkAction';
import InfoModal from '@/Ui/InfoModal';
import DashboardSearch from '@/Ui/DashboardSearch';
import PaginationFooter from '@/Ui/PaginationFooter';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import TableActions from '@/Ui/TableActions';
import { TableDateTimeCell, TableDoctorCell } from '@/Ui/TableCells';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import GridCardActions from '@/Ui/GridCardActions';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { calculateAge as calculateAgeUtil, toDate } from '@/Utils/dateUtils';
import StatCardGrid from '@/Ui/StatCardGrid';
import EmptyState from '@/Ui/EmptyState';
import FactList from '@/Ui/FactList';
import { CARD } from '@/Ui/DashboardPanel';
import { CHECKBOX } from '@/Ui/DashboardTable';
import { BUTTON, BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The small heading over a group in the quick view. */
const EYEBROW = 'mb-2 text-xs font-semibold text-muted';

/** A scheduled visit whose time has passed. */
const isOverdue = (apt) =>
    apt.status === 'scheduled' && toDate(`${apt.appointment_date}T${apt.appointment_time}`) < new Date();

export default function Index({ appointments, filters, auth, stats }) {
    const { viewMode, handleViewChange } = useViewToggle({ storageKey: 'appointments_view', defaultView: 'list' });
    const [search, setSearch] = useState(filters.search || '');
    const { selectedIds, setSelectedIds, toggleSelection, isSelected } = useSelectionState({
        idField: 'appointment_id',
    });
    const { handleBulkAction } = useBulkAction({
        routeName: 'appointments.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const statItems = useMemo(
        () => [
            {
                label: 'Total Appointments',
                value: stats?.total ?? 0,
                icon: 'calendar-alt',
                color: 'primary',
            },
            {
                label: 'Pending',
                value: stats?.pending ?? 0,
                icon: 'clock',
                color: 'warning',
            },
            {
                label: 'Scheduled',
                value: stats?.scheduled ?? 0,
                icon: 'calendar-check',
                color: 'info',
            },
            {
                label: 'Completed',
                value: stats?.completed ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
        ],
        [stats],
    );

    const [filterData, setFilterData] = useState({
        status: filters.status || '',
        date: filters.date || '',
        doctor_id: filters.doctor_id || '',
        patient_id: filters.patient_id || '',
        quick_filter: filters.quick_filter || '',
    });

    const calculateAge = (dob) => calculateAgeUtil(dob);

    const [modalConfig, setModalConfig] = useState({
        show: false,
        appointment: null,
    });

    const handleAsyncChange = (name, val) => {
        const newData = { ...filterData, [name]: val };
        setFilterData(newData);
        applyFilters(search, newData);
    };

    const handleQuickFilterChange = (val) => {
        const newData = { ...filterData, quick_filter: val || '' };
        setFilterData(newData);
        applyFilters(search, newData);
    };

    const applyFilters = (searchValue, extraFilters = filterData) => {
        router.get(
            route('appointments.index'),
            { search: searchValue, ...extraFilters },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const columns = useMemo(
        () => [
            {
                header: 'Date & Time',
                accessorKey: 'appointment_date',
                cell: ({ row }) => (
                    <TableDateTimeCell
                        date={row.original.appointment_date}
                        time={row.original.appointment_time || 'N/A'}
                    />
                ),
            },
            {
                header: 'Patient',
                accessorKey: 'patient_id',
                cell: ({ row }) => {
                    const dob = row.original.patient?.date_of_birth || row.original.patient?.user?.date_of_birth;
                    const age = calculateAge(dob);
                    return (
                        <div>
                            <button
                                type="button"
                                onClick={() => openModal(row.original)}
                                className="text-left text-sm font-medium text-accent hover:text-accent-dark"
                            >
                                {row.original.patient?.user?.first_name || 'Unknown'}{' '}
                                {row.original.patient?.user?.last_name || 'Patient'}
                                {age !== null && <span className="ml-1 font-normal text-muted">({age}Y)</span>}
                            </button>
                            <PatientIdLabel id={row.original.patient_id} />
                        </div>
                    );
                },
            },
            {
                header: 'Doctor',
                accessorKey: 'doctor_id',
                cell: ({ row }) => <TableDoctorCell doctor={row.original.doctor} fallback="Doctor" />,
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => <StatusBadge status={isOverdue(row.original) ? 'overdue' : row.original.status} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            { icon: 'eye', label: 'Quick View', onClick: () => openModal(row.original) },
                            {
                                icon: 'clipboard-list',
                                label: 'Detailed View',
                                href: route('appointments.show', row.original.appointment_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const openModal = (apt) => {
        setModalConfig({
            show: true,
            appointment: apt,
        });
    };

    const closeModal = () => {
        setModalConfig({
            show: false,
            appointment: null,
        });
    };

    const visitPrescription = (prescriptionId) => {
        closeModal();
        router.visit(route('prescriptions.show', prescriptionId));
    };

    const checkIn = (apt) =>
        router.post(
            route('appointments.check-in', apt.appointment_id),
            {},
            { preserveScroll: true, onSuccess: () => closeModal() },
        );

    const getAppointmentTabs = (apt) => {
        if (!apt) return [];

        const tabs = [
            {
                id: 'details',
                label: 'Visit Details',
                icon: 'info-circle',
                content: (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                            <section>
                                <h4 className={EYEBROW}>Appointment</h4>
                                <FactList
                                    variant="compact"
                                    items={[
                                        { label: 'Date', value: apt.appointment_date },
                                        { label: 'Time', value: apt.appointment_time },
                                        { label: 'Status', value: <StatusBadge status={apt.status} /> },
                                    ]}
                                />
                            </section>
                            <section>
                                <h4 className={EYEBROW}>Medical team</h4>
                                <FactList
                                    variant="compact"
                                    items={[
                                        {
                                            label: 'Doctor',
                                            value: `Dr. ${apt.doctor?.user?.first_name ?? ''} ${apt.doctor?.user?.last_name ?? ''}`,
                                        },
                                        {
                                            label: 'Department',
                                            value: apt.doctor?.specialization || 'General Practice',
                                        },
                                    ]}
                                />
                            </section>
                        </div>
                        <section className="rounded-xl bg-tint p-4">
                            <h4 className={EYEBROW}>Reason for visit</h4>
                            <p className="text-sm text-body">{apt.reason || 'Not specified'}</p>
                        </section>
                        <div className="flex flex-wrap gap-2">
                            {apt.status === 'scheduled' && (
                                <button type="button" onClick={() => checkIn(apt)} className={BUTTON_ACCENT}>
                                    Confirm arrival
                                </button>
                            )}
                            <Link href={route('appointments.show', apt.appointment_id)} className={BUTTON}>
                                View full records
                            </Link>
                        </div>
                    </div>
                ),
            },
        ];

        if (auth.user.role !== 'receptionist') {
            tabs.push({
                id: 'clinical',
                label: 'Clinical Notes',
                icon: 'stethoscope',
                content: (
                    <div className="space-y-4">
                        <h4 className={EYEBROW}>Consultation data</h4>
                        {apt.consultations?.length > 0 ? (
                            apt.consultations.map((c, i) => (
                                <article key={i} className="overflow-hidden rounded-xl border border-tone-100">
                                    <header className="flex items-center justify-between gap-3 border-b border-tone-100 bg-tint px-4 py-3">
                                        <span className="text-sm font-semibold text-ink">Diagnosis: {c.diagnosis}</span>
                                        <span className="text-xs text-muted">{c.consultation_date}</span>
                                    </header>
                                    <dl className="space-y-3 p-4 text-sm">
                                        <div>
                                            <dt className="text-xs font-semibold text-muted">Chief complaint</dt>
                                            <dd className="text-body">{c.chief_complaint}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs font-semibold text-muted">Treatment plan</dt>
                                            <dd className="text-body">{c.treatment_plan}</dd>
                                        </div>
                                    </dl>
                                </article>
                            ))
                        ) : (
                            <EmptyState
                                framed
                                icon="notes-medical"
                                title="No clinical notes recorded yet."
                                action={
                                    auth.user.role === 'doctor' && (
                                        <Link
                                            href={route('consultations.create', { appointment_id: apt.appointment_id })}
                                            className={BUTTON_ACCENT}
                                        >
                                            Start consultation
                                        </Link>
                                    )
                                }
                            />
                        )}
                    </div>
                ),
            });

            tabs.push({
                id: 'prescriptions',
                label: 'Prescriptions',
                icon: 'pills',
                content: (
                    <div className="space-y-4">
                        <h4 className={EYEBROW}>Medical orders</h4>
                        {apt.prescriptions?.length > 0 ? (
                            <ul className="space-y-2">
                                {apt.prescriptions.map((p, i) => (
                                    <li
                                        key={i}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-tone-100 px-4 py-3"
                                    >
                                        <span className="flex items-center gap-3">
                                            <span
                                                className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-50 text-sky-700"
                                                aria-hidden="true"
                                            >
                                                <Icon name="file-prescription" />
                                            </span>
                                            <span>
                                                <span className="block text-sm font-semibold text-ink">
                                                    RX #{p.prescription_id}
                                                </span>
                                                <span className="block text-xs text-muted">{p.prescription_date}</span>
                                            </span>
                                        </span>
                                        <button
                                            type="button"
                                            className={BUTTON_SM}
                                            onClick={() => visitPrescription(p.prescription_id)}
                                        >
                                            View
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptyState framed icon="prescription-bottle" title="No prescriptions for this visit." />
                        )}
                    </div>
                ),
            });
        }

        return tabs;
    };

    return (
        <AuthenticatedLayout headerTitle="Appointments Ledger" breadcrumbs={[{ label: 'Appointments', active: true }]}>
            <Head title="Appointments" />

            <StatCardGrid items={statItems} cols={4} />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={handleViewChange}
                filterGroups={[
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'All status',
                        value: filterData.status,
                        onChange: (val) => handleAsyncChange('status', val),
                        options: [
                            { label: 'Scheduled', value: 'scheduled' },
                            { label: 'Confirmed', value: 'confirmed' },
                            { label: 'Arrived', value: 'arrived' },
                            { label: 'Completed', value: 'completed' },
                            { label: 'Cancelled', value: 'cancelled' },
                            { label: 'No Show', value: 'no_show' },
                        ],
                    },
                    {
                        id: 'type',
                        label: 'Type',
                        emptyLabel: 'All types',
                        value: filterData.quick_filter,
                        onChange: handleQuickFilterChange,
                        options: [
                            { label: 'Consultation', value: 'consultation' },
                            { label: 'Follow-up', value: 'followup' },
                            { label: 'Procedure', value: 'procedure' },
                        ],
                    },
                ]}
                actions={[
                    auth.user.role !== 'patient' && {
                        label: 'Calendar view',
                        icon: 'calendar-alt',
                        href: route('appointments.calendar'),
                        color: 'light',
                    },
                    auth.user.role !== 'patient' && {
                        label: 'Book visit',
                        icon: 'plus',
                        href: route('appointments.create'),
                    },
                ].filter(Boolean)}
                bulkActions={[
                    {
                        label: 'Confirm batch',
                        icon: 'check-circle',
                        onClick: () => handleBulkAction('confirm'),
                    },
                    {
                        label: 'Cancel',
                        icon: 'ban',
                        onClick: () => handleBulkAction('cancel'),
                    },
                    {
                        label: 'Delete',
                        icon: 'trash-alt',
                        onClick: () => handleBulkAction('delete'),
                        color: 'danger',
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <DashboardSearch
                placeholder="Search ledger by name, doctor, or visit reason..."
                value={search}
                onChange={setSearch}
                onSubmit={applyFilters}
            />

            {viewMode === 'list' ? (
                <RegistryTablePanel
                    title="Appointment registry"
                    icon="calendar-check"
                    columns={columns}
                    data={appointments.data}
                    pagination={appointments}
                    emptyMessage="No matching appointments detected in the ledger."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="appointment_id"
                />
            ) : appointments.data.length > 0 ? (
                <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {appointments.data.map((apt) => {
                            const age = calculateAge(apt.patient?.date_of_birth || apt.patient?.user?.date_of_birth);
                            return (
                                <article
                                    key={apt.appointment_id}
                                    className={cx(
                                        CARD,
                                        'relative flex flex-col p-4 transition-colors hover:border-tone-300',
                                        isSelected(apt.appointment_id) && 'ring-2 ring-accent/40',
                                    )}
                                >
                                    <div className="mb-4 flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 gap-3">
                                            <span
                                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent"
                                                aria-hidden="true"
                                            >
                                                <Icon name="calendar-check" />
                                            </span>
                                            <div className="min-w-0">
                                                <h3 className="truncate text-base font-semibold text-ink">
                                                    {apt.patient?.user?.first_name} {apt.patient?.user?.last_name}
                                                    {age !== null && (
                                                        <span className="ml-1 text-sm font-normal text-muted">
                                                            ({age}Y)
                                                        </span>
                                                    )}
                                                </h3>
                                                <PatientIdLabel id={apt.patient_id} variant="short" />
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <StatusBadge status={isOverdue(apt) ? 'overdue' : apt.status} />
                                            <input
                                                type="checkbox"
                                                className={CHECKBOX}
                                                aria-label={`Select ${apt.patient?.user?.first_name ?? 'appointment'}`}
                                                checked={isSelected(apt.appointment_id)}
                                                onChange={() => toggleSelection(apt.appointment_id)}
                                            />
                                        </div>
                                    </div>

                                    <ul className="mb-4 space-y-2 text-sm">
                                        <li className="flex items-center gap-3 text-body">
                                            <Icon name="clock" className="w-4 text-center text-tone-400" />
                                            {apt.appointment_date} @ {apt.appointment_time || 'N/A'}
                                        </li>
                                        <li className="flex items-center gap-3 text-accent">
                                            <Icon name="user-md" className="w-4 text-center text-tone-400" />
                                            Dr. {apt.doctor?.user?.first_name} {apt.doctor?.user?.last_name}
                                        </li>
                                    </ul>
                                    {apt.reason && (
                                        <div className="mb-4 rounded-xl bg-tint p-3">
                                            <div className="text-xs font-semibold text-muted">Reason</div>
                                            <p className="line-clamp-2 text-sm text-body">{apt.reason}</p>
                                        </div>
                                    )}

                                    <GridCardActions
                                        actions={[
                                            { icon: 'eye', label: 'Quick view', onClick: () => openModal(apt) },
                                            {
                                                icon: 'external-link-alt',
                                                label: 'View full record',
                                                href: route('appointments.show', apt.appointment_id),
                                            },
                                        ]}
                                    />
                                </article>
                            );
                        })}
                    </div>
                    <div className={cx(CARD, 'mt-4 overflow-hidden')}>
                        <PaginationFooter pagination={appointments} />
                    </div>
                </>
            ) : (
                <EmptyState
                    framed
                    icon="calendar-times"
                    title="No appointments found"
                    message="Try adjusting your filters or create a new appointment."
                />
            )}

            {/* Quick Info Modal */}
            <InfoModal
                show={modalConfig.show}
                onClose={closeModal}
                title={
                    modalConfig.appointment
                        ? `Visit: ${modalConfig.appointment.patient?.user?.first_name || 'Patient'}`
                        : ''
                }
                subtitle="Appointment Info"
                tabs={getAppointmentTabs(modalConfig.appointment)}
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
