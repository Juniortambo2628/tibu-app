import TaxableField from '@/Components/TaxableField';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm } from '@inertiajs/react';
import PaginationFooter from '@/Ui/PaginationFooter';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import FormSelect from '@/Ui/FormSelect';
import Modal, { ModalBody, ModalFooter, ModalHeader } from '@/Ui/Modal';
import TextInput from '@/Ui/TextInput';
import DashboardSearch from '@/Ui/DashboardSearch';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { useState } from 'react';
import { formatCurrency } from '@/Utils/formatUtils';
import useConfirmAction from '@/Hooks/useConfirmAction';
import { BUTTON_SM } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const MEDICATION_TYPES = ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Pessaries', 'General'];

export default function Medicines({ medicines, filters }) {
    const confirmAction = useConfirmAction();
    const [search, setSearch] = useState(filters?.search || '');
    const [showModal, setShowModal] = useState(false);
    const [editingMed, setEditingMed] = useState(null);

    const { data, setData, post, put, processing, errors, reset } = useForm({
        medication_name: '',
        medication_type: 'Tablet',
        strength: '',
        unit: 'Pills',
        price_per_unit: '',
        description: '',
        expiry_date: '',
        taxable: false,
    });

    const handleSearch = (searchValue, quickFilterValue = filters?.quick_filter) => {
        router.get(
            route('pharmacy.medicines'),
            { search: searchValue, quick_filter: quickFilterValue },
            { preserveState: true },
        );
    };

    const handleQuickFilterChange = (val) => {
        handleSearch(search, val);
    };

    const openCreateModal = () => {
        setEditingMed(null);
        reset();
        setShowModal(true);
    };

    const openEditModal = (med) => {
        setEditingMed(med);
        setData({
            medication_name: med.medication_name,
            medication_type: med.medication_type || 'Tablet',
            strength: med.strength || '',
            unit: med.unit || 'Pills',
            price_per_unit: med.price_per_unit || 0,
            description: med.description || '',
            expiry_date: med.expiry_date || '',
            taxable: !!med.taxable,
        });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingMed(null);
        reset();
    };

    const submit = (e) => {
        e.preventDefault();
        if (editingMed) {
            put(route('pharmacy.medicines.update', editingMed.medication_id), {
                onSuccess: () => closeModal(),
            });
        } else {
            post(route('pharmacy.medicines.store'), {
                onSuccess: () => closeModal(),
            });
        }
    };

    const deleteMed = async (id) => {
        if (await confirmAction('Remove this medicine?')) {
            router.delete(route('pharmacy.medicines.destroy', id));
        }
    };

    return (
        <AuthenticatedLayout
            headerTitle="Medication Catalog"
            breadcrumbs={[
                { label: 'Pharmacy', url: route('pharmacy.inventory') },
                { label: 'Medicines', active: true },
            ]}
        >
            <Head title="Medicines" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Add medicine',
                        icon: 'plus',
                        onClick: openCreateModal,
                    },
                ]}
            />

            <DashboardSearch
                placeholder="Search medication catalog..."
                value={search}
                onChange={setSearch}
                onSubmit={handleSearch}
                onFilterChange={handleQuickFilterChange}
                filters={[
                    { label: 'Tablets', value: 'Tablet' },
                    { label: 'Capsules', value: 'Capsule' },
                    { label: 'Syrups', value: 'Syrup' },
                    { label: 'Injections', value: 'Injection' },
                ]}
            />

            <div className="py-0">
                <div className="tibu-row gap-6">
                    {medicines.data && medicines.data.length > 0 ? (
                        medicines.data
                            .filter((med) => med !== null)
                            .map((med) => (
                                <div
                                    key={med.medication_id || `med-${Math.random()}`}
                                    className="col-span-12 md:col-span-3"
                                >
                                    <div className="tibu-card h-full shadow-sm border-0 rounded-2xl bg-surface overflow-hidden p-6 text-center">
                                        <div
                                            className="h-12 w-12 bg-emerald-50 text-emerald-700 rounded-full inline-flex items-center justify-center mb-4 mx-auto"
                                            style={{ width: '48px', height: '48px' }}
                                        >
                                            <Icon name="pills" className="text-lg" />
                                        </div>
                                        <h6 className="font-semibold mb-1">{med.medication_name}</h6>
                                        <p className="text-muted font-semibold text-xs mb-2">
                                            {med.medication_type || 'General'}
                                        </p>
                                        <div className="mt-auto">
                                            <small className="text-muted block mb-2">
                                                {med.strength} {med.unit}
                                            </small>
                                            <div className="text-accent font-semibold mb-2">
                                                {formatCurrency(med.price_per_unit || 0)}
                                            </div>
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => openEditModal(med)}
                                                    className={cx(BUTTON_SM, 'w-full justify-center')}
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    onClick={() => deleteMed(med.medication_id)}
                                                    className={cx(BUTTON_SM, 'text-red-700 w-full justify-center')}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                    ) : (
                        <div className="col-span-12 text-center py-12">
                            <p className="text-muted">No medicines available in the catalog.</p>
                        </div>
                    )}
                </div>

                <div className="mt-12">
                    <PaginationFooter pagination={medicines} card={false} />
                </div>
            </div>

            <Modal show={showModal} onClose={closeModal} maxWidth="lg">
                <form onSubmit={submit}>
                    <ModalHeader
                        title={editingMed ? 'Edit medicine' : 'Add a medicine'}
                        subtitle="Medicines in the catalogue can be prescribed and stocked."
                        icon="pills"
                        onClose={closeModal}
                    />
                    <ModalBody className="grid gap-4 sm:grid-cols-2">
                        <FormField
                            label="Medicine name"
                            htmlFor="med_name"
                            error={errors.medication_name}
                            required
                            className="sm:col-span-2"
                        >
                            <TextInput
                                id="med_name"
                                invalid={!!errors.medication_name}
                                value={data.medication_name}
                                onChange={(e) => setData('medication_name', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField className="" label="Type" htmlFor="med_type" error={errors.medication_type}>
                            <FormSelect
                                id="med_type"
                                value={data.medication_type}
                                onChange={(e) => setData('medication_type', e.target.value)}
                                options={MEDICATION_TYPES.map((t) => ({ value: t, label: t }))}
                                placeholder={null}
                            />
                        </FormField>
                        <FormField
                            className=""
                            label="Price per unit (KES)"
                            htmlFor="med_price"
                            error={errors.price_per_unit}
                            required
                        >
                            <TextInput
                                id="med_price"
                                type="number"
                                step="0.01"
                                value={data.price_per_unit}
                                onChange={(e) => setData('price_per_unit', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField
                            className=""
                            label="Strength"
                            htmlFor="med_strength"
                            error={errors.strength}
                            required
                        >
                            <TextInput
                                id="med_strength"
                                placeholder="e.g. 500mg"
                                value={data.strength}
                                onChange={(e) => setData('strength', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField className="" label="Unit" htmlFor="med_unit" error={errors.unit} required>
                            <TextInput
                                id="med_unit"
                                placeholder="e.g. Pills, ml"
                                value={data.unit}
                                onChange={(e) => setData('unit', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField
                            label="Expiry date"
                            htmlFor="med_expiry"
                            error={errors.expiry_date}
                            hint="Optional. Leave empty for items that don't expire."
                            className="sm:col-span-2"
                        >
                            <TextInput
                                id="med_expiry"
                                type="date"
                                invalid={!!errors.expiry_date}
                                value={data.expiry_date || ''}
                                onChange={(e) => setData('expiry_date', e.target.value)}
                            />
                        </FormField>
                        <FormField
                            label="Description"
                            htmlFor="med_description"
                            error={errors.description}
                            className="sm:col-span-2"
                        >
                            <TextArea
                                id="med_description"
                                rows={2}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                        </FormField>
                        <TaxableField
                            className="sm:col-span-2"
                            checked={data.taxable}
                            onChange={(taxable) => setData('taxable', taxable)}
                        />
                    </ModalBody>
                    <ModalFooter>
                        <FormActions
                            submitLabel={editingMed ? 'Save changes' : 'Add to catalogue'}
                            processing={processing}
                            onCancel={closeModal}
                        />
                    </ModalFooter>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}

Medicines.layout = AuthenticatedLayout.persistent;
