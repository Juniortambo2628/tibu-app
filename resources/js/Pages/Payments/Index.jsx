import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import { RefBadge, TableCellPrimary } from '@/Ui/TableCells';
import PatientTableCell from '@/Ui/PatientTableCell';
import { formatCurrency } from '@/Utils/formatUtils';
import StatCardGrid from '@/Ui/StatCardGrid';

export default function Index({ payments, filters, stats, paymentMethods, auth }) {
    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || '');
    const [method, setMethod] = useState(filters.method || '');

    const applyFilters = (searchValue, statusValue = status, methodValue = method) => {
        router.get(
            route('payments.index'),
            {
                search: searchValue,
                status: statusValue,
                method: methodValue,
            },
            { preserveState: true, replace: true },
        );
    };

    const methodOptions = useMemo(
        () => Object.entries(paymentMethods || {}).map(([value, label]) => ({ label, value })),
        [paymentMethods],
    );

    const columns = useMemo(
        () => [
            {
                header: 'Payment #',
                accessorKey: 'payment_id',
                cell: (info) => <RefBadge variant="info">PAY-{info.getValue()}</RefBadge>,
            },
            {
                header: 'Invoice',
                accessorKey: 'invoice.invoice_number',
                cell: (info) => (
                    <TableCellPrimary>
                        <a href={route('invoices.show', info.row.original.invoice_id)} className="no-underline">
                            {info.getValue()}
                        </a>
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Patient',
                id: 'patient',
                cell: (info) => (
                    <PatientTableCell
                        patient={info.row.original.invoice?.patient}
                        patientId={info.row.original.invoice?.patient_id}
                    />
                ),
            },
            {
                header: 'Amount',
                accessorKey: 'amount',
                cell: (info) => <TableCellPrimary>{formatCurrency(info.getValue())}</TableCellPrimary>,
            },
            {
                header: 'Method',
                accessorKey: 'payment_method_label',
                cell: (info) => <TableCellPrimary className="text-muted">{info.getValue()}</TableCellPrimary>,
            },
            {
                header: 'Status',
                accessorKey: 'payment_status',
                cell: (info) => <StatusBadge status={info.getValue()} />,
            },
            {
                header: 'Date',
                accessorKey: 'payment_date',
                cell: (info) => <TableCellPrimary className="text-muted">{info.getValue()}</TableCellPrimary>,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: (info) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View receipt',
                                href: route('payments.show', info.row.original.payment_id),
                            },
                            {
                                icon: 'print',
                                label: 'Print receipt',
                                href: route('payments.print', info.row.original.payment_id),
                                target: '_blank',
                            },
                        ]}
                    />
                ),
            },
        ],
        [],
    );

    const statItems = useMemo(
        () => [
            {
                label: 'Total Collected',
                value: formatCurrency(stats?.total_collected || 0),
                icon: 'money-bill-wave',
                color: 'success',
            },
            {
                label: 'Completed Payments',
                value: stats?.payment_count ?? 0,
                icon: 'check-circle',
                color: 'primary',
            },
            {
                label: 'Pending',
                value: stats?.pending_count ?? 0,
                icon: 'clock',
                color: 'warning',
            },
        ],
        [stats],
    );

    return (
        <AuthenticatedLayout headerTitle="Payment Registry">
            <Head title="Payments" />

            <StatCardGrid items={statItems} cols={3} />

            <UnifiedToolbar
                filterGroups={[
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'All statuses',
                        value: status,
                        onChange: (val) => {
                            setStatus(val || '');
                            applyFilters(search, val || '', method);
                        },
                        options: [
                            { label: 'Completed', value: 'completed' },
                            { label: 'Pending', value: 'pending' },
                            { label: 'Failed', value: 'failed' },
                            { label: 'Refunded', value: 'refunded' },
                        ],
                    },
                    {
                        id: 'method',
                        label: 'Method',
                        emptyLabel: 'All methods',
                        value: method,
                        onChange: (val) => {
                            setMethod(val || '');
                            applyFilters(search, status, val || '');
                        },
                        options: methodOptions.filter((o) => o.value !== ''),
                    },
                ]}
                actions={[
                    ['admin', 'receptionist', 'doctor'].includes(auth.user.role) && {
                        label: 'Record payment',
                        icon: 'plus-circle',
                        href: route('payments.create'),
                        color: 'success',
                    },
                    {
                        label: 'Export CSV',
                        icon: 'file-csv',
                        href: route('payments.export.csv', filters),
                        color: 'gray',
                    },
                ].filter(Boolean)}
            />

            <DashboardSearch
                placeholder="Search by invoice #, patient, or reference..."
                value={search}
                onChange={setSearch}
                onSubmit={(val) => applyFilters(val, status, method)}
            />

            <RegistryTablePanel
                title="Payment registry"
                icon="credit-card"
                data={payments.data}
                columns={columns}
                pagination={payments}
                emptyMessage="No payments recorded yet."
                idField="payment_id"
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
