import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import useUnsavedChanges from '@/Hooks/useUnsavedChanges';
import { Head, useForm } from '@inertiajs/react';
import { FilePond, registerPlugin } from 'react-filepond';
import 'filepond/dist/filepond.min.css';
import FilePondPluginImagePreview from 'filepond-plugin-image-preview';
import 'filepond-plugin-image-preview/dist/filepond-plugin-image-preview.css';
import Checkbox from '@/Ui/Checkbox';
import FormField from '@/Ui/FormField';
import FormActions from '@/Ui/FormActions';
import TextInput from '@/Ui/TextInput';
import Icon from '@/Ui/Icon';

registerPlugin(FilePondPluginImagePreview);

/**
 * Add or edit an insurance provider. `insurance` is null when adding.
 * Create.jsx and Edit.jsx are thin wrappers around this page.
 */
export default function InsuranceForm({ insurance = null }) {
    const isEdit = !!insurance;
    const { data, setData, post, processing, errors, isDirty } = useForm({
        name: insurance?.name || '',
        logo: null,
        link: insurance?.link || '',
        is_active: insurance?.is_active ?? true,
        sort_order: insurance?.sort_order || 0,
        // Multipart uploads can't use PUT, so updates POST with method spoofing.
        ...(isEdit && { _method: 'PUT' }),
    });
    useUnsavedChanges(isDirty, data);

    const handleSubmit = (e) => {
        e.preventDefault();
        post(isEdit ? route('insurances.update', insurance.insurance_id) : route('insurances.store'));
    };

    return (
        <AuthenticatedLayout
            headerTitle={isEdit ? 'Edit insurance provider' : 'Add insurance provider'}
            breadcrumbs={[
                { label: 'Insurances', url: route('insurances.index') },
                { label: isEdit ? 'Edit provider' : 'Add new', active: true },
            ]}
        >
            <Head title={isEdit ? `Edit ${insurance.name}` : 'Add insurance provider'} />

            <div className="mx-auto max-w-2xl pb-12">
                <div className="overflow-hidden rounded-2xl bg-surface border border-tone-100">
                    <div className="flex items-center justify-between gap-4 border-b border-tone-100 p-6">
                        <div>
                            <h2 className="mb-1 text-lg font-semibold text-ink">
                                {isEdit ? 'Provider details' : 'New provider'}
                            </h2>
                            <p className="mb-0 text-sm text-muted">
                                {isEdit ? (
                                    <>
                                        Update the details for <strong>{insurance.name}</strong>.
                                    </>
                                ) : (
                                    'Fill in the information below to register a new insurance partner.'
                                )}
                            </p>
                        </div>
                        {insurance?.logo_url && (
                            <div className="shrink-0 rounded-xl border border-tone-100 bg-surface p-2">
                                <img
                                    src={insurance.logo_url}
                                    alt="Current logo"
                                    className="h-10 max-w-20 object-contain"
                                />
                            </div>
                        )}
                    </div>
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2">
                        <FormField
                            label="Insurance name"
                            htmlFor="name"
                            required
                            className="sm:col-span-2"
                            error={errors.name}
                        >
                            <TextInput
                                id="name"
                                type="text"
                                invalid={!!errors.name}
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="e.g. NHIF, AAR, Jubilee"
                                required
                            />
                        </FormField>

                        <FormField
                            label={isEdit ? 'New logo' : 'Provider logo'}
                            className="sm:col-span-2"
                            hint={isEdit ? 'Leave empty to keep the current logo.' : undefined}
                            error={errors.logo}
                        >
                            <div className="rounded-xl border border-dashed border-tone-200 bg-tint p-2 text-center">
                                <FilePond
                                    onupdatefiles={(fileItems) => setData('logo', fileItems[0]?.file)}
                                    allowMultiple={false}
                                    maxFiles={1}
                                    labelIdle={`Drop ${isEdit ? 'new ' : ''}logo or <span class="filepond--label-action">Browse</span>`}
                                    acceptedFileTypes={['image/*']}
                                />
                            </div>
                        </FormField>

                        <FormField
                            label="Website link"
                            htmlFor="link"
                            className="sm:col-span-2"
                            hint="Optional."
                            error={errors.link}
                        >
                            <div className="flex">
                                <span className="flex items-center rounded-l-lg border border-r-0 border-tone-200 bg-tint px-3 text-muted">
                                    <Icon name="globe" />
                                </span>
                                <TextInput
                                    id="link"
                                    type="url"
                                    className="rounded-l-none"
                                    value={data.link}
                                    onChange={(e) => setData('link', e.target.value)}
                                    placeholder="https://www.provider.com"
                                />
                            </div>
                        </FormField>

                        <FormField
                            label="Display priority"
                            htmlFor="sort_order"
                            className=""
                            hint="Lower numbers show first."
                            error={errors.sort_order}
                        >
                            <TextInput
                                id="sort_order"
                                type="number"
                                value={data.sort_order}
                                onChange={(e) => setData('sort_order', e.target.value)}
                            />
                        </FormField>
                        <FormField label="Status" className="">
                            <Checkbox
                                asSwitch
                                id="is_active"
                                className="mt-2"
                                label="Active and visible"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                            />
                        </FormField>

                        <div className="sm:col-span-2">
                            <FormActions
                                divided
                                submitLabel={isEdit ? 'Save changes' : 'Save provider'}
                                processing={processing}
                                cancelHref={route('insurances.index')}
                            />
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
