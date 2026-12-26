import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import DashboardSearch from '@/Ui/DashboardSearch';
import PaginationFooter from '@/Ui/PaginationFooter';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import GridCardActions from '@/Ui/GridCardActions';
import StatusBadge from '@/Ui/StatusBadge';
import { formatNumber } from '@/Utils/formatUtils';
import StatCardGrid from '@/Ui/StatCardGrid';
import { useState, useMemo } from 'react';
import useSelectionState from '@/Hooks/useSelectionState';
import useViewToggle from '@/Hooks/useViewToggle';
import useConfirmAction from '@/Hooks/useConfirmAction';
import EmptyState from '@/Ui/EmptyState';
import Tag from '@/Ui/Tag';
import { CHECKBOX } from '@/Ui/DashboardTable';
import Icon from '@/Ui/Icon';

export default function TestsCatalog({ tests, auth, filters, categories, stats }) {
    const confirmAction = useConfirmAction();
    const [search, setSearch] = useState(filters.search || '');
    const [quickFilter, setQuickFilter] = useState(filters.category || '');
    const { viewMode, handleViewChange } = useViewToggle({ storageKey: 'lab_tests_view', defaultView: 'list' });
    const {
        selectedIds: selectedTests,
        selectAll,
        selectNone,
        toggleSelection,
        isSelected,
    } = useSelectionState({ idField: 'test_type_id' });

    const statItems = useMemo(
        () => [
            {
                label: 'Total Protocols',
                value: stats?.total ?? 0,
                icon: 'vials',
                color: 'primary',
            },
            {
                label: 'Active Visibility',
                value: stats?.active ?? 0,
                icon: 'eye',
                color: 'success',
            },
            {
                label: 'Inactive / Hidden',
                value: stats?.inactive ?? 0,
                icon: 'eye-slash',
                color: 'danger',
            },
        ],
        [stats],
    );

    const isAdmin = auth.user.role === 'admin' || auth.user.role === 'lab_technician';

    const handleSort = (column) => {
        const direction = filters.sort === column && filters.direction === 'asc' ? 'desc' : 'asc';
        router.get(
            route('lab.tests'),
            { ...filters, sort: column, direction },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleToggleStatus = async (id) => {
        if (await confirmAction('Change visibility of this test type?')) {
            router.delete(route('lab-tests.destroy', id), {
                preserveScroll: true,
            });
        }
    };

    const handleCategoryChange = (val) => {
        setQuickFilter(val || '');
        router.get(
            route('lab.tests'),
            { ...filters, category: val || '' },
            { preserveState: true, preserveScroll: true },
        );
    };

    const columns = useMemo(() => {
        const cols = [
            {
                id: 'select',
                header: () => (
                    <input
                        type="checkbox"
                        aria-label="Select all tests"
                        className={CHECKBOX}
                        onChange={(e) => (e.target.checked ? selectAll(tests.data) : selectNone())}
                        checked={selectedTests.length === tests.data.length && tests.data.length > 0}
                    />
                ),
                cell: ({ row }) => (
                    <input
                        type="checkbox"
                        aria-label={`Select ${row.original.test_name}`}
                        className={CHECKBOX}
                        checked={isSelected(row.original.test_type_id)}
                        onChange={() => toggleSelection(row.original.test_type_id)}
                    />
                ),
            },
            {
                header: 'Test Name',
                accessorKey: 'test_name',
                enableSorting: true,
                cell: ({ row }) => (
                    <div className="flex items-center">
                        <div className="size-9 shrink-0 bg-accent/5 text-accent rounded-full flex items-center justify-center mr-4 border border-accent/20 shadow-sm">
                            <Icon name="flask" className="text-xs" />
                        </div>
                        <div>
                            <div className="font-semibold text-ink">{row.original.test_name}</div>
                            <div className="text-xs text-muted font-semibold">{row.original.category}</div>
                        </div>
                    </div>
                ),
            },
            {
                header: 'Description',
                accessorKey: 'description',
                cell: ({ row }) => (
                    <span className="text-sm text-muted line-clamp-1 font-medium">
                        {row.original.description || 'Standard diagnostic protocol.'}
                    </span>
                ),
            },
            {
                header: 'Price',
                accessorKey: 'price',
                enableSorting: true,
                cell: ({ row }) => (
                    <div className="font-semibold text-ink">
                        <span className="text-muted text-xs mr-1">Ksh.</span>
                        {formatNumber(row.original.price || 0)}
                    </div>
                ),
            },
            {
                header: 'Status',
                accessorKey: 'is_active',
                enableSorting: true,
                cell: ({ row }) => <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />,
            },
        ];

        if (isAdmin) {
            cols.push({
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'edit',
                                label: 'Edit protocol',
                                href: route('lab-tests.edit', row.original.test_type_id),
                            },
                            {
                                icon: row.original.is_active ? 'eye-slash' : 'eye',
                                label: row.original.is_active ? 'Deactivate' : 'Activate',
                                onClick: () => handleToggleStatus(row.original.test_type_id),
                                color: row.original.is_active ? 'danger' : 'success',
                            },
                            { isDivider: true },
                            {
                                icon: 'history',
                                label: 'Audit logs',
                                href: route('lab.tests'),
                                color: 'info',
                            },
                        ]}
                    />
                ),
            });
        }

        return cols;
    }, [tests.data, selectedTests, isAdmin]);

    const handleSearch = (val) => {
        setSearch(val);
        router.get(route('lab.tests'), { ...filters, search: val }, { preserveState: true, preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            headerTitle="Laboratory Test Catalog"
            breadcrumbs={[
                { label: 'Lab', url: route('lab.index') },
                { label: 'Tests', active: true },
            ]}
        >
            <Head title="Lab Tests" />

            <StatCardGrid items={statItems} cols={3} />

            <UnifiedToolbar
                viewMode={viewMode}
                onViewModeChange={handleViewChange}
                filterGroups={[
                    {
                        id: 'category',
                        label: 'Category',
                        emptyLabel: 'All categories',
                        value: quickFilter,
                        onChange: handleCategoryChange,
                        options: categories.map((c) => ({ label: c, value: c })),
                    },
                ]}
                actions={[
                    isAdmin && {
                        label: 'New protocol',
                        icon: 'plus',
                        href: route('lab-tests.create'),
                    },
                    {
                        label: 'Lab requests',
                        icon: 'vial',
                        href: route('lab.index'),
                        color: 'gray',
                    },
                ].filter(Boolean)}
                bulkActions={[
                    { label: 'Print batch', icon: 'print', onClick: () => {} },
                    { label: 'Update prices', icon: 'tag', onClick: () => {} },
                    { label: 'Remove selected', icon: 'trash-alt', onClick: () => {}, color: 'danger' },
                ]}
                selectionCount={selectedTests.length}
            />

            <div className="px-0">
                <DashboardSearch
                    placeholder="Search test catalog by name or description..."
                    value={search}
                    onChange={setSearch}
                    onSubmit={handleSearch}
                    onFilterChange={handleCategoryChange}
                    filters={categories.map((c) => ({ label: c, value: c }))}
                />

                {viewMode === 'list' ? (
                    <RegistryTablePanel
                        title="Test catalog"
                        icon="vials"
                        columns={columns}
                        data={tests.data}
                        pagination={tests}
                        onSort={handleSort}
                        sortColumn={filters.sort}
                        sortDirection={filters.direction}
                        emptyMessage="No lab tests match your search criteria."
                    />
                ) : (
                    <div className="tibu-row gap-6">
                        {tests.data.length > 0 ? (
                            <>
                                {tests.data.map((test) => (
                                    <div key={test.test_type_id} className="col-span-12 md:col-span-6 lg:col-span-4">
                                        <div
                                            className={`tibu-card h-full shadow-sm border-0 rounded-2xl overflow-hidden bg-surface ${isSelected(test.test_type_id) ? 'ring-2 ring-accent/50' : ''}`}
                                        >
                                            <div className="p-6 relative">
                                                <div className="absolute top-0 right-0 m-6">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Select ${test.test_name}`}
                                                        className={CHECKBOX}
                                                        checked={isSelected(test.test_type_id)}
                                                        onChange={() => toggleSelection(test.test_type_id)}
                                                    />
                                                </div>
                                                <div className="flex items-center mb-6">
                                                    <div className="shrink-0 h-8 w-8 bg-accent/5 text-accent rounded-2xl flex items-center justify-center mr-4 border border-accent/20">
                                                        <Icon name="flask" className="text-lg" />
                                                    </div>
                                                    <div>
                                                        <h6 className="mb-0 font-semibold text-ink">
                                                            {test.test_name}
                                                        </h6>
                                                        <Tag tone="neutral" className="mt-1">
                                                            {test.category || 'General'}
                                                        </Tag>
                                                    </div>
                                                </div>
                                                <div className="bg-tint p-4 rounded-xl mb-6 border border-tone-100">
                                                    <p className="text-sm text-body mb-0 line-clamp-2 italic">
                                                        "
                                                        {test.description || 'Standard laboratory diagnostic protocol.'}
                                                        "
                                                    </p>
                                                </div>
                                                <div className="flex justify-between items-center mt-auto pt-2">
                                                    <div className="flex flex-col">
                                                        <span className="text-xs text-muted font-semibold">
                                                            Protocol Fee
                                                        </span>
                                                        <span className="font-semibold text-ink text-lg">
                                                            Ksh. {formatNumber(test.price || 0)}
                                                        </span>
                                                    </div>
                                                    <GridCardActions
                                                        actions={[
                                                            {
                                                                icon: 'edit',
                                                                label: 'Edit protocol',
                                                                href: route('lab-tests.edit', test.test_type_id),
                                                            },
                                                        ]}
                                                        className="border-0 pt-2"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                {/* Pagination for Grid View */}
                                <div className="col-span-12 mt-6">
                                    <PaginationFooter pagination={tests} />
                                </div>
                            </>
                        ) : (
                            <div className="col-span-12">
                                <EmptyState
                                    framed
                                    icon="search-minus"
                                    title="No results found"
                                    message="Try adjusting your search filters."
                                />
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

TestsCatalog.layout = AuthenticatedLayout.persistent;
