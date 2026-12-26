import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useRef, useState } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import StatusBadge from '@/Ui/StatusBadge';
import useConfirmAction from '@/Hooks/useConfirmAction';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { BUTTON_ACCENT, BUTTON_ACCENT_SM, BUTTON_SM } from '@/Ui/Buttons';
import Notice from '@/Ui/Notice';
import FormSelect from '@/Ui/FormSelect';
import Icon from '@/Ui/Icon';

const GROUPS = [
    { need: 'required', title: 'Required', icon: 'file-circle-check' },
    { need: 'conditional', title: 'Needed for your facility', icon: 'file-circle-plus' },
    { need: 'optional', title: 'Optional', icon: 'file' },
];

const formatSize = (bytes) =>
    bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

/** One document slot: what it is, why it's needed, and upload / replace / view / remove. */
function Slot({ slot, accept, maxMb, locked }) {
    const { errors } = usePage().props;
    const input = useRef(null);
    const [uploading, setUploading] = useState(false);
    const confirmAction = useConfirmAction();
    const doc = slot.document;
    const error = errors[`file_${slot.type}`];

    const upload = (file) => {
        if (!file) return;
        setUploading(true);
        router.post(
            route('setup.documents.store', slot.type),
            { file },
            {
                forceFormData: true,
                preserveScroll: true,
                errorBag: `file_${slot.type}`,
                onFinish: () => {
                    setUploading(false);
                    if (input.current) input.current.value = '';
                },
            },
        );
    };

    const remove = async () => {
        if (await confirmAction({ title: `Remove ${slot.label}?`, confirmLabel: 'Remove' })) {
            router.delete(route('setup.documents.destroy', doc.id), { preserveScroll: true });
        }
    };

    return (
        <li className="px-6 py-4">
            <div className="flex flex-wrap items-start gap-3">
                {doc ? (
                    <Icon name="circle-check" className="mt-1 text-lg text-emerald-700" />
                ) : (
                    <Icon name="circle" className="mt-1 text-lg text-muted" />
                )}
                <div className="grow">
                    <div className="font-semibold">{slot.label}</div>
                    <div className="text-sm text-muted">
                        {slot.issuer} · {slot.hint}
                        {slot.why && <span className="block">{slot.why}.</span>}
                    </div>
                    {doc && (
                        <div className="text-sm mt-2 flex flex-wrap items-center gap-2">
                            <StatusBadge status={doc.status} />
                            <a href={doc.url} target="_blank" rel="noopener">
                                {doc.name}
                            </a>
                            <span className="text-muted">
                                {formatSize(doc.size)} · {doc.uploaded}
                            </span>
                        </div>
                    )}
                    {doc?.reject_reason && <div className="text-sm text-red-700 mt-1">{doc.reject_reason}</div>}
                    {doc?.expires && (
                        <div className={`text-sm mt-1 ${doc.expires.soon ? 'text-red-700' : 'text-muted'}`}>
                            {doc.expires.past ? 'Expired' : 'Valid until'} {doc.expires.date}
                            {doc.expires.soon && '. Upload the renewal here when you have it.'}
                        </div>
                    )}
                    {doc?.read > 0 && (
                        <div className="text-sm text-muted mt-1">
                            We read {doc.read} details from it. Our team checks them next.
                        </div>
                    )}
                    {doc?.unreadable && (
                        <div className="text-sm text-muted mt-1">
                            We couldn&apos;t read it automatically; our team will check it by eye.
                        </div>
                    )}
                    {error?.file && (
                        <div className="text-sm text-red-700 mt-1" role="alert">
                            {error.file}
                        </div>
                    )}
                </div>
                <div className={`gap-2 ${locked ? 'hidden' : 'flex'}`}>
                    <input
                        ref={input}
                        type="file"
                        accept={accept}
                        className="hidden"
                        id={`file_${slot.type}`}
                        onChange={(e) => upload(e.target.files[0])}
                    />
                    <button
                        type="button"
                        className={doc ? BUTTON_SM : BUTTON_ACCENT_SM}
                        onClick={() => input.current?.click()}
                        disabled={uploading}
                        title={`PDF, JPEG, PNG or HEIC, up to ${maxMb} MB`}
                    >
                        {uploading ? 'Uploading…' : doc ? 'Replace' : 'Upload'}
                    </button>
                    {doc && (
                        <button type="button" className={BUTTON_SM} onClick={remove}>
                            Remove
                        </button>
                    )}
                </div>
            </div>
        </li>
    );
}

/** Submit for review once every required document is in (setup), or what happens next (in review). */
function ReviewPanel({ review }) {
    const { errors } = usePage().props;
    const confirmAction = useConfirmAction();
    const [submitting, setSubmitting] = useState(false);

    if (review.status === 'in_review') {
        return (
            <Notice icon="user-check" title={`Submitted for review on ${review.submitted}`}>
                <div>
                    Our team is checking your documents against the official registers. Your documents can&apos;t be
                    changed while they do. We&apos;ll email you when your facility is verified, or if anything needs
                    fixing.
                </div>
            </Notice>
        );
    }
    if (review.status !== 'setup') return null;

    const submit = async () => {
        const ok = await confirmAction({
            title: 'Submit your documents for review?',
            message:
                'Our team checks every required document. You can’t change them while they do; if anything needs fixing, we’ll tell you and you can upload it again.',
            confirmLabel: 'Submit for review',
        });
        if (!ok) return;
        setSubmitting(true);
        router.post(
            route('setup.documents.submit'),
            {},
            { preserveScroll: true, onFinish: () => setSubmitting(false) },
        );
    };

    return (
        <DashboardPanel title="Submit for review" icon="paper-plane" headerVariant="section" bodyClassName="p-4">
            {review.missing.length > 0 ? (
                <>
                    <p className="text-sm mb-2">Before you can submit, upload:</p>
                    <ul className="text-sm mb-0">
                        {review.missing.map((label) => (
                            <li key={label}>{label}</li>
                        ))}
                    </ul>
                </>
            ) : (
                <>
                    <p className="text-sm mb-4">
                        Every required document is in. Submit them and our team will review them. Clinical features open
                        once all of them are approved.
                    </p>
                    <button type="button" className={BUTTON_ACCENT} onClick={submit} disabled={submitting}>
                        <Icon name="paper-plane" className="mr-2" />
                        Submit for review
                    </button>
                </>
            )}
            {errors.submit && (
                <div className="text-sm text-red-700 mt-2" role="alert">
                    {errors.submit}
                </div>
            )}
        </DashboardPanel>
    );
}

/** Verification documents (Onboarding v2, phase 3). */
function Documents({ slots, legalForm, legalForms, askLegalForm, progress, accept, maxMb, review }) {
    const form = useForm({ legal_form: legalForm ?? '' });
    const locked = review.status === 'in_review';

    return (
        <AuthenticatedLayout
            headerTitle="Documents"
            breadcrumbs={[
                { label: 'Setup', url: route('setup.index') },
                { label: 'Documents', active: true },
            ]}
        >
            <Head title="Documents" />

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-8 flex flex-col gap-4">
                    {askLegalForm && (
                        <DashboardPanel
                            title="How is your facility registered?"
                            icon="building"
                            headerVariant="section"
                            bodyClassName="p-4"
                        >
                            <form
                                className="flex flex-wrap gap-2 items-center"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    form.post(route('setup.documents.legal-form'), { preserveScroll: true });
                                }}
                            >
                                <FormSelect
                                    className="w-auto"
                                    placeholder={null}
                                    aria-label="How your facility is registered"
                                    value={form.data.legal_form}
                                    onChange={(e) => form.setData('legal_form', e.target.value)}
                                    required
                                >
                                    <option value="">Choose one</option>
                                    {Object.entries(legalForms).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </FormSelect>
                                <button type="submit" className={BUTTON_ACCENT} disabled={form.processing}>
                                    Save
                                </button>
                                <span className="text-sm text-muted">This decides whether we need a CR12.</span>
                            </form>
                        </DashboardPanel>
                    )}

                    {GROUPS.map((group) => {
                        const items = slots.filter((s) => s.need === group.need);
                        if (items.length === 0) return null;
                        return (
                            <DashboardPanel
                                key={group.need}
                                title={group.title}
                                icon={group.icon}
                                headerVariant="section"
                            >
                                <ul className="divide-y divide-tone-100">
                                    {items.map((slot) => (
                                        <Slot
                                            key={slot.type}
                                            slot={slot}
                                            accept={accept}
                                            maxMb={maxMb}
                                            locked={locked}
                                        />
                                    ))}
                                </ul>
                            </DashboardPanel>
                        );
                    })}
                </div>

                <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
                    <ReviewPanel review={review} />
                    <DashboardPanel title="Progress" icon="list-check" headerVariant="section" bodyClassName="p-4">
                        <div className="text-2xl font-semibold">
                            {progress.done} of {progress.total}
                        </div>
                        <p className="text-sm text-muted">required documents uploaded.</p>
                        <p className="text-sm mb-2">
                            Upload clear photos or scans: PDF, JPEG, PNG or HEIC, up to {maxMb} MB each. Files stay
                            private to your facility and the Tibu verification team.
                        </p>
                        <p className="text-sm text-muted mb-4">
                            Uploading the KMPDC payment receipt instead of the licence is the most common mistake.
                        </p>
                        <Link href={route('setup.index')} className={BUTTON_SM}>
                            Back to setup
                        </Link>
                    </DashboardPanel>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}

Documents.layout = AuthenticatedLayout.persistent;

export default Documents;
