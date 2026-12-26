import { Head, useForm } from '@inertiajs/react';
import { SegmentedControl } from '@okjt/ui';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import DashboardSelect from '@/Ui/DashboardSelect';
import { formatCurrency } from '@/Utils/formatUtils';
import { facilityUrl } from '@/Utils/facilityUrl';
import TextArea from '@/Ui/TextArea';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

export default function Create({
    testTypes,
    preselected_patient_id,
    preselected_patient_label,
    consultation_id,
    auth,
}) {
    const { data, setData, post, errors } = useForm({
        patient_id: preselected_patient_id || '',
        consultation_id: consultation_id || '',
        test_type_id: '',
        priority: 'routine',
        notes: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('lab.store'));
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            headerTitle="Laboratory Order"
            breadcrumbs={[
                { label: 'Lab Registry', url: route('lab.index') },
                { label: 'New Request', active: true },
            ]}
        >
            <Head title="New Lab Request" />

            <UnifiedToolbar
                actions={[
                    {
                        label: 'Submit request',
                        icon: 'check-circle',
                        onClick: submit,
                        color: 'success',
                    },
                    {
                        label: 'Back to registry',
                        icon: 'layer-group',
                        href: route('lab.index'),
                        color: 'gray',
                    },
                ]}
            />

            <div className="tibu-row gap-x-6 justify-center">
                <div className="col-span-12 lg:col-span-8">
                    <div className="tibu-card shadow-sm border-0">
                        <div className="p-6 md:p-12">
                            <form onSubmit={submit}>
                                <div className="tibu-row gap-6">
                                    <div className="col-span-12 md:col-span-12">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Patient Target <span className="text-red-700">*</span>
                                        </label>
                                        <DashboardSelect
                                            asyncUrl={facilityUrl('/patients/search')}
                                            value={data.patient_id}
                                            onChange={(val) => setData('patient_id', val)}
                                            initialLabel={preselected_patient_label}
                                            disabled={!!preselected_patient_id}
                                            invalid={!!errors.patient_id}
                                        />
                                        {errors.patient_id && (
                                            <div className="mt-1 text-sm text-red-700 block">{errors.patient_id}</div>
                                        )}
                                    </div>

                                    <div className="col-span-12 md:col-span-12 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Investigation Type <span className="text-red-700">*</span>
                                        </label>
                                        <FormSelect
                                            invalid={!!errors.test_type_id}
                                            placeholder={null}
                                            value={data.test_type_id}
                                            onChange={(e) => setData('test_type_id', e.target.value)}
                                            required
                                        >
                                            <option value="">Select Test Type</option>
                                            {testTypes.map((t) => (
                                                <option key={t.test_type_id} value={t.test_type_id}>
                                                    {t.test_name} - {t.category} ({formatCurrency(t.price)})
                                                </option>
                                            ))}
                                        </FormSelect>
                                        {errors.test_type_id && (
                                            <div className="mt-1 text-sm text-red-700">{errors.test_type_id}</div>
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
                                                { value: 'stat', label: 'STAT' },
                                            ]}
                                        />
                                    </div>

                                    <div className="col-span-12 md:col-span-12 mt-6">
                                        <label className="mb-1.5 block text-sm font-medium text-ink">
                                            Clinical Indications / Notes
                                        </label>
                                        <TextArea
                                            rows={4}
                                            value={data.notes}
                                            onChange={(e) => setData('notes', e.target.value)}
                                            placeholder="Enter clinical reasons or specific parameters to check..."
                                        />
                                    </div>
                                </div>

                                <p className="mt-6 text-center text-muted text-xs font-semibold">
                                    <Icon name="info-circle" className="mr-1" /> A notification will be dispatched to
                                    the laboratory team.
                                </p>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
