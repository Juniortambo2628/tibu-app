import { useForm } from '@inertiajs/react';
import FormActions from '@/Ui/FormActions';
import FormField from '@/Ui/FormField';
import FormSection from '@/Ui/FormSection';
import FormSelect from '@/Ui/FormSelect';
import TextInput from '@/Ui/TextInput';
import ControlLayout from '@/Layouts/ControlLayout';
import { toOptions } from '@/Utils/formatUtils';

export default function Create({ tiers }) {
    const { data, setData, post, processing, errors } = useForm({ name: '', tier: '', admin_email: '' });

    const submit = (e) => {
        e.preventDefault();
        post(route('control.facilities.store'));
    };

    return (
        <ControlLayout
            title="Provision facility"
            breadcrumbs={[
                { label: 'Facilities', url: route('control.facilities.index') },
                { label: 'Provision', active: true },
            ]}
        >
            <div className="tibu-row gap-x-6 justify-center">
                <div className="col-span-12 lg:col-span-8">
                    <FormSection
                        title="New facility"
                        description="Creates the facility's own database, sets up the clinical system and baseline data, and generates an admin password (shown to you once)."
                        icon="hospital"
                    >
                        <form onSubmit={submit} className="tibu-row gap-4">
                            <FormField
                                label="Facility name"
                                htmlFor="name"
                                error={errors.name}
                                required
                                className="col-span-12"
                            >
                                <TextInput
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Kisumu Community Health Centre"
                                    isFocused
                                    required
                                />
                            </FormField>
                            <FormField
                                label="Type"
                                htmlFor="tier"
                                error={errors.tier}
                                className="col-span-12 md:col-span-6"
                            >
                                <FormSelect
                                    id="tier"
                                    value={data.tier}
                                    onChange={(e) => setData('tier', e.target.value)}
                                    options={toOptions(tiers)}
                                    placeholder="Not set"
                                />
                            </FormField>
                            <FormField
                                label="Admin email (optional)"
                                htmlFor="admin_email"
                                error={errors.admin_email}
                                className="col-span-12 md:col-span-6"
                            >
                                <TextInput
                                    id="admin_email"
                                    type="email"
                                    value={data.admin_email}
                                    onChange={(e) => setData('admin_email', e.target.value)}
                                    placeholder="admin@facility.co.ke"
                                    autoComplete="off"
                                />
                            </FormField>
                            <div className="col-span-12">
                                <FormActions
                                    divided
                                    submitLabel="Provision facility"
                                    processing={processing}
                                    cancelHref={route('control.facilities.index')}
                                />
                            </div>
                        </form>
                    </FormSection>
                </div>
            </div>
        </ControlLayout>
    );
}

Create.layout = ControlLayout.persistent;
