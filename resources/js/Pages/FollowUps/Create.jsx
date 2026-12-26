import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import FormSection from '@/Ui/FormSection';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import FollowUpFields from './Partials/FollowUpFields';
import { useEffect, useMemo, useState } from 'react';
import { formatDateOnly } from '@/Utils/dateUtils';

export default function Create({
    consultation,
    recentConsultations,
    followUpTypes,
    preselected_consultation_id,
    default_reason,
}) {
    const consultations = recentConsultations?.data || recentConsultations || [];

    const consultationOptions = useMemo(
        () =>
            consultations.map((c) => ({
                value: String(c.consultation_id),
                label: `#${c.consultation_id} — ${c.patient?.user?.first_name || ''} ${c.patient?.user?.last_name || ''} (${formatDateOnly(c.consultation_date)})`,
                patient_id: c.patient_id,
            })),
        [consultations],
    );

    const { data, setData, post, processing, errors } = useForm({
        patient_id: consultation?.patient_id || '',
        consultation_id: preselected_consultation_id || consultation?.consultation_id || '',
        follow_up_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        follow_up_type: 'general',
        reason: default_reason || '',
        status: 'scheduled',
        notes: '',
    });

    const [selectedConsultation, setSelectedConsultation] = useState(consultation);

    useEffect(() => {
        if (consultation) {
            setSelectedConsultation(consultation);
            setData('patient_id', consultation.patient_id);
            setData('consultation_id', consultation.consultation_id);
            if (default_reason) {
                setData('reason', default_reason);
            }
        }
    }, [consultation, default_reason]);

    const handleConsultationChange = (consultationId) => {
        const found = consultations.find((c) => String(c.consultation_id) === String(consultationId));
        setSelectedConsultation(found || null);
        setData('consultation_id', consultationId);
        setData('patient_id', found?.patient_id || '');
    };

    return (
        <AuthenticatedLayout
            headerTitle="Schedule Follow-up"
            breadcrumbs={[
                { label: 'Follow-ups', url: route('follow-ups.index') },
                { label: 'Schedule', active: true },
            ]}
        >
            <Head title="Schedule Follow-up" />

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    post(route('follow-ups.store'));
                }}
            >
                <div className="tibu-row gap-6">
                    <div className="col-span-12 lg:col-span-8">
                        <FormSection title="Follow-up Details" icon="calendar-check">
                            <div className="tibu-row gap-4">
                                <FormField
                                    label="Consultation *"
                                    className="col-span-12"
                                    error={errors.consultation_id}
                                >
                                    <DashboardSelect
                                        options={consultationOptions}
                                        value={String(data.consultation_id)}
                                        onChange={handleConsultationChange}
                                        placeholder="Select consultation..."
                                    />
                                </FormField>

                                <FollowUpFields
                                    data={data}
                                    setData={setData}
                                    errors={errors}
                                    followUpTypes={followUpTypes}
                                />
                            </div>
                        </FormSection>
                    </div>

                    {selectedConsultation && (
                        <div className="col-span-12 lg:col-span-4">
                            <div className="tibu-card border-0 shadow-sm rounded-2xl">
                                <div className="p-6">
                                    <h6 className="font-semibold text-muted text-xs mb-4">Consultation</h6>
                                    <div className="font-semibold mb-1">
                                        {selectedConsultation.patient?.user?.first_name}{' '}
                                        {selectedConsultation.patient?.user?.last_name}
                                    </div>
                                    <div className="text-sm text-muted mb-2">
                                        #{selectedConsultation.consultation_id}
                                    </div>
                                    {selectedConsultation.diagnosis && (
                                        <div className="text-sm">
                                            <span className="text-muted">Diagnosis:</span>{' '}
                                            {selectedConsultation.diagnosis}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <UnifiedToolbar
                    actions={[
                        {
                            label: 'Schedule',
                            icon: 'check',
                            onClick: () => post(route('follow-ups.store')),
                            color: 'success',
                            disabled: processing,
                        },
                        { label: 'Cancel', icon: 'times', href: route('follow-ups.index'), color: 'gray' },
                    ]}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
