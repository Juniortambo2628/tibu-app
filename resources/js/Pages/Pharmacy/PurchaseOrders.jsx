import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import { useMemo, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary } from '@/Ui/TableCells';
import { formatCurrency } from '@/Utils/formatUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON_DANGER } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import FormSelect from '@/Ui/FormSelect';

export default function PurchaseOrders({ orders, lowStockMedications }) {
    const confirmAction = useConfirmAction();
    const [showModal, setShowModal] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        medication_id: lowStockMedications?.[0]?.medication_id || '',
        quantity: '',
        supplier_name: 'Global Pharma Distributors',
        estimated_cost: '',
    });

    const openCreateModal = () => {
        reset();
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        reset();
    };

    const submit = (e) => {
        e.preventDefault();
        post(route('pharmacy.po.store'), {
            onSuccess: () => closeModal(),
        });
    };

    const updateStatus = async (id, newStatus) => {
        if (await confirmAction(`Mark this order as ${newStatus}?`)) {
            router.put(route('pharmacy.po.update-status', id), { status: newStatus });
        }
    };

    const columns = useMemo(
        () => [
            {
                header: 'PO Number',
                accessorKey: 'order_number',
                cell: ({ row }) => <TableCellPrimary>{row.original.order_number}</TableCellPrimary>,
            },
            {
                header: 'Medication',
                accessorKey: 'medication_name',
                cell: ({ row }) => <TableCellPrimary>{row.original.medication_name}</TableCellPrimary>,
            },
            {
                header: 'Quantity',
                accessorKey: 'quantity',
                cell: ({ row }) => <TableCellPrimary>{row.original.quantity} units</TableCellPrimary>,
            },
            {
                header: 'Supplier',
                accessorKey: 'supplier_name',
                cell: ({ row }) => (
                    <TableCellPrimary className="text-muted">{row.original.supplier_name}</TableCellPrimary>
                ),
            },
            {
                header: 'Est. Cost',
                accessorKey: 'estimated_cost',
                cell: ({ row }) => <TableCellPrimary>{formatCurrency(row.original.estimated_cost)}</TableCellPrimary>,
            },
            {
                header: 'Status',
                accessorKey: 'status',
                cell: ({ row }) => <StatusBadge status={row.original.status} />,
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => {
                    const order = row.original;
                    if (order.status === 'received' || order.status === 'cancelled') {
                        return null;
                    }

                    const actions = [];
                    if (order.status === 'pending') {
                        actions.push({
                            icon: 'truck',
                            label: 'Mark ordered',
                            onClick: () => updateStatus(order.id, 'ordered'),
                            color: 'info',
                        });
                    }
                    if (order.status === 'ordered') {
                        actions.push({
                            icon: 'box-open',
                            label: 'Mark received',
                            onClick: () => updateStatus(order.id, 'received'),
                            color: 'success',
                        });
                    }
                    actions.push({
                        icon: 'times',
                        label: 'Cancel order',
                        onClick: () => updateStatus(order.id, 'cancelled'),
                        color: 'danger',
                    });

                    return <TableActions actions={actions} />;
                },
            },
        ],
        [lowStockMedications],
    );

    return (
        <AuthenticatedLayout
            headerTitle="Medicine Purchase Orders"
            breadcrumbs={[
                { label: 'Pharmacy', url: route('pharmacy.inventory') },
                { label: 'Purchase Orders', active: true },
            ]}
        >
            <Head title="Pharmacy Purchase Orders" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Create purchase order',
                        icon: 'plus',
                        onClick: openCreateModal,
                    },
                ]}
            />

            <div className="py-0">
                <div className="tibu-row gap-6 mb-6">
                    <div className="col-span-12 md:col-span-12">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface p-6">
                            <h6 className="font-semibold mb-4 text-muted">Low Stock Alerts (&lt;= 20 units)</h6>
                            {lowStockMedications && lowStockMedications.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {lowStockMedications.map((med) => (
                                        <div
                                            key={med.medication_id}
                                            className="flex items-center gap-2 rounded-full border border-red-100 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                                        >
                                            <span>
                                                {med.medication_name} ({med.stock_quantity} left)
                                            </span>
                                            <button
                                                onClick={() => {
                                                    setData((prev) => ({
                                                        ...prev,
                                                        medication_id: med.medication_id,
                                                        supplier_name: 'Global Pharma Distributors',
                                                        quantity: 100,
                                                        estimated_cost: (med.price_per_unit * 100 * 0.8).toFixed(0), // 20% bulk discount estimate
                                                    }));
                                                    setShowModal(true);
                                                }}
                                                className={BUTTON_DANGER}
                                                style={{ width: '16px', height: '16px', fontSize: '10px' }}
                                                title="Quick order 100 units"
                                            >
                                                +
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-muted mb-0 text-sm">
                                    No low stock items. All stock levels look healthy!
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                <RegistryTablePanel
                    title="Purchase orders"
                    icon="shopping-cart"
                    columns={columns}
                    data={orders.data || []}
                    pagination={orders}
                    emptyMessage="No purchase orders found."
                />
            </div>

            <Modal show={showModal} onClose={closeModal} maxWidth="lg">
                <form onSubmit={submit}>
                    <ModalHeader
                        title="New purchase order"
                        subtitle="The estimate starts at 80% of the selling price; change it to the supplier's quote."
                        icon="truck"
                        onClose={closeModal}
                    />
                    <ModalBody>
                        <div className="mb-4">
                            <label className="mb-1.5 block text-sm font-medium text-ink">Medicine</label>
                            <FormSelect
                                invalid={!!errors.medication_id}
                                placeholder={null}
                                value={data.medication_id}
                                onChange={(e) => {
                                    const selectedId = e.target.value;
                                    const med = lowStockMedications?.find(
                                        (m) => m.medication_id === Number(selectedId),
                                    );
                                    setData((prev) => ({
                                        ...prev,
                                        medication_id: selectedId,
                                        estimated_cost: med
                                            ? (med.price_per_unit * (prev.quantity || 1) * 0.8).toFixed(0)
                                            : prev.estimated_cost,
                                    }));
                                }}
                                required
                            >
                                <option value="">Choose a medicine</option>
                                {lowStockMedications?.map((med) => (
                                    <option key={med.medication_id} value={med.medication_id}>
                                        {med.medication_name} ({med.strength} {med.unit}) - Stock: {med.stock_quantity}
                                    </option>
                                ))}
                            </FormSelect>
                            {errors.medication_id && (
                                <div className="mt-1 text-sm text-red-700">{errors.medication_id}</div>
                            )}
                        </div>

                        <div className="tibu-row gap-4 mb-4">
                            <div className="col-span-12 md:col-span-6">
                                <label className="mb-1.5 block text-sm font-medium text-ink">Quantity to order</label>
                                <TextInput
                                    type="number"
                                    invalid={!!errors.quantity}
                                    value={data.quantity}
                                    onChange={(e) => {
                                        const qty = e.target.value;
                                        const med = lowStockMedications?.find(
                                            (m) => m.medication_id === Number(data.medication_id),
                                        );
                                        setData((prev) => ({
                                            ...prev,
                                            quantity: qty,
                                            estimated_cost: med
                                                ? (med.price_per_unit * Number(qty) * 0.8).toFixed(0)
                                                : prev.estimated_cost,
                                        }));
                                    }}
                                    required
                                    min="1"
                                />
                                {errors.quantity && <div className="mt-1 text-sm text-red-700">{errors.quantity}</div>}
                            </div>
                            <div className="col-span-12 md:col-span-6">
                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                    Estimated cost (KES)
                                </label>
                                <TextInput
                                    type="number"
                                    invalid={!!errors.estimated_cost}
                                    value={data.estimated_cost}
                                    onChange={(e) => setData('estimated_cost', e.target.value)}
                                    required
                                    min="0"
                                />
                                {errors.estimated_cost && (
                                    <div className="mt-1 text-sm text-red-700">{errors.estimated_cost}</div>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-sm font-medium text-ink">Supplier name</label>
                            <TextInput
                                type="text"
                                invalid={!!errors.supplier_name}
                                value={data.supplier_name}
                                onChange={(e) => setData('supplier_name', e.target.value)}
                                required
                            />
                            {errors.supplier_name && (
                                <div className="mt-1 text-sm text-red-700">{errors.supplier_name}</div>
                            )}
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <FormActions submitLabel="Submit order" processing={processing} onCancel={closeModal} />
                    </ModalFooter>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

PurchaseOrders.layout = AuthenticatedLayout.persistent;
