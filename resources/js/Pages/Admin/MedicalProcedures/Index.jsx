import TaxableField from '@/Components/TaxableField';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, router } from '@inertiajs/react';
import { useState, useMemo, useCallback } from 'react';
import RegistryTablePanel from '@/Ui/RegistryTablePanel';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import TableActions from '@/Ui/TableActions';
import StatusBadge from '@/Ui/StatusBadge';
import { TableCellPrimary, TableCellStack } from '@/Ui/TableCells';
import { formatCurrency } from '@/Utils/formatUtils';
import { toast } from 'react-hot-toast';
import useConfirmAction from '@/Hooks/useConfirmAction';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';

export default function Index({ procedures }) {
    const confirmAction = useConfirmAction();
    const [isEditing, setIsEditing] = useState(false);
    const [showModal, setShowModal] = useState(false);

    const {
        data,
        setData,
        post,
        put,
        delete: destroy,
        processing,
        errors,
        reset,
    } = useForm({
        procedure_id: null,
        name: '',
        description: '',
        category: 'surgery',
        standard_fee: '',
        taxable: false,
    });

    const openModal = useCallback(
        (procedure = null) => {
            if (procedure) {
                setIsEditing(true);
                setData({
                    procedure_id: procedure.procedure_id,
                    name: procedure.name,
                    description: procedure.description || '',
                    category: procedure.category,
                    standard_fee: procedure.standard_fee,
                    taxable: !!procedure.taxable,
                });
            } else {
                setIsEditing(false);
                reset();
            }
            setShowModal(true);
        },
        [setData, reset],
    );

    const closeModal = () => {
        setShowModal(false);
        reset();
        setIsEditing(false);
    };

    const submitForm = (e) => {
        e.preventDefault();
        if (isEditing) {
            put(route('medical-procedures.update', data.procedure_id), {
                onSuccess: () => {
                    closeModal();
                    toast.success('Procedure updated successfully!');
                },
                onError: () => toast.error('Failed to update procedure.'),
            });
        } else {
            post(route('medical-procedures.store'), {
                onSuccess: () => {
                    closeModal();
                    toast.success('New procedure created successfully!');
                },
                onError: () => toast.error('Failed to create procedure.'),
            });
        }
    };

    const toggleStatus = useCallback((id) => {
        router.post(
            route('medical-procedures.toggle', id),
            {},
            {
                onSuccess: () => toast.success('Status updated!'),
                onError: () => toast.error('Failed to update status.'),
            },
        );
    }, []);

    const deleteProcedure = useCallback(
        async (id) => {
            if (await confirmAction('Delete this procedure?')) {
                destroy(route('medical-procedures.destroy', id), {
                    onSuccess: () => toast.success('Procedure deleted successfully!'),
                    onError: () => toast.error('Failed to delete procedure.'),
                });
            }
        },
        [destroy],
    );

    const columns = useMemo(
        () => [
            {
                header: 'Name & Description',
                accessorKey: 'name',
                cell: ({ row }) => (
                    <TableCellStack
                        primary={row.original.name}
                        secondary={row.original.description || 'No description provided'}
                    />
                ),
            },
            {
                header: 'Category',
                accessorKey: 'category',
                cell: ({ row }) => <TableCellPrimary>{row.original.category}</TableCellPrimary>,
            },
            {
                header: 'Standard fee',
                accessorKey: 'standard_fee',
                cell: ({ row }) => <TableCellPrimary>{formatCurrency(row.original.standard_fee)}</TableCellPrimary>,
            },
            {
                header: 'Status',
                accessorKey: 'is_active',
                cell: ({ row }) => (
                    <button
                        type="button"
                        aria-label={`${row.original.is_active ? 'Deactivate' : 'Activate'} ${row.original.name}`}
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={() => toggleStatus(row.original.procedure_id)}
                    >
                        <StatusBadge status={row.original.is_active ? 'active' : 'inactive'} />
                    </button>
                ),
            },
            {
                header: 'Actions',
                id: 'actions',
                cell: ({ row }) => (
                    <TableActions
                        actions={[
                            {
                                icon: 'edit',
                                label: 'Edit procedure',
                                onClick: () => openModal(row.original),
                                color: 'warning',
                            },
                            {
                                icon: 'trash-alt',
                                label: 'Delete procedure',
                                color: 'danger',
                                onClick: () => deleteProcedure(row.original.procedure_id),
                            },
                        ]}
                    />
                ),
            },
        ],
        [openModal, deleteProcedure, toggleStatus],
    );

    return (
        <AuthenticatedLayout
            headerTitle="Service and procedure catalog"
            breadcrumbs={[
                { label: 'Settings', url: route('admin.settings.index') },
                { label: 'Procedure catalog', active: true },
            ]}
        >
            <Head title="Service and procedure catalog" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Add procedure',
                        icon: 'plus',
                        onClick: () => openModal(),
                    },
                ]}
            />

            <div className="py-0">
                <RegistryTablePanel
                    title="Procedure catalog"
                    icon="notes-medical"
                    columns={columns}
                    data={procedures}
                    emptyMessage="No procedures found in the catalog."
                />
            </div>

            <Modal show={showModal} onClose={closeModal} maxWidth="lg">
                <form onSubmit={submitForm}>
                    <ModalHeader
                        title={isEditing ? 'Edit procedure' : 'Add a procedure'}
                        subtitle="Procedures and their standard fees appear on consultations and invoices."
                        icon="stethoscope"
                        onClose={closeModal}
                    />
                    <ModalBody>
                        <div className="tibu-row gap-4">
                            <FormField
                                label="Procedure name"
                                htmlFor="proc_name"
                                error={errors.name}
                                required
                                className="col-span-12"
                            >
                                <TextInput
                                    id="proc_name"
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    required
                                />
                            </FormField>
                            <FormField
                                label="Description"
                                htmlFor="proc_description"
                                error={errors.description}
                                className="col-span-12"
                            >
                                <TextArea
                                    id="proc_description"
                                    rows={2}
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                />
                            </FormField>
                            <FormField
                                label="Category"
                                htmlFor="proc_category"
                                error={errors.category}
                                required
                                className="col-span-12 md:col-span-6"
                            >
                                <FormSelect
                                    id="proc_category"
                                    placeholder={null}
                                    value={data.category}
                                    onChange={(e) => setData('category', e.target.value)}
                                    required
                                >
                                    <option value="surgery">Surgery</option>
                                    <option value="consultation">Consultation</option>
                                    <option value="imaging">Imaging and radiology</option>
                                    <option value="lab">Lab services</option>
                                    <option value="maternity">Maternity</option>
                                    <option value="nursing">Nursing care</option>
                                    <option value="other">Other</option>
                                </FormSelect>
                            </FormField>
                            <FormField
                                label="Standard fee (KES)"
                                htmlFor="proc_fee"
                                error={errors.standard_fee}
                                required
                                className="col-span-12 md:col-span-6"
                            >
                                <TextInput
                                    id="proc_fee"
                                    type="number"
                                    step="0.01"
                                    value={data.standard_fee}
                                    onChange={(e) => setData('standard_fee', e.target.value)}
                                    required
                                />
                            </FormField>
                            <TaxableField
                                className="col-span-12"
                                checked={data.taxable}
                                onChange={(taxable) => setData('taxable', taxable)}
                            />
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <FormActions
                            submitLabel={isEditing ? 'Save changes' : 'Add procedure'}
                            processing={processing}
                            onCancel={closeModal}
                        />
                    </ModalFooter>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;
