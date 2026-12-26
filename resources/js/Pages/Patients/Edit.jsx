import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { Head, useForm } from '@inertiajs/react';
import PatientForm, { patientFormData } from './Partials/PatientForm';
import FormActions from '@/Ui/FormActions';

export default function Edit({ patient }) {
    const { data, setData, put, processing, errors, isDirty } = useForm(patientFormData(patient));
    useUnsavedChanges(isDirty, data);

    const submit = (e) => {
        e.preventDefault();
        put(route('patients.update', patient.patient_id));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Edit patient"
            breadcrumbs={[
                { label: 'Patients', url: route('patients.index') },
                { label: patient.user?.first_name, url: route('patients.show', patient.patient_id) },
                { label: 'Edit', active: true },
            ]}
        >
            <Head title={`Edit patient: ${patient.user?.first_name ?? ''}`} />

            <form onSubmit={submit} className="mx-auto max-w-5xl">
                <PatientForm data={data} setData={setData} errors={errors} emailRequired={false} />

                <FormActions
                    bar
                    submitLabel="Save changes"
                    processing={processing}
                    cancelHref={route('patients.show', patient.patient_id)}
                />
            </form>
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
