import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import DashboardSearch from '@/Ui/DashboardSearch';
import StatusBadge from '@/Ui/StatusBadge';
import PaginationFooter from '@/Ui/PaginationFooter';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import InfoModal from '@/Ui/InfoModal';
import TableActions from '@/Ui/TableActions';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import GridCardActions from '@/Ui/GridCardActions';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import { TableCellStack, TableCellSub } from '@/Ui/TableCells';
import StatCardGrid from '@/Ui/StatCardGrid';
import FactList from '@/Ui/FactList';
import { useState, useMemo } from 'react';
import { formatDateTime } from '@/Utils/dateUtils';
import useViewToggle from '@/Hooks/useViewToggle';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import useConfirmAction from '@/Hooks/useConfirmAction';
import EmptyState from '@/Ui/EmptyState';
import { CARD } from '@/Ui/DashboardPanel';
import { CHECKBOX } from '@/Ui/DashboardTable';
import { BUTTON_ACCENT, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The small heading over a group in the quick view. */
const EYEBROW = 'mb-2 text-xs font-semibold text-muted';

/** A titled block of free text in the quick view. */
function Note({ title, highlight = false, children }) {
    return (
        <section className={cx('rounded-xl p-4 text-sm whitespace-pre-line', highlight ? 'bg-accent/5' : 'bg-tint')}>
            <h4 className={EYEBROW}>{title}</h4>
            <div className="text-body">{children}</div>
        </section>
    );
}

/** A linked order (lab request, prescription) in the quick view. */
function Order({ icon, label, status, action }) {
    return (
        <li className="flex items-center justify-between gap-3 rounded-xl border border-tone-100 px-4 py-3">
            <span className="flex items-center gap-3 text-sm font-medium text-ink">
                <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent"
                    aria-hidden="true"
                >
                    <Icon name={icon} />
                </span>
                {label}
            </span>
            {status ?? action}
        </li>
    );
}

const doctorName = (cons) => `Dr. ${cons.doctor?.user?.first_name ?? ''} ${cons.doctor?.user?.last_name ?? ''}`;
const patientName = (cons) => `${cons.patient?.user?.first_name ?? ''} ${cons.patient?.user?.last_name ?? ''}`;

export default function Index({ consultations, drafts = [], filters, auth, stats }) {
    const confirmAction = useConfirmAction();
    const { viewMode, handleViewChange } = useViewToggle({ storageKey: 'consultations_view' });
    const { selectedIds, setSelectedIds, toggleSelection, isSelected } = useSelectionState({
        idField: 'consultation_id',
    });
    const { handleBulkAction } = useBulkAction({
        routeName: 'consultations.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const [search, setSearch] = useState(filters.search || '');
    const [activeFilter, setActiveFilter] = useState(filters.status || '');
    const [quickFilter, setQuickFilter] = useState(filters.quick_filter || '');

    const statItems = useMemo(
        () => [
            {
                label: 'Total consultations',
                value: stats?.total ?? 0,
                icon: 'stethoscope',
                color: 'primary',
            },
            {
                label: 'In progress',
                value: stats?.in_progress ?? 0,
                icon: 'spinner',
                color: 'warning',
            },
            {
                label: 'Completed',
                value: stats?.completed ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
            {
                label: 'Today',
                value: stats?.today ?? 0,
                icon: 'calendar-day',
                color: 'info',
            },
        ],
        [stats],
    );

    const [modalConfig, setModalConfig] = useState({
        show: false,
        consultation: null,
    });

    const handleSearch = (searchValue) => {
        router.get(
            route('consultations.index'),
            { search: searchValue, status: activeFilter, quick_filter: quickFilter },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const handleFilterChange = (val) => {
        setActiveFilter(val || '');
        router.get(
            route('consultations.index'),
            { search, status: val || '', quick_filter: quickFilter },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const handleQuickFilterChange = (val) => {
        setQuickFilter(val);
        router.get(
            route('consultations.index'),
            { search, status: activeFilter, quick_filter: val },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

    const columns = useMemo(
        () => [
            {
                header: 'Date',
                accessorKey: 'consultation_date',
                cell: ({ row }) => <TableCellSub>{formatDateTime(row.original.consultation_date)}</TableCellSub>,
            },
            {
                header: 'Patient',
                accessorKey: 'patient_id',
                cell: ({ row }) => (
                    <div>
                        <Link
                            href={route('patients.show', row.original.patient_id)}
                            className="text-sm font-medium text-accent hover:text-accent-dark"
                        >
                            {row.original.patient.user.first_name} {row.original.patient.user.last_name}
                        </Link>
                        <PatientIdLabel id={row.original.patient_id} />
                    </div>
                ),
            },
            {
                header: 'Doctor',
                accessorKey: 'doctor_id',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={`Dr. ${row.original.doctor.user.first_name} ${row.original.doctor.user.last_name}`}
                    />
                ),
            },
            {
                header: 'Diagnosis',
                accessorKey: 'diagnosis',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.diagnosis || 'Clinical notes'}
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
                cell: ({ row }) => {
                    const actions = [
                        {
                            icon: 'stethoscope',
                            label: 'Quick view',
                            onClick: () => openModal(row.original),
                            color: 'primary',
                        },
                    ];
                    if (auth.user.role !== 'patient') {
                        actions.push({
                            icon: 'edit',
                            label: 'Edit record',
                            href: route('consultations.edit', row.original.consultation_id),
                            color: 'warning',
                        });
                        if (row.original.consultation_status !== 'completed') {
                            actions.push({
                                icon: 'check-double',
                                label: 'Complete consultation',
                                color: 'success',
                                onClick: async () => {
                                    if (await confirmAction('Conclude this consultation?')) {
                                        router.put(route('consultations.update', row.original.consultation_id), {
                                            ...row.original,
                                            status: 'completed',
                                        });
                                    }
                                },
                            });
                        }
                    }
                    actions.push({ isDivider: true });
                    actions.push({
                        icon: 'microscope',
                        label: 'Lab requests',
                        href: route('lab.index', { consultation_id: row.original.consultation_id }),
                        color: 'info',
                    });
                    actions.push({
                        icon: 'pills',
                        label: 'Prescriptions',
                        href: route('prescriptions.index', { consultation_id: row.original.consultation_id }),
                        color: 'primary',
                    });
                    return <TableActions actions={actions} />;
                },
            },
        ],
        [],
    );

    const openModal = (cons) => {
        setModalConfig({
            show: true,
            consultation: cons,
        });
    };

    const closeModal = () => {
        setModalConfig({
            show: false,
            consultation: null,
        });
    };

    const visitPrescription = (prescriptionId) => {
        closeModal();
        router.visit(route('prescriptions.show', prescriptionId));
    };

    const getConsultationTabs = (cons) => {
        if (!cons) return [];

        return [
            {
                id: 'assessment',
                label: 'Assessment',
                icon: 'stethoscope',
                content: (
                    <div className="space-y-4">
                        <Note title="Chief complaint" highlight>
                            {cons.chief_complaint || 'Not recorded'}
                        </Note>
                        <Note title="Diagnosis and notes">
                            <strong className="mb-1 block font-semibold text-ink">
                                {cons.diagnosis || 'General assessment'}
                            </strong>
                            {cons.clinical_notes || 'No clinical notes recorded.'}
                        </Note>
                        <FactList
                            variant="compact"
                            items={[
                                { label: 'Doctor', value: doctorName(cons) },
                                { label: 'Date', value: formatDateTime(cons.consultation_date) },
                                {
                                    label: 'Status',
                                    value: <StatusBadge status={cons.consultation_status || 'in_progress'} />,
                                },
                            ]}
                        />
                    </div>
                ),
            },
            {
                id: 'plan',
                label: 'Treatment plan',
                icon: 'clipboard-check',
                content: <Note title="Treatment plan">{cons.treatment_plan || 'No treatment plan recorded.'}</Note>,
            },
            {
                id: 'orders',
                label: 'Orders',
                icon: 'file-medical',
                content: (
                    <div className="space-y-6">
                        <section>
                            <h4 className={EYEBROW}>Lab requests</h4>
                            {cons.lab_test_requests?.length > 0 ? (
                                <ul className="space-y-2">
                                    {cons.lab_test_requests.map((l) => (
                                        <Order
                                            key={l.request_id}
                                            icon="vial"
                                            label={`Request #${l.request_id}`}
                                            status={<StatusBadge status={l.status} />}
                                        />
                                    ))}
                                </ul>
                            ) : (
                                <EmptyState icon="vials" title="No lab tests requested at this visit." />
                            )}
                        </section>
                        <section>
                            <h4 className={EYEBROW}>Prescriptions</h4>
                            {cons.prescriptions?.length > 0 ? (
                                <ul className="space-y-2">
                                    {cons.prescriptions.map((p) => (
                                        <Order
                                            key={p.prescription_id}
                                            icon="pills"
                                            label={`Prescription #${p.prescription_id}`}
                                            action={
                                                <button
                                                    type="button"
                                                    className={BUTTON_SM}
                                                    onClick={() => visitPrescription(p.prescription_id)}
                                                >
                                                    View
                                                </button>
                                            }
                                        />
                                    ))}
                                </ul>
                            ) : (
                                <EmptyState icon="prescription" title="No medication prescribed." />
                            )}
                        </section>
                    </div>
                ),
            },
        ];
    };

    const showDrafts = auth.user.role !== 'patient' && drafts?.data?.length > 0;

    return (
        <AuthenticatedLayout headerTitle="Consultations" breadcrumbs={[{ label: 'Consultations', active: true }]}>
            <Head title="Consultations" />

            <StatCardGrid items={statItems} cols={4} />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={handleViewChange}
                filterGroups={[
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'Any status',
                        value: activeFilter,
                        onChange: handleFilterChange,
                        options: [
                            { label: 'Pending', value: 'pending' },
                            { label: 'In progress', value: 'in_progress' },
                            { label: 'Completed', value: 'completed' },
                        ],
                    },
                    {
                        id: 'type',
                        label: 'Type',
                        emptyLabel: 'All consultations',
                        value: quickFilter,
                        onChange: handleQuickFilterChange,
                        options: [
                            { label: 'In progress', value: 'in_progress' },
                            { label: 'Walk-ins', value: 'walk_in' },
                        ],
                    },
                ]}
                actions={[
                    auth.user.role !== 'patient' && {
                        label: 'New consultation',
                        icon: 'plus-circle',
                        href: route('consultations.create'),
                    },
                ]}
                bulkActions={[
                    { label: 'Mark complete', icon: 'check-double', onClick: () => handleBulkAction('mark_complete') },
                    { label: 'Export notes', icon: 'file-export', onClick: () => handleBulkAction('export') },
                    {
                        label: 'Delete',
                        icon: 'trash-alt',
                        onClick: () => handleBulkAction('delete'),
                        color: 'danger',
                    },
                ]}
                drafts={drafts.data}
                selectionCount={selectedIds.length}
            />

            {showDrafts && (
                <section aria-labelledby="drafts-heading" className="mb-4">
                    <h2 id="drafts-heading" className="mb-2 text-sm font-semibold text-ink">
                        Unfinished consultations
                    </h2>
                    <ul className="flex snap-x gap-4 overflow-x-auto pb-2">
                        {drafts.data.map((draft) => (
                            <li
                                key={draft.consultation_id}
                                className={cx(CARD, 'w-80 shrink-0 snap-start border-l-4 border-l-amber-400 p-4')}
                            >
                                <div className="mb-3 flex items-center justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span
                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 font-semibold text-amber-800"
                                            aria-hidden="true"
                                        >
                                            {draft.patient.user.first_name.charAt(0)}
                                        </span>
                                        <div className="min-w-0">
                                            <h3 className="truncate text-sm font-semibold text-ink">
                                                {patientName(draft)}
                                            </h3>
                                            <PatientIdLabel id={draft.patient_id} />
                                        </div>
                                    </div>
                                    <span className="shrink-0 text-xs text-muted">
                                        {formatDateTime(draft.updated_at || draft.consultation_date)}
                                    </span>
                                </div>
                                <p className="mb-3 line-clamp-2 rounded-xl bg-tint p-3 text-xs text-body italic">
                                    “{draft.chief_complaint || 'No complaint recorded yet'}”
                                </p>
                                <Link
                                    href={route('consultations.edit', draft.consultation_id)}
                                    className={cx(BUTTON_ACCENT, 'w-full justify-center')}
                                >
                                    <Icon name="play-circle" />
                                    Resume assessment
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <DashboardSearch
                placeholder="Search by diagnosis, complaint or patient name…"
                value={search}
                onChange={setSearch}
                onSubmit={handleSearch}
            />

            {viewMode === 'list' ? (
                <RegistryTablePanel
                    title="Consultation registry"
                    icon="stethoscope"
                    columns={columns}
                    data={consultations.data}
                    pagination={consultations}
                    emptyMessage="No consultations found."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="consultation_id"
                />
            ) : consultations.data.length > 0 ? (
                <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {consultations.data.map((cons) => (
                            <article
                                key={cons.consultation_id}
                                className={cx(
                                    CARD,
                                    'flex flex-col p-4 transition-colors hover:border-tone-300',
                                    isSelected(cons.consultation_id) && 'ring-2 ring-accent/40',
                                )}
                            >
                                <div className="mb-4 flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 gap-3">
                                        <span
                                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent"
                                            aria-hidden="true"
                                        >
                                            <Icon name="stethoscope" />
                                        </span>
                                        <div className="min-w-0">
                                            <Link
                                                href={route('patients.show', cons.patient_id)}
                                                className="block truncate text-base font-semibold text-ink hover:text-accent"
                                            >
                                                {patientName(cons)}
                                            </Link>
                                            <PatientIdLabel id={cons.patient_id} />
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <StatusBadge status={cons.consultation_status || 'in_progress'} />
                                        <input
                                            type="checkbox"
                                            className={CHECKBOX}
                                            aria-label={`Select the consultation of ${patientName(cons)}`}
                                            checked={isSelected(cons.consultation_id)}
                                            onChange={() => toggleSelection(cons.consultation_id)}
                                        />
                                    </div>
                                </div>

                                <ul className="mb-4 space-y-2 text-sm text-body">
                                    <li className="flex items-center gap-3">
                                        <Icon name="calendar-day" className="w-4 text-center text-tone-400" />
                                        {formatDateTime(cons.consultation_date)}
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <Icon name="user-md" className="w-4 text-center text-tone-400" />
                                        {doctorName(cons)}
                                    </li>
                                </ul>
                                <div className="mb-4 rounded-xl bg-tint p-3">
                                    <div className="text-xs font-semibold text-muted">Diagnosis</div>
                                    <p className="line-clamp-1 text-sm font-medium text-ink">
                                        {cons.diagnosis || 'General assessment'}
                                    </p>
                                    {cons.chief_complaint && (
                                        <p className="line-clamp-2 text-xs text-muted italic">
                                            “{cons.chief_complaint}”
                                        </p>
                                    )}
                                </div>

                                <GridCardActions
                                    actions={[
                                        {
                                            icon: 'stethoscope',
                                            label: 'Quick view',
                                            onClick: () => openModal(cons),
                                        },
                                        {
                                            icon: 'file-medical-alt',
                                            label: 'Open record',
                                            href: route('consultations.show', cons.consultation_id),
                                        },
                                    ]}
                                />
                            </article>
                        ))}
                    </div>
                    <div className={cx(CARD, 'mt-4 overflow-hidden')}>
                        <PaginationFooter pagination={consultations} />
                    </div>
                </>
            ) : (
                <EmptyState
                    framed
                    icon="notes-medical"
                    title="No consultations recorded"
                    message="Try a different search."
                />
            )}

            <InfoModal
                show={modalConfig.show}
                onClose={closeModal}
                title={modalConfig.consultation ? `Consultation: ${patientName(modalConfig.consultation)}` : ''}
                subtitle="Clinical summary"
                tabs={getConsultationTabs(modalConfig.consultation)}
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
