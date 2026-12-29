import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import { useEffect, useMemo } from 'react';
import { formatPatientId } from '@/Ui/PatientTableCell';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import Checkbox from '@/Ui/Checkbox';
import { toLocalISO, todayISO } from '@/Utils/dateUtils';

export default function Register({
    prefillRequest,
    pendingRequests,
    testTypes,
    sampleTypes,
    preselected_lab_request_id,
}) {
    const requests = pendingRequests?.data || pendingRequests || [];

    const requestOptions = useMemo(
        () =>
            requests.map((r) => ({
                value: String(r.request_id),
                label: `LAB-${r.request_id} — ${r.patient?.user?.first_name || ''} ${r.patient?.user?.last_name || ''} (${r.test_type?.test_name || 'Test'})`,
                patient_id: r.patient_id,
                test_type_id: r.test_type_id,
            })),
        [requests],
    );

    const testTypeOptions = useMemo(
        () =>
            (testTypes || []).map((t) => ({
                value: String(t.test_type_id),
                label: `${t.test_name}${t.category ? ` (${t.category})` : ''}`,
            })),
        [testTypes],
    );

    const sampleTypeOptions = useMemo(
        () => Object.entries(sampleTypes || {}).map(([value, label]) => ({ label, value })),
        [sampleTypes],
    );

    const today = todayISO();
    const nowLocal = toLocalISO();

    const { data, setData, post, processing, errors } = useForm({
        lab_request_id: preselected_lab_request_id || prefillRequest?.request_id || '',
        patient_id: prefillRequest?.patient_id || '',
        test_type_id: prefillRequest?.test_type_id ? String(prefillRequest.test_type_id) : '',
        sample_type: 'blood',
        collected_date: today,
        collected_at: nowLocal,
        notes: '',
        urgent: false,
    });

    useEffect(() => {
        if (prefillRequest) {
            setData('lab_request_id', prefillRequest.request_id);
            setData('patient_id', prefillRequest.patient_id);
            setData('test_type_id', String(prefillRequest.test_type_id));
        }
    }, [prefillRequest]);

    const handleRequestChange = (requestId) => {
        const found = requests.find((r) => String(r.request_id) === String(requestId));
        setData('lab_request_id', requestId);
        if (found) {
            setData('patient_id', found.patient_id);
            setData('test_type_id', String(found.test_type_id));
        }
    };

    return (
        <AuthenticatedLayout
            headerTitle="Register Lab Sample"
            breadcrumbs={[
                { label: 'Samples', url: route('lab.samples.index') },
                { label: 'Register', active: true },
            ]}
        >
            <Head title="Register Lab Sample" />

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    post(route('lab.samples.store'));
                }}
            >
                <div className="tibu-row gap-6">
                    <div className="col-span-12 xl:col-span-8">
                        <FormSection title="Sample Details" icon="vial">
                            <div className="tibu-row gap-4">
                                <FormField
                                    label="Link to Lab Request (optional)"
                                    className="col-span-12"
                                    error={errors.lab_request_id}
                                >
                                    <DashboardSelect
                                        options={requestOptions}
                                        value={data.lab_request_id ? String(data.lab_request_id) : ''}
                                        onChange={handleRequestChange}
                                        placeholder="Select pending lab request..."
                                    />
                                </FormField>

                                <FormField
                                    label="Test Type *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.test_type_id}
                                >
                                    <DashboardSelect
                                        options={testTypeOptions}
                                        value={data.test_type_id}
                                        onChange={(val) => setData('test_type_id', val)}
                                        placeholder="Select test..."
                                    />
                                </FormField>

                                <FormField
                                    label="Sample Type *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.sample_type}
                                >
                                    <DashboardSelect
                                        options={sampleTypeOptions}
                                        value={data.sample_type}
                                        onChange={(val) => setData('sample_type', val)}
                                    />
                                </FormField>

                                <FormField
                                    label="Collection Date *"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.collected_date}
                                >
                                    <TextInput
                                        type="date"
                                        value={data.collected_date}
                                        onChange={(e) => setData('collected_date', e.target.value)}
                                        required
                                    />
                                </FormField>

                                <FormField
                                    label="Collection Time"
                                    className="col-span-12 md:col-span-6"
                                    error={errors.collected_at}
                                >
                                    <TextInput
                                        type="datetime-local"
                                        value={data.collected_at}
                                        onChange={(e) => setData('collected_at', e.target.value)}
                                    />
                                </FormField>

                                <FormField label="Notes" className="col-span-12" error={errors.notes}>
                                    <TextArea
                                        rows={3}
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder="Collection notes, fasting status, etc."
                                    />
                                </FormField>

                                <div className="col-span-12">
                                    <Checkbox
                                        id="urgent"
                                        label="Mark as urgent"
                                        labelClassName="font-semibold"
                                        checked={data.urgent}
                                        onChange={(e) => setData('urgent', e.target.checked)}
                                    />
                                </div>
                            </div>
                        </FormSection>
                    </div>

                    <div className="col-span-12 xl:col-span-4">
                        <FormSection title="Patient" icon="user">
                            {data.patient_id ? (
                                <p className="mb-0 text-muted text-sm">
                                    Patient ID:{' '}
                                    <span className="font-semibold text-ink">{formatPatientId(data.patient_id)}</span>
                                    {prefillRequest?.patient?.user && (
                                        <span className="block mt-2 font-semibold text-ink">
                                            {prefillRequest.patient.user.first_name}{' '}
                                            {prefillRequest.patient.user.last_name}
                                        </span>
                                    )}
                                </p>
                            ) : (
                                <p className="mb-0 text-muted text-sm">
                                    Select a lab request above to auto-fill the patient, or ensure patient_id is set via
                                    a linked request.
                                </p>
                            )}
                            {errors.patient_id && <div className="text-red-700 text-sm mt-2">{errors.patient_id}</div>}
                        </FormSection>
                    </div>
                </div>

                <UnifiedToolbar
                    actions={[
                        {
                            label: processing ? 'Saving…' : 'Register sample',
                            icon: 'check',
                            type: 'submit',
                            color: 'success',
                        },
                        { label: 'Cancel', icon: 'times', href: route('lab.samples.index'), color: 'gray' },
                    ]}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Register.layout = AuthenticatedLayout.persistent;
