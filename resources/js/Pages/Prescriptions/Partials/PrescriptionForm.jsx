import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { Head, useForm, usePage } from '@inertiajs/react';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardSelect from '@/Ui/DashboardSelect';
import QuickMedicationModal from '@/Components/QuickMedicationModal';
import { useState } from 'react';
import { facilityUrl } from '@/Utils/facilityUrl';
import { BUTTON_SM } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';
import { todayISO } from '@/Utils/dateUtils';

/**
 * Write or edit a prescription. `prescription` is null when writing a new
 * one. Create.jsx and Edit.jsx are thin wrappers around this page.
 */
export default function PrescriptionForm({
    prescription = null,
    preselected_patient_id,
    preselected_patient_label,
    consultation_id,
}) {
    const isEdit = !!prescription;
    const { data, setData, post, put, errors, isDirty } = useForm({
        patient_id: prescription?.patient_id ?? (preselected_patient_id || ''),
        ...(!isEdit && { consultation_id: consultation_id || '' }),
        prescription_date: prescription?.prescription_date ?? todayISO(),
        items: isEdit
            ? (prescription.items || []).map((item) => ({
                  medication_id: item.medication_id || '',
                  medicine_name: item.medication
                      ? `${item.medication.medication_name} (${item.medication.strength} ${item.medication.unit})`
                      : item.medicine_name || '',
                  dosage: item.dosage || '',
                  frequency: item.frequency || '',
                  duration: item.duration || '',
              }))
            : [{ medicine_name: '', medication_id: '', dosage: '', frequency: '', duration: '' }],
        notes: prescription?.notes || '',
    });
    useUnsavedChanges(isDirty, data);

    // Only the pharmacy adds medicines to the catalogue; others pick from it.
    const canAddMedicine = (usePage().props.auth?.permissions ?? []).includes('manage-pharmacy');
    const [isQuickMedModalOpen, setIsQuickMedModalOpen] = useState(false);
    const [activeItemIndex, setActiveItemIndex] = useState(null);

    const addItem = () => {
        setData('items', [
            ...data.items,
            { medicine_name: '', medication_id: '', dosage: '', frequency: '', duration: '' },
        ]);
    };

    const removeItem = (index) => {
        const newItems = [...data.items];
        newItems.splice(index, 1);
        setData('items', newItems);
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...data.items];
        newItems[index][field] = value;
        setData('items', newItems);
    };

    const submit = (e) => {
        e.preventDefault();
        if (isEdit) put(route('prescriptions.update', prescription.prescription_id));
        else post(route('prescriptions.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle={isEdit ? 'Edit Prescription Form' : 'Prescription Form'}
            breadcrumbs={[
                { label: 'Pharmacy', url: route('prescriptions.index') },
                ...(isEdit
                    ? [
                          {
                              label: `RX-${prescription.prescription_id}`,
                              url: route('prescriptions.show', prescription.prescription_id),
                          },
                          { label: 'Edit', active: true },
                      ]
                    : [{ label: 'New Prescription', active: true }]),
            ]}
        >
            <Head title={isEdit ? 'Edit Prescription' : 'Create Prescription'} />

            <div className="px-0">
                <form onSubmit={submit} className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-12">
                        <div className="tibu-card shadow-sm border-0 rounded-2xl overflow-hidden mb-6 bg-surface">
                            <div className="border-b border-tone-100 bg-surface py-6 px-6 border-b-0">
                                <h6 className="mb-0 font-semibold text-accent text-xs">
                                    <Icon name="prescription-bottle-alt" className="mr-2" />
                                    Regimen Details
                                </h6>
                            </div>
                            <div className="p-6 pt-0">
                                <div className="tibu-row gap-6 mb-12">
                                    <div className="col-span-12 md:col-span-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Patient Target
                                        </label>
                                        {isEdit ? (
                                            <TextInput
                                                type="text"
                                                className="text-muted"
                                                value={preselected_patient_label || ''}
                                                disabled
                                            />
                                        ) : (
                                            <>
                                                <DashboardSelect
                                                    asyncUrl={facilityUrl('/patients/search')}
                                                    value={data.patient_id}
                                                    onChange={(val) => setData('patient_id', val)}
                                                    initialLabel={preselected_patient_label}
                                                    placeholder="Search Patients..."
                                                    invalid={!!errors.patient_id}
                                                    disabled={!!preselected_patient_id}
                                                />
                                                {errors.patient_id && (
                                                    <div className="text-red-700 text-xs font-semibold mt-1">
                                                        {errors.patient_id}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    <div className="col-span-12 md:col-span-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Prescription Date
                                        </label>
                                        <TextInput
                                            type="date"
                                            value={data.prescription_date}
                                            onChange={(e) => setData('prescription_date', e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>

                                <h6 className="text-xs font-semibold text-muted mb-6 border-b border-tone-100 pb-2">
                                    Medication Schedule
                                </h6>
                                {data.items.map((item, index) => (
                                    <div
                                        key={index}
                                        className="p-6 rounded-2xl bg-tint border border-tone-100 mb-6 relative"
                                    >
                                        {data.items.length > 1 && (
                                            <button
                                                type="button"
                                                aria-label="Remove medication"
                                                onClick={() => removeItem(index)}
                                                className={cx(
                                                    BUTTON_SM,
                                                    'text-red-700 absolute top-0 right-0 mt-6 mr-4 flex h-6 w-6 items-center justify-center',
                                                )}
                                            >
                                                <Icon name="times" className="text-xs" />
                                            </button>
                                        )}
                                        <div className="tibu-row gap-4">
                                            <div className="col-span-12 md:col-span-4">
                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                    Medicine
                                                </label>
                                                <DashboardSelect
                                                    asyncUrl={facilityUrl('/medications/search')}
                                                    value={item.medication_id}
                                                    onChange={(val, opt) => {
                                                        const newItems = [...data.items];
                                                        newItems[index].medication_id = val;
                                                        newItems[index].medicine_name = opt.label;
                                                        setData('items', newItems);
                                                    }}
                                                    initialLabel={item.medicine_name}
                                                    placeholder="Search..."
                                                    onAddNew={
                                                        canAddMedicine
                                                            ? () => {
                                                                  setActiveItemIndex(index);
                                                                  setIsQuickMedModalOpen(true);
                                                              }
                                                            : null
                                                    }
                                                    addNewLabel="Medicine not found? Add to Catalog"
                                                />
                                            </div>
                                            <div className="col-span-12 md:col-span-3">
                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                    Dosage
                                                </label>
                                                <TextInput
                                                    type="text"
                                                    placeholder="e.g. 500mg"
                                                    value={item.dosage}
                                                    onChange={(e) => handleItemChange(index, 'dosage', e.target.value)}
                                                    required
                                                />
                                            </div>
                                            <div className="col-span-12 md:col-span-3">
                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                    Frequency
                                                </label>
                                                <TextInput
                                                    type="text"
                                                    placeholder="e.g. 3 times daily"
                                                    value={item.frequency}
                                                    onChange={(e) =>
                                                        handleItemChange(index, 'frequency', e.target.value)
                                                    }
                                                    required
                                                />
                                            </div>
                                            <div className="col-span-12 md:col-span-2">
                                                <label className="mb-1.5 block text-sm font-medium text-ink">
                                                    Duration
                                                </label>
                                                <TextInput
                                                    type="text"
                                                    placeholder="e.g. 7 days"
                                                    value={item.duration}
                                                    onChange={(e) =>
                                                        handleItemChange(index, 'duration', e.target.value)
                                                    }
                                                    required
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                <button type="button" onClick={addItem} className={BUTTON_SM}>
                                    <Icon name="plus" className="mr-2" />
                                    Add another medicine
                                </button>

                                <div className="mt-12 pt-6 border-t border-tone-100">
                                    <label className="mb-1.5 block text-sm font-medium text-ink">
                                        Pharmacist Instructions / Notes
                                    </label>
                                    <TextArea
                                        rows={3}
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder="Add any specific instructions for the pharmacist or patient..."
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <UnifiedToolbar
                        actions={[
                            {
                                label: isEdit ? 'Update prescription' : 'Create prescription',
                                icon: isEdit ? 'save' : 'check-circle',
                                onClick: submit,
                                color: 'success',
                            },
                            {
                                label: 'Discard',
                                icon: 'times',
                                href: isEdit
                                    ? route('prescriptions.show', prescription.prescription_id)
                                    : route('prescriptions.index'),
                                color: 'gray',
                            },
                        ]}
                    />
                </form>
            </div>

            <QuickMedicationModal
                isOpen={isQuickMedModalOpen}
                onClose={() => setIsQuickMedModalOpen(false)}
                onSuccess={(newMed) => {
                    const newItems = [...data.items];
                    newItems[activeItemIndex].medication_id = newMed.value;
                    newItems[activeItemIndex].medicine_name = newMed.label;
                    setData('items', newItems);
                }}
            />
        </AuthenticatedLayout>
    );
}
