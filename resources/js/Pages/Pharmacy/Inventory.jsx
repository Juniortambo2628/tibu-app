import { SegmentedControl } from '@okjt/ui';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import DashboardSearch from '@/Ui/DashboardSearch';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary } from '@/Ui/TableCells';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import { toDate } from '@/Utils/dateUtils';

export default function Inventory({ inventory, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [showModal, setShowModal] = useState(false);
    const [selectedMed, setSelectedMed] = useState(null);

    const { data, setData, post, processing, reset } = useForm({
        medication_id: '',
        quantity: '',
        type: 'add',
        notes: '',
        expiry_date: '',
    });

    const handleSearch = (searchValue, quickFilterValue = filters?.quick_filter) => {
        router.get(
            route('pharmacy.inventory'),
            { search: searchValue, quick_filter: quickFilterValue },
            { preserveState: true },
        );
    };

    const handleQuickFilterChange = (val) => {
        handleSearch(search, val);
    };

    const openUpdateModal = (item) => {
        setSelectedMed(item);
        setData({
            medication_id: item.medication_id,
            quantity: '',
            type: 'add',
            notes: '',
            expiry_date: item.expiry_date || '',
        });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setSelectedMed(null);
        reset();
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('pharmacy.inventory.update-stock'), {
            onSuccess: () => closeModal(),
        });
    };

    const columns = useMemo(
        () => [
            {
                header: 'Medicine Name',
                accessorKey: 'medication_name',
                cell: ({ row }) => <TableCellPrimary>{row.original.medication_name || 'N/A'}</TableCellPrimary>,
            },
            {
                header: 'Type',
                accessorKey: 'medication_type',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">
                        {row.original.medication_type || 'General'}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Stock Level',
                accessorKey: 'stock_quantity',
                cell: ({ row }) => (
                    <TableCellPrimary>
                        {row.original.stock_quantity ?? 0} {row.original.unit || 'units'}
                    </TableCellPrimary>
                ),
            },
            {
                header: 'Expiry Date',
                accessorKey: 'expiry_date',
                cell: ({ row }) => {
                    const expiry = row.original.expiry_date;
                    if (!expiry) return <TableCellPrimary className="text-muted">—</TableCellPrimary>;

                    const expDate = toDate(expiry);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    expDate.setHours(0, 0, 0, 0);

                    const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
                    let label = expiry;
                    if (diffDays < 0) label = `${expiry} (Expired)`;
                    else if (diffDays <= 90) label = `${expiry} (${diffDays} days left)`;

                    return (
                        <TableCellPrimary
                            className={diffDays < 0 ? 'text-red-700' : diffDays <= 90 ? 'text-amber-700' : ''}
                        >
                            {label}
                        </TableCellPrimary>
                    );
                },
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => {
                    const stock = row.original.stock_quantity ?? 0;
                    const status = stock === 0 ? 'out_of_stock' : stock < 50 ? 'low_stock' : 'in_stock';
                    return <StatusBadge status={status} />;
                },
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'boxes',
                                label: 'Update stock',
                                onClick: () => openUpdateModal(row.original),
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
            headerTitle="Stock & Supply"
            breadcrumbs={[
                { label: 'Pharmacy', active: false },
                { label: 'Inventory', active: true },
            ]}
        >
            <Head title="Pharmacy Inventory" />

            <DashboardSearch
                placeholder="Search inventory (e.g. Paracetamol, Cough Syrup...)"
                value={search}
                onChange={setSearch}
                onSubmit={handleSearch}
                onFilterChange={handleQuickFilterChange}
                filters={[
                    { label: 'Low Stock', value: 'low_stock' },
                    { label: 'Out of Stock', value: 'out_of_stock' },
                ]}
            />

            <div className="py-0">
                <RegistryTablePanel
                    title="Inventory registry"
                    icon="boxes"
                    columns={columns}
                    data={inventory.data || []}
                    pagination={inventory}
                    emptyMessage="No inventory items found."
                />
            </div>

            <Modal show={showModal} onClose={closeModal} maxWidth="md">
                <form onSubmit={submit}>
                    <ModalHeader
                        title="Update stock"
                        subtitle={selectedMed?.medication_name}
                        icon="boxes-stacked"
                        onClose={closeModal}
                    />
                    <ModalBody>
                        <div className="mb-4">
                            <label className="mb-1.5 block text-sm font-medium text-ink">Action Type</label>
                            <SegmentedControl
                                aria-label="Action type"
                                value={data.type}
                                onChange={(value) => setData('type', value)}
                                options={[
                                    { value: 'add', label: 'Add to current stock' },
                                    { value: 'set', label: 'Set the exact amount' },
                                ]}
                            />
                        </div>

                        <div className="mb-4">
                            <label className="mb-1.5 block text-sm font-medium text-ink">
                                Quantity ({selectedMed?.unit})
                            </label>
                            <TextInput
                                type="number"
                                value={data.quantity}
                                onChange={(e) => setData('quantity', e.target.value)}
                                required
                            />
                        </div>

                        <div className="mb-4">
                            <label className="mb-1.5 block text-sm font-medium text-ink">Expiry Date (Optional)</label>
                            <TextInput
                                type="date"
                                value={data.expiry_date || ''}
                                onChange={(e) => setData('expiry_date', e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink">Notes or reason</label>
                            <TextArea
                                rows={2}
                                placeholder="e.g. New stock delivery, Correction..."
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                            />
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <FormActions submitLabel="Update stock" processing={processing} onCancel={closeModal} />
                    </ModalFooter>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

Inventory.layout = AuthenticatedLayout.persistent;
