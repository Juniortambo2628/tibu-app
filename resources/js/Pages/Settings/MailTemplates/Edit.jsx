import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import TextArea from '@/Ui/TextArea';
import Icon from '@/Ui/Icon';

export default function Edit({ template }) {
    const { data, setData, post, processing, errors } = useForm({
        subject: template.subject || '',
        html_template: template.html_template || '',
        text_template: template.text_template || '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('mail-templates.update', template.id));
    };

    return (
        <AuthenticatedLayout
            headerTitle={`Edit template: ${template.mailable}`}
            breadcrumbs={[
                { label: 'Email templates', url: route('mail-templates.index') },
                { label: 'Edit', active: true },
            ]}
        >
            <Head title={`Edit ${template.mailable}`} />

            <div className="mt-6 px-0">
                <div className="tibu-row gap-x-6">
                    <div className="col-span-12 lg:col-span-8">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl">
                            <div className="p-6">
                                <form onSubmit={submit} className="grid gap-6">
                                    <FormField
                                        label="Email subject"
                                        htmlFor="subject"
                                        className=""
                                        error={errors.subject}
                                    >
                                        <TextInput
                                            id="subject"
                                            type="text"
                                            invalid={!!errors.subject}
                                            value={data.subject}
                                            onChange={(e) => setData('subject', e.target.value)}
                                            placeholder="Enter email subject"
                                        />
                                    </FormField>

                                    <FormField
                                        label="HTML template"
                                        htmlFor="html_template"
                                        className=""
                                        hint={
                                            <>
                                                Use double curly braces for variables, e.g. <code>{`{{ name }}`}</code>.
                                            </>
                                        }
                                        error={errors.html_template}
                                    >
                                        <TextArea
                                            id="html_template"
                                            invalid={!!errors.html_template}
                                            rows={15}
                                            value={data.html_template}
                                            onChange={(e) => setData('html_template', e.target.value)}
                                            placeholder="<p>Hello {{ name }},</p>..."
                                        />
                                    </FormField>

                                    <FormField
                                        label="Text template"
                                        htmlFor="text_template"
                                        className=""
                                        hint="Optional."
                                        error={errors.text_template}
                                    >
                                        <TextArea
                                            id="text_template"
                                            rows={8}
                                            value={data.text_template}
                                            onChange={(e) => setData('text_template', e.target.value)}
                                            placeholder="Hello {{ name }},..."
                                        />
                                    </FormField>

                                    <div className="flex justify-end gap-2">
                                        <button type="button" className={BUTTON} onClick={() => window.history.back()}>
                                            Cancel
                                        </button>
                                        <button type="submit" className={BUTTON_ACCENT} disabled={processing}>
                                            {processing ? (
                                                <>
                                                    <Icon name="spinner" className="animate-spin mr-2" />
                                                    Saving…
                                                </>
                                            ) : (
                                                <>
                                                    <Icon name="save" className="mr-2" /> Save template
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>

                    <div className="col-span-12 lg:col-span-4">
                        <div className="tibu-card border-0 shadow-sm rounded-2xl bg-tint">
                            <div className="p-6">
                                <h6 className="font-semibold mb-4">
                                    <Icon name="magic" className="mr-2 text-accent" /> Template tips
                                </h6>
                                <ul className="mb-0 list-disc space-y-4 pl-5 text-sm text-muted">
                                    <li>
                                        <strong>Placeholders:</strong> You can use placeholders like{' '}
                                        <code>{`{{ first_name }}`}</code>, <code>{`{{ last_name }}`}</code>, etc.,
                                        depending on the data sent to the notification.
                                    </li>
                                    <li>
                                        <strong>Styling:</strong> Use inline CSS for maximum compatibility across email
                                        clients.
                                    </li>
                                    <li>
                                        <strong>Fallback:</strong> If no template is found, the system uses the default
                                        Laravel notification layout.
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Edit.layout = AuthenticatedLayout.persistent;
