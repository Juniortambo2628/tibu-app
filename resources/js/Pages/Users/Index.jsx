import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { formatLabel } from '@/Utils/formatUtils';
import { Head, Link, router } from '@inertiajs/react';

import { useState, useEffect, useMemo } from 'react';
import useSelectionState from '@/Hooks/useSelectionState';
import useBulkAction from '@/Hooks/useBulkAction';
import DashboardSearch from '@/Ui/DashboardSearch';
import PaginationFooter from '@/Ui/PaginationFooter';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import UserAvatar from '@/Ui/UserAvatar';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import StatCardGrid from '@/Ui/StatCardGrid';
import EmptyState from '@/Ui/EmptyState';
import Tag from '@/Ui/Tag';
import { BUTTON_ACCENT_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';

export default function Index({ users, filters, roles, stats }) {
    const [viewMode, setViewMode] = useState('list');
    const [search, setSearch] = useState(filters?.search || '');
    const [roleFilter, setRoleFilter] = useState(filters?.role || '');
    const [sortBy, setSortBy] = useState(typeof filters?.sort === 'string' ? filters.sort : 'created_at');
    const [direction, setDirection] = useState(filters?.direction || 'desc');
    const { selectedIds, setSelectedIds } = useSelectionState({ idField: 'user_id' });
    const { handleBulkAction } = useBulkAction({
        routeName: 'users.bulk-action',
        selectedIds,
        clearSelection: () => setSelectedIds([]),
    });

    const statItems = useMemo(
        () => [
            {
                label: 'Total users',
                value: stats?.total ?? 0,
                icon: 'users',
                color: 'primary',
            },
            {
                label: 'Active staff',
                value: stats?.active ?? 0,
                icon: 'user-check',
                color: 'success',
            },
            {
                label: 'Inactive staff',
                value: stats?.inactive ?? 0,
                icon: 'user-slash',
                color: 'danger',
            },
        ],
        [stats],
    );

    const handleSearch = (searchValue, quickFilterValue = filters?.quick_filter) => {
        const query = { search: searchValue };
        if (roleFilter) query.role = roleFilter;
        if (sortBy) query.sort = sortBy;
        if (direction) query.direction = direction;
        if (quickFilterValue) query.quick_filter = quickFilterValue;

        router.get(route('users.index'), query, {
            preserveState: true,
            replace: true,
        });
    };

    const handleQuickFilterChange = (val) => {
        handleSearch(search, val);
    };

    // Update filters when roles or sorts change
    useEffect(() => {
        if (
            search === (filters?.search || '') &&
            roleFilter === (filters?.role || '') &&
            sortBy === (filters?.sort || 'created_at') &&
            direction === (filters?.direction || 'desc')
        )
            return;

        handleSearch(search);
    }, [roleFilter, sortBy, direction]);

    const columns = useMemo(
        () => [
            {
                header: 'User',
                accessorKey: 'first_name', // Sort key
                cell: (info) => (
                    <TableCellStack
                        primary={`${info.row.original.first_name} ${info.row.original.last_name}`}
                        secondary={`@${info.row.original.username}`}
                    />
                ),
                enableSorting: true,
            },
            {
                header: 'Role',
                accessorKey: 'role',
                cell: (info) => (
                    <TableCellPrimary>
                        {formatLabel(info.row.original.role || info.row.original.role_relation?.role_name)}
                    </TableCellPrimary>
                ),
                enableSorting: false,
            },
            {
                header: 'Department',
                accessorKey: 'department_name',
                cell: (info) => (
                    <TableCellPrimary className="text-muted">
                        {info.row.original.department_name || '—'}
                    </TableCellPrimary>
                ),
                enableSorting: false,
            },
            {
                header: 'Email',
                accessorKey: 'email',
                cell: (info) => <TableCellPrimary className="text-muted">{info.getValue()}</TableCellPrimary>,
                enableSorting: true,
            },
            {
                header: 'Status',
                accessorKey: 'is_active',
                cell: (info) => <StatusBadge status={info.getValue() ? 'active' : 'inactive'} />,
                enableSorting: true,
            },
            {
                header: 'Actions',
                id: 'actions',
                headerClassName: 'pe-5 text-end',
                cell: (info) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'eye',
                                label: 'View profile',
                                href: route('users.show', info.row.original.user_id),
                            },
                            {
                                icon: 'edit',
                                label: 'Edit permissions',
                                href: route('users.edit', info.row.original.user_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [sortBy, direction],
    );

    return (
        <AuthenticatedLayout headerTitle="Staff & Access" breadcrumbs={[{ label: 'Users Registry', active: true }]}>
            <Head title="Users Registry" />

            <StatCardGrid items={statItems} cols={3} />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                filterGroups={[
                    {
                        id: 'role',
                        label: 'Role',
                        emptyLabel: 'All roles',
                        value: roleFilter,
                        onChange: (val) => setRoleFilter(val || ''),
                        options: roles.map((r) => ({
                            label: formatLabel(r.role_name),
                            value: r.role_name,
                        })),
                    },
                ]}
                actions={[{ label: 'Create user', icon: 'user-plus', href: route('users.create') }]}
                bulkActions={[
                    {
                        label: 'Activate selected',
                        icon: 'check-circle',
                        onClick: () => handleBulkAction('activate'),
                    },
                    {
                        label: 'Deactivate selected',
                        icon: 'user-slash',
                        onClick: () => handleBulkAction('deactivate'),
                        color: 'warning',
                    },
                    {
                        label: 'Delete selected',
                        icon: 'trash-alt',
                        onClick: () => handleBulkAction('delete'),
                        color: 'danger',
                    },
                ]}
                selectionCount={selectedIds.length}
            />

            <div className="py-0">
                <DashboardSearch
                    placeholder="Search by name, email, or username..."
                    value={search}
                    onChange={setSearch}
                    onSubmit={handleSearch}
                    onFilterChange={handleQuickFilterChange}
                    filters={[
                        { label: 'Active', value: 'active' },
                        { label: 'Inactive', value: 'inactive' },
                        { label: 'Doctors', value: 'doctor' },
                        { label: 'Nurses', value: 'nurse' },
                        { label: 'Admins', value: 'admin' },
                    ]}
                />

                {viewMode === 'list' ? (
                    <RegistryTablePanel
                        title="Staff registry"
                        icon="user-md"
                        data={users.data}
                        columns={columns}
                        pagination={users}
                        onSort={(columnId) => {
                            if (
                                columnId === 'first_name' ||
                                columnId === 'email' ||
                                columnId === 'created_at' ||
                                columnId === 'last_name' ||
                                columnId === 'is_active'
                            ) {
                                if (sortBy === columnId) {
                                    setDirection(direction === 'asc' ? 'desc' : 'asc');
                                } else {
                                    setSortBy(columnId);
                                    setDirection('asc');
                                }
                            }
                        }}
                        sortColumn={sortBy}
                        sortDirection={direction}
                        emptyMessage="No users found."
                        selectable={true}
                        selectedIds={selectedIds}
                        onSelectionChange={setSelectedIds}
                        idField="user_id"
                    />
                ) : (
                    <div className="tibu-row gap-6">
                        {users.data.length > 0 ? (
                            <>
                                {users.data.map((user) => (
                                    <div key={user.user_id} className="col-span-12 md:col-span-4 lg:col-span-3">
                                        <div className="tibu-card shadow-sm border-0 rounded-2xl h-full text-center p-6 bg-surface">
                                            <div className="mx-auto mb-6">
                                                <UserAvatar user={user} size="xl" showStatus={true} />
                                            </div>
                                            <h5 className="font-semibold text-ink mb-1">
                                                {user.first_name} {user.last_name}
                                            </h5>
                                            <p className="text-muted text-xs font-semibold mb-4">@{user.username}</p>
                                            <div className="mb-4 flex flex-col gap-1 items-center">
                                                <Tag tone="brand" className="capitalize">
                                                    {formatLabel(user.role || user.role_relation?.role_name)}
                                                </Tag>
                                                {user.department_name && (
                                                    <span className="mt-1 text-xs font-semibold text-muted">
                                                        {user.department_name}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-sm text-muted mb-6 truncate px-2">{user.email}</div>
                                            <div className="mt-auto pt-2">
                                                <Link
                                                    href={route('users.show', user.user_id)}
                                                    className={cx(BUTTON_ACCENT_SM, 'w-full justify-center')}
                                                >
                                                    View profile
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                {/* Pagination for Grid View */}
                                <div className="col-span-12 mt-6">
                                    <PaginationFooter pagination={users} />
                                </div>
                            </>
                        ) : (
                            <div className="col-span-12">
                                <EmptyState framed icon="users-slash" title="No users found" />
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
