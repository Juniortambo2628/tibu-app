import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import DashboardSearch from '@/Ui/DashboardSearch';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import StatCardGrid from '@/Ui/StatCardGrid';

export default function Index({ departments, filters, stats, departmentTypes }) {
    const [search, setSearch] = useState(filters.search || '');
    const [type, setType] = useState(filters.type || '');
    const [status, setStatus] = useState(filters.status || '');

    const applyFilters = (searchValue, typeValue = type, statusValue = status) => {
        router.get(
            route('departments.index'),
            {
                search: searchValue,
                type: typeValue,
                status: statusValue,
            },
            { preserveState: true, replace: true },
        );
    };

    const typeOptions = useMemo(
        () => Object.entries(departmentTypes || {}).map(([value, label]) => ({ label, value })),
        [departmentTypes],
    );

    const toggleActive = (id) => {
        router.post(route('departments.toggle', id), {}, { preserveScroll: true });
    };

    const columns = useMemo(
        () => [
            {
                header: 'Department',
                accessorKey: 'department_name',
                cell: (info) => <TableCellStack primary={info.getValue()} secondary={info.row.original.code || null} />,
            },
            {
                header: 'Type',
                accessorKey: 'type_label',
                cell: (info) => <TableCellPrimary>{info.getValue()}</TableCellPrimary>,
            },
            {
                header: 'Staff',
                accessorKey: 'staff_count',
                cell: (info) => <TableCellPrimary>{info.getValue() ?? 0}</TableCellPrimary>,
            },
            {
                header: 'Head',
                accessorKey: 'head_name',
                cell: (info) =>
                    info.getValue() ? (
                        <TableCellPrimary>{info.getValue()}</TableCellPrimary>
                    ) : (
                        <TableCellPrimary className="text-muted">—</TableCellPrimary>
                    ),
            },
            {
                header: 'Status',
                accessorKey: 'is_active',
                cell: (info) => (
                    <button
                        type="button"
                        onClick={() => toggleActive(info.row.original.department_id)}
                        aria-label={info.getValue() ? 'Active: make inactive' : 'Inactive: make active'}
                        className="rounded-full transition hover:brightness-95"
                    >
                        <StatusBadge status={info.getValue() ? 'active' : 'inactive'} />
                    </button>
                ),
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: (info) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View department',
                                href: route('departments.show', info.row.original.department_id),
                            },
                            {
                                icon: 'edit',
                                label: 'Edit department',
                                href: route('departments.edit', info.row.original.department_id),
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
                label: 'Total departments',
                value: stats?.total ?? 0,
                icon: 'building',
                color: 'primary',
            },
            {
                label: 'Active',
                value: stats?.active ?? 0,
                icon: 'check-circle',
                color: 'success',
            },
            {
                label: 'Clinical',
                value: stats?.clinical ?? 0,
                icon: 'stethoscope',
                color: 'info',
            },
        ],
        [stats],
    );

    return (
        <AuthenticatedLayout headerTitle="Departments">
            <Head title="Departments" />

            <StatCardGrid items={statItems} cols={3} />

            <UnifiedToolbar
                filterGroups={[
                    {
                        id: 'type',
                        label: 'Type',
                        emptyLabel: 'All types',
                        value: type,
                        onChange: (val) => {
                            setType(val || '');
                            applyFilters(search, val || '', status);
                        },
                        options: typeOptions.filter((o) => o.value !== ''),
                    },
                    {
                        id: 'status',
                        label: 'Status',
                        emptyLabel: 'All statuses',
                        value: status,
                        onChange: (val) => {
                            setStatus(val || '');
                            applyFilters(search, type, val || '');
                        },
                        options: [
                            { label: 'Active', value: 'active' },
                            { label: 'Inactive', value: 'inactive' },
                        ],
                    },
                ]}
                actions={[
                    {
                        label: 'Add department',
                        icon: 'plus-circle',
                        href: route('departments.create'),
                        color: 'success',
                    },
                ]}
            />

            <DashboardSearch
                placeholder="Search departments"
                value={search}
                onChange={setSearch}
                onSubmit={(val) => applyFilters(val, type, status)}
            />

            <RegistryTablePanel
                title="Department registry"
                icon="building"
                data={departments.data}
                columns={columns}
                pagination={departments}
                emptyMessage="No departments configured yet."
                idField="department_id"
            />
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
