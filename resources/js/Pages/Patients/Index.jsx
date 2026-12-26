import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo, useRef } from 'react';
import DashboardSearch from '@/Ui/DashboardSearch';
import PaginationFooter from '@/Ui/PaginationFooter';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import InfoModal from '@/Ui/InfoModal';
import UserAvatar from '@/Ui/UserAvatar';
import TableActions from '@/Ui/TableActions';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import GridCardActions from '@/Ui/GridCardActions';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import StatCardGrid from '@/Ui/StatCardGrid';
import EmptyState from '@/Ui/EmptyState';
import FactList from '@/Ui/FactList';
import Tag from '@/Ui/Tag';
import { CARD } from '@/Ui/DashboardPanel';
import { CHECKBOX } from '@/Ui/DashboardTable';
import { cx } from '@/Ui/tones';
import useViewToggle from '@/Hooks/useViewToggle';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import { calculateAge as calculateAgeUtil } from '@/Utils/dateUtils';
import { formatLabel } from '@/Utils/formatUtils';
import Icon from '@/Ui/Icon';

/** The small heading over a group in the quick view. */
const EYEBROW = 'mb-2 text-xs font-semibold text-muted';

const calculateAge = (dob) => calculateAgeUtil(dob, 'N/A');

/** A patient's gender as a tag with its symbol. */
function GenderTag({ gender }) {
    const value = (gender || 'unknown').toLowerCase();
    const male = value === 'male' || value === 'm';
    const female = value === 'female' || value === 'f';
    return (
        <Tag tone={male ? 'info' : female ? 'brand' : 'neutral'}>
            <Icon name={male ? 'mars' : female ? 'venus' : 'user'} className="mr-1" />
            {formatLabel(value)}
        </Tag>
    );
}

/** A count over its label (visits, appointments). */
function Count({ value, label }) {
    return (
        <div className="text-center">
            <div className="text-sm font-semibold text-ink">{value || 0}</div>
            <div className="text-xs text-muted">{label}</div>
        </div>
    );
}

const fullName = (patient) => `${patient.user?.first_name ?? ''} ${patient.user?.last_name ?? ''}`.trim();

export default function Index({ patients, filters, stats }) {
    const { viewMode, handleViewChange } = useViewToggle({ storageKey: 'patients_view' });
    const { selectedIds, setSelectedIds, toggleSelection, isSelected } = useSelectionState({
        idField: 'patient_id',
    });
    const { handleBulkAction } = useBulkAction({
        routeName: 'patients.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const [search, setSearch] = useState(filters.search || '');
    const [activeFilter, setActiveFilter] = useState(filters.status || '');
    const [quickView, setQuickView] = useState(null);
    const csvInput = useRef(null);

    const statItems = useMemo(
        () => [
            { label: 'Total patients', value: stats?.total ?? 0, icon: 'users', color: 'primary' },
            { label: 'Female', value: stats?.female ?? 0, icon: 'venus', color: 'pink' },
            { label: 'Male', value: stats?.male ?? 0, icon: 'mars', color: 'info' },
            {
                label: 'Registered in the last 7 days',
                value: stats?.recent ?? 0,
                icon: 'user-clock',
                color: 'warning',
            },
        ],
        [stats],
    );

    const visit = (params) => router.get(route('patients.index'), params, { preserveState: true, replace: true });

    const applySearch = (searchValue) => visit({ search: searchValue, status: activeFilter });

    const handleFilterChange = (filterValue) => {
        setActiveFilter(filterValue);
        visit({ search, status: filterValue });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('csv_file', file);
        e.target.value = '';

        router.post(route('patients.import'), formData, {
            onError: (err) => {
                alert(err.csv_file || 'The CSV could not be imported. Check its format and try again.');
            },
        });
    };

    const columns = useMemo(
        () => [
            {
                header: 'Patient',
                accessorKey: 'patient_id',
                cell: ({ row }) => (
                    <div className="flex items-center gap-3">
                        <UserAvatar user={row.original.user} size="md" />
                        <div className="min-w-0">
                            <button
                                type="button"
                                onClick={() => setQuickView(row.original)}
                                className="text-left text-sm font-medium text-accent hover:text-accent-dark"
                            >
                                {fullName(row.original)}
                            </button>
                            <PatientIdLabel id={row.original.patient_id} variant="short" />
                        </div>
                    </div>
                ),
            },
            {
                header: 'Gender and age',
                accessorKey: 'gender',
                cell: ({ row }) => (
                    <div className="flex flex-wrap items-center gap-2">
                        <GenderTag gender={row.original.gender} />
                        <Tag tone="neutral">{calculateAge(row.original.date_of_birth)}Y</Tag>
                    </div>
                ),
            },
            {
                header: 'Contact',
                accessorKey: 'user.phone',
                cell: ({ row }) => (
                    <div className="min-w-0">
                        <div className="text-sm font-medium text-body">{row.original.user.phone || 'N/A'}</div>
                        <div className="max-w-[160px] truncate text-xs text-muted">{row.original.user.email}</div>
                    </div>
                ),
            },
            {
                header: 'Activity',
                id: 'activity',
                cell: ({ row }) => (
                    <div className="flex items-center gap-4">
                        <Count value={row.original.consultations_count} label="Visits" />
                        <Count value={row.original.appointments_count} label="Appointments" />
                    </div>
                ),
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'heartbeat',
                                label: 'Record vitals',
                                href: route('vitals.create', { patient_id: row.original.patient_id }),
                            },
                            { icon: 'eye', label: 'Quick view', onClick: () => setQuickView(row.original) },
                            {
                                icon: 'user-circle',
                                label: 'Full profile',
                                href: route('patients.show', row.original.patient_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const quickViewTabs = (patient) =>
        patient
            ? [
                  {
                      id: 'info',
                      label: 'Personal data',
                      icon: 'id-card',
                      content: (
                          <div className="space-y-6">
                              <div className="grid gap-6 md:grid-cols-2">
                                  <section>
                                      <h4 className={EYEBROW}>Demographics</h4>
                                      <FactList
                                          variant="compact"
                                          items={[
                                              { label: 'Name', value: fullName(patient) },
                                              { label: 'Gender', value: formatLabel(patient.gender || 'unknown') },
                                              { label: 'Age', value: `${calculateAge(patient.date_of_birth)} years` },
                                              {
                                                  label: 'Blood group',
                                                  value: <Tag tone="danger">{patient.blood_group || 'N/A'}</Tag>,
                                              },
                                          ]}
                                      />
                                  </section>
                                  <section>
                                      <h4 className={EYEBROW}>Contact</h4>
                                      <FactList
                                          variant="compact"
                                          items={[
                                              { label: 'Phone', value: patient.user.phone },
                                              { label: 'Email', value: patient.user.email },
                                              { label: 'Address', value: patient.address || 'Not recorded' },
                                          ]}
                                      />
                                  </section>
                              </div>
                              <section className="rounded-xl bg-accent/5 p-4">
                                  <h4 className={EYEBROW}>Emergency contact (next of kin)</h4>
                                  <p className="flex items-center gap-3 text-sm font-medium text-ink">
                                      <Icon name="user-shield" className="text-accent" />
                                      {patient.emergency_name || 'Not registered'}
                                      {patient.emergency_contact && (
                                          <span className="font-normal text-muted">— {patient.emergency_contact}</span>
                                      )}
                                  </p>
                              </section>
                          </div>
                      ),
                  },
                  {
                      id: 'history',
                      label: 'Visits',
                      icon: 'history',
                      content:
                          patient.consultations?.length > 0 ? (
                              <ul className="space-y-3">
                                  {patient.consultations.map((c, i) => (
                                      <li
                                          key={c.consultation_id ?? i}
                                          className="flex items-center gap-4 rounded-xl border border-tone-100 p-4"
                                      >
                                          <span
                                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"
                                              aria-hidden="true"
                                          >
                                              <Icon name="stethoscope" />
                                          </span>
                                          <div className="min-w-0 flex-1">
                                              <div className="flex items-center justify-between gap-3">
                                                  <span className="truncate text-sm font-semibold text-ink">
                                                      {c.diagnosis || 'General consultation'}
                                                  </span>
                                                  <span className="shrink-0 text-xs text-muted">
                                                      {c.consultation_date}
                                                  </span>
                                              </div>
                                              <p className="truncate text-xs text-muted">{c.chief_complaint}</p>
                                          </div>
                                      </li>
                                  ))}
                              </ul>
                          ) : (
                              <EmptyState icon="folder-open" title="No visits recorded yet." />
                          ),
                  },
              ]
            : [];

    return (
        <AuthenticatedLayout headerTitle="Patients" breadcrumbs={[{ label: 'Patients', active: true }]}>
            <Head title="Patients" />

            <StatCardGrid items={statItems} cols={4} />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={handleViewChange}
                filterGroups={[
                    {
                        id: 'filter',
                        label: 'Patients',
                        emptyLabel: 'All patients',
                        value: activeFilter,
                        onChange: handleFilterChange,
                        options: [
                            { label: 'Registered recently', value: 'recent' },
                            { label: 'Male', value: 'male' },
                            { label: 'Female', value: 'female' },
                        ],
                    },
                ]}
                actions={[
                    {
                        label: 'Import CSV',
                        icon: 'file-import',
                        onClick: () => csvInput.current?.click(),
                        color: 'light',
                    },
                    { label: 'Register patient', icon: 'user-plus', href: route('patients.create') },
                ]}
                bulkActions={[
                    {
                        label: 'Export records',
                        icon: 'file-export',
                        onClick: () =>
                            handleBulkAction('export', (action, ids) => {
                                window.location.href = route('patients.export') + '?ids=' + ids.join(',');
                            }),
                    },
                    {
                        label: 'Print cards',
                        icon: 'id-card',
                        onClick: () =>
                            handleBulkAction('print_cards', (action, ids) => {
                                window.open(route('patients.print-cards') + '?ids=' + ids.join(','), '_blank');
                            }),
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <DashboardSearch
                placeholder="Search by ID, name, phone or email…"
                value={search}
                onChange={setSearch}
                onSubmit={applySearch}
            />

            {viewMode === 'list' ? (
                <RegistryTablePanel
                    title="Patient registry"
                    icon="users"
                    columns={columns}
                    data={patients.data}
                    pagination={patients}
                    emptyMessage="No patients match your search."
                    selectable={true}
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    idField="patient_id"
                />
            ) : patients.data.length > 0 ? (
                <>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {patients.data.map((p) => (
                            <article
                                key={p.patient_id}
                                className={cx(
                                    CARD,
                                    'flex flex-col p-4 transition-shadow hover:shadow-md',
                                    isSelected(p.patient_id) && 'ring-2 ring-accent/40',
                                )}
                            >
                                <div className="mb-4 flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 gap-3">
                                        <UserAvatar user={p.user} size="lg" />
                                        <div className="min-w-0">
                                            <h3 className="truncate text-base font-semibold text-ink">{fullName(p)}</h3>
                                            <PatientIdLabel id={p.patient_id} variant="short" />
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <Tag tone="brand">
                                            {calculateAge(p.date_of_birth)}Y /{' '}
                                            {(p.gender || 'U').charAt(0).toUpperCase()}
                                        </Tag>
                                        <input
                                            type="checkbox"
                                            className={CHECKBOX}
                                            aria-label={`Select ${fullName(p) || 'patient'}`}
                                            checked={isSelected(p.patient_id)}
                                            onChange={() => toggleSelection(p.patient_id)}
                                        />
                                    </div>
                                </div>

                                <ul className="mb-4 space-y-2 text-sm text-body">
                                    <li className="flex items-center gap-3">
                                        <Icon name="phone-alt" className="w-4 text-center text-tone-400" />
                                        {p.user.phone || 'N/A'}
                                    </li>
                                    <li className="flex items-center gap-3">
                                        <Icon name="history" className="w-4 text-center text-tone-400" />
                                        {p.consultations_count || 0} {p.consultations_count === 1 ? 'visit' : 'visits'}
                                    </li>
                                </ul>

                                <GridCardActions
                                    actions={[
                                        { icon: 'eye', label: 'Quick view', onClick: () => setQuickView(p) },
                                        {
                                            icon: 'heartbeat',
                                            label: 'Record vitals',
                                            href: route('vitals.create', { patient_id: p.patient_id }),
                                        },
                                        {
                                            icon: 'user-circle',
                                            label: 'Full profile',
                                            href: route('patients.show', p.patient_id),
                                        },
                                    ]}
                                />
                            </article>
                        ))}
                    </div>
                    <div className={cx(CARD, 'mt-4 overflow-hidden')}>
                        <PaginationFooter pagination={patients} />
                    </div>
                </>
            ) : (
                <EmptyState
                    framed
                    icon="users-slash"
                    title="No patients found"
                    message="Change your search, or register a new patient."
                />
            )}

            <input
                ref={csvInput}
                type="file"
                accept=".csv"
                className="hidden"
                aria-label="CSV file of patients to import"
                onChange={handleFileChange}
            />

            <InfoModal
                show={quickView !== null}
                onClose={() => setQuickView(null)}
                title={quickView ? fullName(quickView) : ''}
                subtitle="Patient overview"
                tabs={quickViewTabs(quickView)}
                icon="user-nurse"
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
