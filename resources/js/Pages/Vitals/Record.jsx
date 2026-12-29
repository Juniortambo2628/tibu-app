import TextArea from '@/Ui/TextArea';
import { SegmentedControl } from '@okjt/ui';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import FormSection from '@/Ui/FormSection';
import FormField from '@/Ui/FormField';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import QuickPatientModal from '@/Pages/Patients/Partials/QuickPatientModal';
import { formatPatientSelectLabel } from '@/Ui/PatientTableCell';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { facilityUrl } from '@/Utils/facilityUrl';
import TextInput from '@/Ui/TextInput';
import Icon from '@/Ui/Icon';

/**
 * Record Vitals Page - Standardized to match the clinical premium design system.
 * Aligned with the Consultations workflow for consistency across the HMS.
 */
export default function Record({ preselected_patient_id, preselected_patient_label, latest_height }) {
    const [showQuickModal, setShowQuickModal] = useState(false);

    const { data, setData, post, errors } = useForm({
        patient_id: preselected_patient_id || '',
        patient_label: preselected_patient_label || '',
        temperature: '',
        blood_pressure: '',
        heart_rate: '',
        respiratory_rate: '',
        weight: '',
        height: latest_height || '',
        oxygen_saturation: '',
        priority: 'normal',
        notes: '',
    });

    useEffect(() => {
        if (data.patient_id) {
            axios
                .get(facilityUrl(`/patients/${data.patient_id}/latest-vitals`))
                .then((res) => {
                    if (res.data && res.data.height) {
                        setData('height', res.data.height);
                    }
                })
                .catch((err) => console.error(err));
        }
    }, [data.patient_id]);

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('vitals.store'), {
            onSuccess: () => {
                // Clear state if needed or redirect
            },
        });
    };

    const handleQuickSuccess = (patient) => {
        setData((d) => ({
            ...d,
            patient_id: patient.value,
            patient_label: patient.label,
        }));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Record Clinical Vitals"
            breadcrumbs={[
                { label: 'Vitals Ledger', url: route('vitals.index') },
                { label: 'Capture New', active: true },
            ]}
        >
            <Head title="Capture Vital Signs" />

            <div className="tibu-row gap-x-6 justify-center pb-12">
                <div className="col-span-12 xl:col-span-10 xl:col-span-9">
                    <form onSubmit={handleSubmit} className="pb-12">
                        {/* 1. Patient Selection Section */}
                        <FormSection title="Patient Identification" icon="id-card">
                            <div className="tibu-row gap-4">
                                <FormField
                                    label="Select Registered Patient"
                                    required
                                    error={errors.patient_id}
                                    className="col-span-12"
                                >
                                    <DashboardSelect
                                        asyncUrl={facilityUrl('/patients/search')}
                                        value={data.patient_id}
                                        onChange={(val, opt) => {
                                            setData((d) => ({
                                                ...d,
                                                patient_id: val,
                                                patient_label: opt?.label || formatPatientSelectLabel('', val),
                                            }));
                                        }}
                                        initialLabel={
                                            data.patient_label ||
                                            formatPatientSelectLabel(preselected_patient_label, data.patient_id)
                                        }
                                        placeholder="Scan catalog or search by name/ID..."
                                        onAddNew={() => setShowQuickModal(true)}
                                        addNewLabel="Quick Register New Patient"
                                    />
                                </FormField>
                            </div>
                        </FormSection>

                        {/* 2. Vital Signs Section */}
                        <FormSection title="Clinical Measurements" icon="heartbeat">
                            <div className="tibu-row gap-6">
                                <FormField
                                    label="Temperature (°C)"
                                    error={errors.temperature}
                                    className="col-span-12 md:col-span-6"
                                >
                                    <div className="flex">
                                        <TextInput
                                            className="rounded-r-none"
                                            type="text"
                                            placeholder="e.g. 36.5"
                                            value={data.temperature}
                                            onChange={(e) => setData('temperature', e.target.value)}
                                        />
                                        <span className="flex items-center rounded-r-lg border border-l-0 border-tone-200 bg-tint px-3 text-muted">
                                            <Icon name="thermometer-half" />
                                        </span>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Blood Pressure (mmHg)"
                                    error={errors.blood_pressure}
                                    className="col-span-12 md:col-span-6"
                                >
                                    <div className="flex">
                                        <TextInput
                                            className="rounded-r-none"
                                            type="text"
                                            placeholder="e.g. 120/80"
                                            value={data.blood_pressure}
                                            onChange={(e) => setData('blood_pressure', e.target.value)}
                                        />
                                        <span className="flex items-center rounded-r-lg border border-l-0 border-tone-200 bg-tint px-3 text-muted">
                                            <Icon name="tint" />
                                        </span>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Heart Rate (bpm)"
                                    error={errors.heart_rate}
                                    className="col-span-12 md:col-span-6"
                                >
                                    <div className="flex">
                                        <TextInput
                                            className="rounded-r-none"
                                            type="text"
                                            placeholder="e.g. 72"
                                            value={data.heart_rate}
                                            onChange={(e) => setData('heart_rate', e.target.value)}
                                        />
                                        <span className="flex items-center rounded-r-lg border border-l-0 border-tone-200 bg-tint px-3 text-muted">
                                            <Icon name="heart" />
                                        </span>
                                    </div>
                                </FormField>

                                <FormField
                                    label="Respiratory Rate (bpm)"
                                    error={errors.respiratory_rate}
                                    className="col-span-12 md:col-span-6"
                                >
                                    <div className="flex">
                                        <TextInput
                                            className="rounded-r-none"
                                            type="text"
                                            placeholder="e.g. 16"
                                            value={data.respiratory_rate}
                                            onChange={(e) => setData('respiratory_rate', e.target.value)}
                                        />
                                        <span className="flex items-center rounded-r-lg border border-l-0 border-tone-200 bg-tint px-3 text-muted">
                                            <Icon name="lungs" />
                                        </span>
                                    </div>
                                </FormField>

                                <div className="col-span-12 border-t border-tone-100" />

                                <FormField
                                    label="Weight (kg)"
                                    error={errors.weight}
                                    className="col-span-12 md:col-span-4"
                                >
                                    <TextInput
                                        type="text"
                                        placeholder="0.0"
                                        value={data.weight}
                                        onChange={(e) => setData('weight', e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    label="Height (cm)"
                                    error={errors.height}
                                    className="col-span-12 md:col-span-4"
                                >
                                    <TextInput
                                        type="text"
                                        placeholder="0"
                                        value={data.height}
                                        onChange={(e) => setData('height', e.target.value)}
                                    />
                                </FormField>

                                <FormField
                                    label="SPO2 (%)"
                                    error={errors.oxygen_saturation}
                                    className="col-span-12 md:col-span-4"
                                >
                                    <TextInput
                                        type="text"
                                        placeholder="98"
                                        value={data.oxygen_saturation}
                                        onChange={(e) => setData('oxygen_saturation', e.target.value)}
                                    />
                                </FormField>
                            </div>
                        </FormSection>

                        {/* 3. Triage & Notes */}
                        <FormSection title="Triage & Observations" icon="clipboard-check">
                            <FormField label="Urgency level" className="mb-6">
                                <SegmentedControl
                                    aria-label="Urgency level"
                                    className="w-full"
                                    value={data.priority}
                                    onChange={(value) => setData('priority', value)}
                                    options={[
                                        { value: 'normal', label: 'Normal' },
                                        { value: 'emergency', label: 'Emergency' },
                                    ]}
                                />
                            </FormField>

                            <FormField label="Clinical Observations" error={errors.notes} className="col-span-12">
                                <TextArea
                                    rows={4}
                                    value={data.notes}
                                    onChange={(e) => setData('notes', e.target.value)}
                                />
                            </FormField>
                        </FormSection>

                        <UnifiedToolbar
                            actions={[
                                {
                                    label: 'Save records',
                                    icon: 'save',
                                    onClick: handleSubmit,
                                    color: 'success',
                                },
                                {
                                    label: 'Discard',
                                    icon: 'times',
                                    href: route('vitals.index'),
                                    color: 'gray',
                                },
                            ]}
                        />
                    </form>
                </div>
            </div>

            <QuickPatientModal
                show={showQuickModal}
                onClose={() => setShowQuickModal(false)}
                onSuccess={handleQuickSuccess}
            />
        </AuthenticatedLayout>
    );
}

Record.layout = AuthenticatedLayout.persistent;
