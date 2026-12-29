import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FormField from '@/Ui/FormField';
import TextInput from '@/Ui/TextInput';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Notice from '@/Ui/Notice';
import Icon from '@/Ui/Icon';

function StepIcon({ step }) {
    if (step.done) return <Icon name="circle-check" className="text-emerald-700 text-lg" />;
    if (step.soon) return <Icon name="clock" className="text-muted text-lg" />;
    return <Icon name="circle" className="text-accent text-lg" />;
}

function StepAction({ step }) {
    if (step.done === true && !step.url) return <span className="text-sm text-emerald-700 font-semibold">Done</span>;
    if (step.soon) return <span className="text-sm text-muted">Coming soon</span>;
    if (!step.url) return null;

    const label = step.done ? 'Edit' : step.key === 'preview' ? 'Open' : 'Start';
    const className = step.done ? BUTTON_SM : BUTTON_ACCENT_SM;

    return step.external ? (
        <a className={className} href={step.url} target="_blank" rel="noopener">
            {label} <Icon name="arrow-up-right-from-square" className="ml-1" />
        </a>
    ) : (
        <Link className={className} href={step.url}>
            {label}
        </Link>
    );
}

/** Invite another administrator by email (they choose their own password). */
function InviteForm({ onDone }) {
    const form = useForm({ first_name: '', last_name: '', email: '' });

    const submit = (e) => {
        e.preventDefault();
        form.post(route('users.invite-admin'), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                onDone();
            },
        });
    };

    const field = (key, label, props = {}) => (
        <FormField
            label={label}
            htmlFor={`invite_${key}`}
            error={form.errors[key]}
            className="col-span-12 sm:col-span-4"
        >
            <TextInput
                id={`invite_${key}`}
                value={form.data[key]}
                onChange={(e) => form.setData(key, e.target.value)}
                required
                {...props}
            />
        </FormField>
    );

    return (
        <form onSubmit={submit} className="tibu-row gap-2 items-end px-6 pb-4">
            {field('first_name', 'First name', { maxLength: 80 })}
            {field('last_name', 'Last name', { maxLength: 80 })}
            {field('email', 'Email', { type: 'email', maxLength: 255 })}
            <div className="col-span-12 flex gap-2">
                <button type="submit" className={BUTTON_ACCENT_SM} disabled={form.processing}>
                    Send invitation
                </button>
                <button type="button" className={BUTTON_SM} onClick={onDone}>
                    Cancel
                </button>
            </div>
        </form>
    );
}

/** The setup checklist (Onboarding v2): where a facility in setup mode lands after signing in. */
function Index({ facilityName, inSetup, inReview = false, steps, changesNote = null }) {
    const [inviting, setInviting] = useState(false);
    const done = steps.filter((s) => s.done === true).length;
    const countable = steps.filter((s) => s.done !== null).length;

    return (
        <AuthenticatedLayout headerTitle="Set up your facility" breadcrumbs={[{ label: 'Setup', active: true }]}>
            <Head title="Setup" />

            {changesNote && (
                <Notice tone="warning" title="Our team asked for a few changes" className="mb-6">
                    <div className="whitespace-pre-line">{changesNote}</div>
                    <Link href={route('setup.documents')} className={cx(BUTTON_SM, 'mt-2')}>
                        Open your documents
                    </Link>
                </Notice>
            )}
            <div className="tibu-row gap-6">
                <div className="col-span-12 xl:col-span-8">
                    <DashboardPanel
                        title={`${facilityName}: ${done} of ${countable} done`}
                        icon="list-check"
                        headerVariant="section"
                    >
                        <ol className="divide-y divide-tone-100">
                            {steps.map((step) => (
                                <li key={step.key} className="px-4 py-3 p-0">
                                    <div className="flex items-center gap-3 px-6 py-4">
                                        <StepIcon step={step} />
                                        <div className="grow">
                                            <div className={`font-semibold ${step.soon ? 'text-muted' : ''}`}>
                                                {step.title}
                                            </div>
                                            {step.text && <div className="text-sm text-muted">{step.text}</div>}
                                        </div>
                                        {step.invite ? (
                                            !inviting && (
                                                <button
                                                    type="button"
                                                    className={step.done ? BUTTON_SM : BUTTON_ACCENT_SM}
                                                    onClick={() => setInviting(true)}
                                                >
                                                    {step.done ? 'Invite another' : 'Invite'}
                                                </button>
                                            )
                                        ) : (
                                            <StepAction step={step} />
                                        )}
                                    </div>
                                    {step.invite && inviting && <InviteForm onDone={() => setInviting(false)} />}
                                </li>
                            ))}
                        </ol>
                    </DashboardPanel>
                </div>

                <div className="col-span-12 xl:col-span-4">
                    <DashboardPanel
                        title="Verification"
                        icon="shield-halved"
                        headerVariant="section"
                        bodyClassName="p-4"
                    >
                        {inSetup ? (
                            <>
                                <p className="mb-2">
                                    {inReview
                                        ? 'Your documents are with our team. '
                                        : 'Upload your documents and submit them for review. '}
                                    Patient records, appointments, billing and the other clinical features open once our
                                    team has approved all your required documents.
                                </p>
                                <p className="text-sm text-muted mb-0">
                                    We will email you as soon as that is done. Questions? Reply to any email from us.
                                </p>
                            </>
                        ) : (
                            <p className="mb-0">
                                <Icon name="circle-check" className="text-emerald-700 mr-2" />
                                Your facility is verified. Everything is open.
                            </p>
                        )}
                    </DashboardPanel>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Index.layout = AuthenticatedLayout.persistent;

export default Index;
