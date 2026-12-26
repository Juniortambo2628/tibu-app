import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { Head, useForm } from '@inertiajs/react';
import PatientForm, { patientFormData } from './Partials/PatientForm';
import FormActions from '@/Ui/FormActions';
import { BUTTON } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

export default function Create() {
    const { data, setData, post, processing, errors, reset, isDirty } = useForm(patientFormData());
    useUnsavedChanges(isDirty, data);

    const submit = (e) => {
        e.preventDefault();
        post(route('patients.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle="Register a patient"
            breadcrumbs={[
                { label: 'Patients', url: route('patients.index') },
                { label: 'Register', active: true },
            ]}
        >
            <Head title="Register a patient" />

            <form onSubmit={submit} className="mx-auto max-w-5xl">
                <PatientForm data={data} setData={setData} errors={errors} />

                <div role="note" className="mb-4 flex items-start gap-4 rounded-2xl bg-sky-50 p-4 text-sky-900">
                    <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100"
                        aria-hidden="true"
                    >
                        <Icon name="user-lock" />
                    </span>
                    <div className="text-sm">
                        <strong className="block font-semibold">A patient portal account comes with it</strong>
                        Its temporary password is <code className="font-mono">password123</code>; the patient is asked
                        to change it the first time they sign in.
                    </div>
                </div>

                <FormActions
                    bar
                    submitLabel="Register patient"
                    submitIcon="check"
                    processing={processing}
                    cancelHref={route('patients.index')}
                >
                    <button type="button" onClick={() => reset()} className={BUTTON}>
                        Clear
                    </button>
                </FormActions>
            </form>
        </AuthenticatedLayout>
    );
}

Create.layout = AuthenticatedLayout.persistent;
