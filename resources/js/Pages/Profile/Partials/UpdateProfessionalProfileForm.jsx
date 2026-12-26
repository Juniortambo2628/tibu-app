import { useForm, usePage } from '@inertiajs/react';
import { PrimaryButton } from '@/Ui/Buttons';
import TextInput from '@/Ui/TextInput';
import FormField from '@/Ui/FormField';
import DashboardSelect from '@/Ui/DashboardSelect';
import DashboardPanel from '@/Ui/DashboardPanel';
import Icon from '@/Ui/Icon';

export default function UpdateProfessionalProfileForm({ className = '' }) {
    const { staff, departments = [] } = usePage().props;

    const departmentOptions = [
        { label: '— Not assigned —', value: '' },
        ...departments.map((d) => ({
            label: d.department_name,
            value: String(d.department_id),
        })),
    ];

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        specialization: staff?.specialization || '',
        department_id: staff?.department_id ? String(staff.department_id) : '',
        license_number: staff?.license_number || '',
    });

    if (!staff) return null;

    const submit = (e) => {
        e.preventDefault();
        patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <DashboardPanel
            title="Professional profile"
            icon="briefcase"
            headerVariant="gradient"
            className={className}
            bodyClassName="p-4"
        >
            <p className="text-muted text-sm mb-6">
                Update your clinical credentials and department assignment visible to colleagues.
            </p>

            <form onSubmit={submit}>
                <div className="tibu-row gap-6">
                    <FormField
                        htmlFor="specialization"
                        label="Specialization"
                        error={errors.specialization}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="specialization"
                            value={data.specialization}
                            onChange={(e) => setData('specialization', e.target.value)}
                            placeholder="e.g. Obstetrics, General practice"
                        />
                    </FormField>

                    <FormField label="Department" error={errors.department_id} className="col-span-12 md:col-span-6">
                        <DashboardSelect
                            aria-label="Department"
                            options={departmentOptions}
                            value={data.department_id}
                            onChange={(val) => setData('department_id', val || '')}
                            placeholder="Select department…"
                        />
                    </FormField>

                    <FormField
                        htmlFor="license_number"
                        label="Medical license number"
                        error={errors.license_number}
                        className="col-span-12 md:col-span-6"
                    >
                        <TextInput
                            id="license_number"
                            value={data.license_number}
                            onChange={(e) => setData('license_number', e.target.value)}
                            placeholder="MED-123456"
                        />
                    </FormField>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-6 mt-2 border-t border-tone-100">
                    <PrimaryButton disabled={processing}>
                        {processing ? 'Updating…' : 'Update credentials'}
                    </PrimaryButton>
                    {recentlySuccessful && (
                        <span className="text-emerald-700 text-xs font-semibold">
                            <Icon name="check-circle" className="mr-1" />
                            Staff profile updated
                        </span>
                    )}
                </div>
            </form>
        </DashboardPanel>
    );
}
