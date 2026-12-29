import { SegmentedControl } from '@okjt/ui';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import FormField from '@/Ui/FormField';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import { PatientIdLabel } from '@/Ui/PatientTableCell';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import Icon from '@/Ui/Icon';

/**
 * Record Vitals Page - Standardized to match the clinical premium design system.
 * Aligned with the Consultations workflow for consistency across the HMS.
 */
export default function Edit({ vital }) {
    const { data, setData, put, errors } = useForm({
        patient_id: vital.patient_id,
        consultation_id: vital.consultation_id || '',
        temperature: vital.temperature || '',
        blood_pressure: vital.blood_pressure || '',
        heart_rate: vital.heart_rate || '',
        respiratory_rate: vital.respiratory_rate || '',
        weight: vital.weight || '',
        height: vital.height || '',
        oxygen_saturation: vital.oxygen_saturation || '',
        pain_level: vital.pain_level ?? '',
        priority: vital.priority || 'normal',
        notes: vital.notes || '',
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        put(route('vitals.update', vital.vital_id));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Edit Clinical Vitals"
            breadcrumbs={[
                { label: 'Vitals Ledger', url: route('vitals.index') },
                { label: 'Edit Vitals', active: true },
            ]}
        >
            <Head title="Edit Vital Signs" />

            <div className="tibu-row gap-x-6 justify-center pb-12">
                <div className="col-span-12 xl:col-span-10 xl:col-span-9">
                    <form onSubmit={handleSubmit} className="pb-12">
                        {/* 1. Patient Selection Section */}
                        <FormSection title="Patient Identification" icon="id-card">
                            <div className="tibu-row gap-4">
                                <div className="col-span-12">
                                    <h5 className="font-semibold mb-0">
                                        {vital.patient?.user?.first_name} {vital.patient?.user?.last_name}
                                    </h5>
                                    <PatientIdLabel
                                        id={vital.patient_id}
                                        variant="pat-id"
                                        className="text-muted text-sm mb-0"
                                    />
                                </div>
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
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
