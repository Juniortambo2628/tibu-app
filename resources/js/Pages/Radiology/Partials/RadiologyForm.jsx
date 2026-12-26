import { SegmentedControl } from '@okjt/ui';
import { Head, useForm } from '@inertiajs/react';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardSelect from '@/Ui/DashboardSelect';
import { facilityUrl } from '@/Utils/facilityUrl';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

/**
 * Order or edit a radiology request. `radRequest` is null for a new order.
 * Create.jsx and Edit.jsx are thin wrappers around this page.
 */
export default function RadiologyForm({
    radRequest = null,
    preselected_patient_id,
    preselected_patient_label,
    consultation_id,
    auth,
}) {
    const isEdit = !!radRequest;
    const { data, setData, post, put, processing, errors, isDirty } = useForm({
        patient_id: radRequest?.patient_id ?? (preselected_patient_id || ''),
        ...(!isEdit && { consultation_id: consultation_id || '' }),
        scan_type: radRequest?.scan_type || '',
        priority: radRequest?.priority || 'routine',
        clinical_indication: radRequest?.clinical_indication || '',
        scan_details: radRequest?.scan_details || '',
    });
    useUnsavedChanges(isDirty, data);

    const submit = (e) => {
        if (e) e.preventDefault();
        if (isEdit) put(route('radiology.update', radRequest.request_id));
        else post(route('radiology.store'));
    };

    const scanTypes = [
        'Pelvic Ultrasound (TAS)',
        'Pelvic Ultrasound (TVS)',
        'Obstetric Ultrasound (Dating/Early Pregnancy)',
        'Obstetric Ultrasound (Growth & Doppler)',
        'Obstetric Ultrasound (Anomaly Scan)',
        'Follicular Tracking Ultrasound',
        'Mammography / Breast Ultrasound',
        'Hysterosalpingography (HSG)',
        'Abdominal Ultrasound',
        'Chest X-Ray',
        'Other Diagnostic Imaging',
    ];

    return (
        <AuthenticatedLayout
            user={auth.user}
            headerTitle={isEdit ? 'Edit Radiology & Imaging Order' : 'Radiology & Imaging Order'}
            breadcrumbs={[
                { label: 'Radiology Registry', url: route('radiology.index') },
                ...(isEdit
                    ? [
                          { label: radRequest.request_number, url: route('radiology.show', radRequest.request_id) },
                          { label: 'Edit', active: true },
                      ]
                    : [{ label: 'New Request', active: true }]),
            ]}
        >
            <Head title={isEdit ? 'Edit Radiology Request' : 'New Radiology Request'} />

            <UnifiedToolbar
                actions={[
                    {
                        label: isEdit ? 'Save changes' : 'Submit request',
                        icon: isEdit ? 'save' : 'check-circle',
                        onClick: submit,
                        color: 'success',
                        disabled: processing,
                    },
                    {
                        label: isEdit ? 'Discard' : 'Back to registry',
                        icon: isEdit ? 'times' : 'layer-group',
                        href: isEdit ? route('radiology.show', radRequest.request_id) : route('radiology.index'),
                        color: 'gray',
                    },
                ]}
            />

            <div className="tibu-row gap-x-6 justify-center">
                <div className="col-span-12 lg:col-span-8">
                    <div className="tibu-card shadow-sm border-0 rounded-2xl bg-surface overflow-hidden">
                        <div className="p-6 md:p-12">
                            <form onSubmit={submit}>
                                <div className="tibu-row gap-6">
                                    <div className="col-span-12 md:col-span-12">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Patient Target {!isEdit && <span className="text-red-700">*</span>}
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
                                                    disabled={!!preselected_patient_id}
                                                    invalid={!!errors.patient_id}
                                                />
                                                {errors.patient_id && (
                                                    <div className="mt-1 text-sm text-red-700 block">
                                                        {errors.patient_id}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    <div className="col-span-12 md:col-span-12 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Scan / Imaging Type <span className="text-red-700">*</span>
                                        </label>
                                        <FormSelect
                                            invalid={!!errors.scan_type}
                                            placeholder={null}
                                            value={data.scan_type}
                                            onChange={(e) => setData('scan_type', e.target.value)}
                                            required
                                        >
                                            <option value="">Select Scan Type</option>
                                            {scanTypes.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </FormSelect>
                                        {errors.scan_type && (
                                            <div className="mt-1 text-sm text-red-700">{errors.scan_type}</div>
                                        )}
                                    </div>

                                    <div className="col-span-12 md:col-span-6 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Priority Level <span className="text-red-700">*</span>
                                        </label>
                                        <SegmentedControl
                                            aria-label="Priority level"
                                            value={data.priority}
                                            onChange={(value) => setData('priority', value)}
                                            options={[
                                                { value: 'routine', label: 'Routine' },
                                                { value: 'urgent', label: 'Urgent' },
                                                { value: 'emergency', label: 'Emergency' },
                                            ]}
                                        />
                                    </div>

                                    <div className="col-span-12 md:col-span-12 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Clinical Indications
                                        </label>
                                        <TextArea
                                            rows={3}
                                            value={data.clinical_indication}
                                            onChange={(e) => setData('clinical_indication', e.target.value)}
                                            placeholder="Chief complaint, gestational age, history or clinical findings indicating this scan..."
                                        />
                                        {errors.clinical_indication && (
                                            <div className="text-red-700 mt-1 text-sm">
                                                {errors.clinical_indication}
                                            </div>
                                        )}
                                    </div>

                                    <div className="col-span-12 md:col-span-12 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Scan details / Special Instructions
                                        </label>
                                        <TextArea
                                            rows={3}
                                            value={data.scan_details}
                                            onChange={(e) => setData('scan_details', e.target.value)}
                                            placeholder="Specific structures to evaluate, follicular scan days, etc."
                                        />
                                        {errors.scan_details && (
                                            <div className="text-red-700 mt-1 text-sm">{errors.scan_details}</div>
                                        )}
                                    </div>
                                </div>

                                {!isEdit && (
                                    <p className="mt-12 text-center text-muted text-xs font-semibold">
                                        <Icon name="info-circle" className="mr-1" /> A notification will be dispatched
                                        to the radiology & imaging team.
                                    </p>
                                )}
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
