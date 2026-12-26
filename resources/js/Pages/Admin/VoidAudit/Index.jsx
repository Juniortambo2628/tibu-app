import { BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import ReportsNav from '@/Pages/Reports/Partials/ReportsNav';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import DashboardSearch from '@/Ui/DashboardSearch';
import PatientTableCell from '@/Ui/PatientTableCell';
import { RefBadge, TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import { formatDateTime } from '@/Utils/dateUtils';
import StatCardGrid from '@/Ui/StatCardGrid';
import Icon from '@/Ui/Icon';

const TABS = [
    { id: 'prescriptions', label: 'Prescriptions', icon: 'prescription' },
    { id: 'vitals', label: 'Vitals', icon: 'heartbeat' },
    { id: 'invoices', label: 'Invoices', icon: 'file-invoice' },
];

export default function Index({ type, prescriptions, vitals, invoices, filters, counts, stats }) {
    const [search, setSearch] = useState(filters.search || '');

    const statItems = useMemo(
        () => [
            {
                label: 'Voided prescriptions',
                value: stats?.prescriptions ?? 0,
                icon: 'prescription',
                color: 'danger',
            },
            {
                label: 'Voided vitals',
                value: stats?.vitals ?? 0,
                icon: 'heartbeat',
                color: 'warning',
            },
            {
                label: 'Voided invoices',
                value: stats?.invoices ?? 0,
                icon: 'file-invoice',
                color: 'info',
            },
        ],
        [stats],
    );

    const applyFilters = (nextType = type, nextSearch = search) => {
        router.get(
            route('admin.void-audit.index'),
            { type: nextType, search: nextSearch || undefined },
            {
                preserveState: true,
                replace: true,
            },
        );
    };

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
                header: 'Patient',
                id: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Void reason',
                accessorKey: 'void_reason',
                cell: ({ row }) => (
                    <TableCellPrimary className="max-w-xs truncate">{row.original.void_reason || '—'}</TableCellPrimary>
                ),
            },
            {
                header: 'Voided by',
                id: 'voided_by',
                cell: ({ row }) => {
                    const user = row.original.voided_by_user;
                    return <TableCellPrimary>{user ? `${user.first_name} ${user.last_name}` : '—'}</TableCellPrimary>;
                },
            },
            {
                header: 'Voided at',
                accessorKey: 'voided_at',
                cell: ({ row }) => <TableCellPrimary>{formatDateTime(row.original.voided_at)}</TableCellPrimary>,
            },
        ],
        [],
    );

    const vitalColumns = useMemo(
        () => [
            {
                header: 'Record',
                accessorKey: 'vital_id',
                cell: ({ row }) => <RefBadge variant="info">VIT-{row.original.vital_id}</RefBadge>,
            },
            {
                header: 'Patient',
                id: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Reading',
                id: 'reading',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={
                            [
                                row.original.blood_pressure,
                                row.original.heart_rate ? `${row.original.heart_rate} bpm` : null,
                            ]
                                .filter(Boolean)
                                .join(' · ') || 'Vitals recorded'
                        }
                        secondary={row.original.temperature ? `${row.original.temperature}°C` : null}
                    />
                ),
            },
            {
                header: 'Void reason',
                accessorKey: 'void_reason',
                cell: ({ row }) => <TableCellPrimary>{row.original.void_reason || '—'}</TableCellPrimary>,
            },
            {
                header: 'Voided at',
                accessorKey: 'voided_at',
                cell: ({ row }) => <TableCellPrimary>{formatDateTime(row.original.voided_at)}</TableCellPrimary>,
            },
        ],
        [],
    );

    const invoiceColumns = useMemo(
        () => [
            {
                header: 'Invoice',
                accessorKey: 'invoice_number',
                cell: ({ row }) => <RefBadge variant="info">{row.original.invoice_number}</RefBadge>,
            },
            {
                header: 'Patient',
                id: 'patient',
                cell: ({ row }) => (
                    <PatientTableCell patient={row.original.patient} patientId={row.original.patient_id} />
                ),
            },
            {
                header: 'Amount',
                accessorKey: 'total_amount',
                cell: ({ row }) => <TableCellPrimary>{row.original.total_amount}</TableCellPrimary>,
            },
            {
                header: 'Void reason',
                accessorKey: 'void_reason',
                cell: ({ row }) => <TableCellPrimary>{row.original.void_reason || '—'}</TableCellPrimary>,
            },
            {
                header: 'Voided at',
                accessorKey: 'voided_at',
                cell: ({ row }) => <TableCellPrimary>{formatDateTime(row.original.voided_at)}</TableCellPrimary>,
            },
        ],
        [],
    );

    const activeData = type === 'prescriptions' ? prescriptions : type === 'vitals' ? vitals : invoices;
    const activeColumns =
        type === 'prescriptions' ? prescriptionColumns : type === 'vitals' ? vitalColumns : invoiceColumns;
    const idField = type === 'prescriptions' ? 'prescription_id' : type === 'vitals' ? 'vital_id' : 'invoice_id';

    return (
        <AuthenticatedLayout
            headerTitle="Void audit trail"
            breadcrumbs={[
                { label: 'Reports', url: route('reports.index') },
                { label: 'Void audit', active: true },
            ]}
        >
            <Head title="Void audit trail" />

            <ReportsNav active="void-audit" />

            <StatCardGrid items={statItems} cols={3} />

            <div className="mb-6">
                <div role="group" aria-label="Record type" className="flex flex-wrap gap-2">
                    {TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            aria-pressed={type === tab.id}
                            className={type === tab.id ? BUTTON_ACCENT_SM : BUTTON_SM}
                            onClick={() => applyFilters(tab.id, search)}
                        >
                            <Icon name={tab.icon} className="mr-2" />
                            {tab.label}
                            <span className="ml-2 inline-flex items-center rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink">
                                {counts[tab.id] ?? 0}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="mb-6">
                <DashboardSearch
                    value={search}
                    onChange={setSearch}
                    onSubmit={() => applyFilters(type, search)}
                    placeholder={`Search voided ${type}…`}
                />
            </div>

            <RegistryTablePanel
                title={`Voided ${type}`}
                icon={TABS.find((t) => t.id === type)?.icon || 'ban'}
                columns={activeColumns}
                data={activeData?.data || []}
                pagination={activeData}
                emptyMessage={`No voided ${type} on record.`}
                idField={idField}
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
