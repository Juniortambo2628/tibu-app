import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import DashboardSelect from '@/Ui/DashboardSelect';
import QuickPatientModal from '@/Pages/Patients/Partials/QuickPatientModal';
import { formatPatientSelectLabel } from '@/Ui/PatientTableCell';
import { useState } from 'react';
import { facilityUrl } from '@/Utils/facilityUrl';
import FormActions from '@/Ui/FormActions';
import UnifiedToolbar from '@/Ui/UnifiedToolbar';
import FormField from '@/Ui/FormField';
import FormSection from '@/Ui/FormSection';
import FormSelect from '@/Ui/FormSelect';
import TextArea from '@/Ui/TextArea';
import TextInput from '@/Ui/TextInput';
import { BUTTON } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';
import { todayISO } from '@/Utils/dateUtils';

export default function Create({
    preselected_patient_id,
    preselected_patient_label,
    preselected_doctor_id,
    preselected_doctor_label,
    preselected_type,
}) {
    const { data, setData, post, processing, errors, reset } = useForm({
        patient_id: preselected_patient_id || '',
        doctor_id: preselected_doctor_id || '',
        appointment_date: todayISO(),
        appointment_time: '08:00',
        appointment_type: preselected_type || 'consultation',
        status: 'scheduled',
        reason: '',
        notes: '',
    });

    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [quickPatientLabel, setQuickPatientLabel] = useState(preselected_patient_label || '');

    const invalid = (key) => (errors[key] ? { className: 'is-invalid' } : {});

    const submit = (e) => {
        e.preventDefault();
        post(route('appointments.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle="New Appointment"
            breadcrumbs={[
                { label: 'Appointments', url: route('appointments.index') },
                { label: 'Create', active: true },
            ]}
        >
            <Head title="Create Appointment" />

            <UnifiedToolbar
                actions={[{ label: 'Register a new patient', icon: 'user-plus', onClick: () => setShowQuickAdd(true) }]}
            />

            <form onSubmit={submit} className="mx-auto max-w-3xl">
                <FormSection title="Visit" icon="calendar-plus">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <FormField label="Patient" required error={errors.patient_id} className="">
                            <DashboardSelect
                                asyncUrl={facilityUrl('/patients/search')}
                                value={data.patient_id}
                                onChange={(val, opt) => {
                                    setData('patient_id', val);
                                    setQuickPatientLabel(opt?.label || formatPatientSelectLabel('', val));
                                }}
                                initialLabel={
                                    quickPatientLabel ||
                                    formatPatientSelectLabel(preselected_patient_label, data.patient_id)
                                }
                                placeholder="Search patients..."
                                {...invalid('patient_id')}
                                onAddNew={() => setShowQuickAdd(true)}
                                addNewLabel="Register a new patient"
                            />
                        </FormField>

                        <FormField label="Doctor" required error={errors.doctor_id} className="">
                            <DashboardSelect
                                asyncUrl={facilityUrl('/doctors/search')}
                                value={data.doctor_id}
                                onChange={(val) => setData('doctor_id', val)}
                                initialLabel={preselected_doctor_label}
                                placeholder="Search doctors..."
                                {...invalid('doctor_id')}
                            />
                        </FormField>

                        <FormField
                            label="Date"
                            htmlFor="appointment_date"
                            required
                            error={errors.appointment_date}
                            className=""
                        >
                            <TextInput
                                id="appointment_date"
                                type="date"
                                {...invalid('appointment_date')}
                                value={data.appointment_date}
                                onChange={(e) => setData('appointment_date', e.target.value)}
                                required
                            />
                        </FormField>

                        <FormField
                            label="Time"
                            htmlFor="appointment_time"
                            required
                            error={errors.appointment_time}
                            className=""
                        >
                            <TextInput
                                id="appointment_time"
                                type="time"
                                {...invalid('appointment_time')}
                                value={data.appointment_time}
                                onChange={(e) => setData('appointment_time', e.target.value)}
                                required
                            />
                        </FormField>

                        <FormField
                            label="Type"
                            htmlFor="appointment_type"
                            required
                            error={errors.appointment_type}
                            className=""
                        >
                            <FormSelect
                                id="appointment_type"
                                {...invalid('appointment_type')}
                                value={data.appointment_type}
                                onChange={(e) => setData('appointment_type', e.target.value)}
                                required
                            >
                                <option value="consultation">Consultation</option>
                                <option value="telehealth">Telehealth / Online</option>
                                <option value="follow_up">Follow Up</option>
                                <option value="emergency">Emergency</option>
                                <option value="routine_checkup">Routine Checkup</option>
                                <option value="vaccination">Vaccination</option>
                                <option value="lab_test">Lab Test</option>
                            </FormSelect>
                        </FormField>

                        <FormField label="Status" htmlFor="status" required error={errors.status} className="">
                            <FormSelect
                                id="status"
                                {...invalid('status')}
                                value={data.status}
                                onChange={(e) => setData('status', e.target.value)}
                                required
                            >
                                <option value="scheduled">Scheduled</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="no_show">No Show</option>
                            </FormSelect>
                        </FormField>

                        <FormField
                            label="Reason for visit"
                            htmlFor="reason"
                            required
                            error={errors.reason}
                            className="md:col-span-2"
                        >
                            <TextArea
                                id="reason"
                                {...invalid('reason')}
                                value={data.reason}
                                onChange={(e) => setData('reason', e.target.value)}
                                required
                            />
                        </FormField>

                        <FormField
                            label="Additional notes"
                            htmlFor="notes"
                            error={errors.notes}
                            className="md:col-span-2"
                        >
                            <TextArea
                                id="notes"
                                {...invalid('notes')}
                                value={data.notes}
                                onChange={(e) => setData('notes', e.target.value)}
                            />
                        </FormField>

                        {data.appointment_type === 'telehealth' && (
                            <div
                                role="note"
                                className="flex items-start gap-3 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-900 md:col-span-2"
                            >
                                <Icon name="video" className="mt-0.5 text-lg" />
                                <div>
                                    <strong className="block font-semibold">Telehealth / online consultation</strong>{' '}
                                    Once payment is confirmed, the patient is emailed a private link to join the call on
                                    Google Meet.
                                </div>
                            </div>
                        )}
                    </div>

                    <FormActions
                        divided
                        submitLabel="Book appointment"
                        processing={processing}
                        cancelHref={route('appointments.index')}
                    >
                        <button type="button" onClick={() => reset()} className={BUTTON}>
                            Clear
                        </button>
                    </FormActions>
                </FormSection>
            </form>

            <QuickPatientModal
                show={showQuickAdd}
                onClose={() => setShowQuickAdd(false)}
                onSuccess={(patient) => {
                    setData('patient_id', patient.value);
                    setQuickPatientLabel(patient.label);
                    setShowQuickAdd(false);
                }}
            />
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
