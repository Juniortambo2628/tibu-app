import { CHECKBOX } from '@/Ui/DashboardTable';
import Notice from '@/Ui/Notice';
import { Link, router, useForm, usePage } from '@inertiajs/react';
import { Fragment } from 'react';
import DashboardPanel from '@/Ui/DashboardPanel';
import FactList from '@/Ui/FactList';
import FormField from '@/Ui/FormField';
import FormSection from '@/Ui/FormSection';
import FormSelect from '@/Ui/FormSelect';
import StatusBadge from '@/Ui/StatusBadge';
import TextInput from '@/Ui/TextInput';
import useConfirmAction from '@/Hooks/useConfirmAction';
import ControlLayout from '@/Layouts/ControlLayout';
import { toOptions } from '@/Utils/formatUtils';
import { BUTTON, BUTTON_ACCENT, BUTTON_DANGER, BUTTON_SM } from '@/Ui/Buttons';
import TextArea from '@/Ui/TextArea';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const CHECK_TITLES = { ready: 'Ready', attention: 'Needs attention', failed: 'Failed' };
const CHECK_ICONS = { ready: 'circle-check', attention: 'triangle-exclamation', failed: 'circle-xmark' };
const CHECK_ROW = {
    pass: { icon: 'circle-check', tone: 'text-emerald-700' },
    warn: { icon: 'triangle-exclamation', tone: 'text-amber-700' },
    fail: { icon: 'circle-xmark', tone: 'text-red-700' },
};

export default function Show({ request: r, tiers, kmhflUrl, documents = [], audit = [], checks = null }) {
    const { errors } = usePage().props;
    const approval = useForm({ facility_name: r.facility_name, tier: r.tier ?? '' });
    const decline = useForm({ review_note: '' });
    const confirmAction = useConfirmAction();

    const changes = useForm({ note: r.changes_note ?? '' });

    // Verify the facility (Onboarding v2, phase 5): every required document must be accepted.
    const verify = async () => {
        const ok = await confirmAction({
            title: `Verify ${r.facility_name}?`,
            message: 'This unlocks patient records, billing and every other feature, and emails the facility.',
            confirmLabel: 'Verify facility',
        });
        if (ok) router.post(route('control.requests.verify', r.id), {}, { preserveScroll: true });
    };

    const phoneHref = `tel:${(r.contact_phone ?? '').replace(/[^0-9+]/g, '')}`;

    return (
        <ControlLayout
            title={r.facility_name}
            breadcrumbs={[
                { label: 'Requests', url: route('control.requests.index') },
                { label: r.facility_name, active: true },
            ]}
            actions={<StatusBadge status={r.status} />}
        >
            {errors.request && (
                <Notice tone="danger" className="mb-6">
                    {errors.request}
                </Notice>
            )}

            <div className="tibu-row gap-6">
                <div className="col-span-12 lg:col-span-7">
                    <DashboardPanel
                        title="Request"
                        icon="clipboard-list"
                        headerVariant="section"
                        bodyClassName="px-4 py-2"
                    >
                        <FactList
                            items={[
                                {
                                    label: 'Contact',
                                    value: r.contact_role ? `${r.contact_name} · ${r.contact_role}` : r.contact_name,
                                },
                                { label: 'Email', value: <a href={`mailto:${r.contact_email}`}>{r.contact_email}</a> },
                                { label: 'Phone', value: <a href={phoneHref}>{r.contact_phone}</a> },
                                { label: 'Type', value: r.facility_type ?? r.tier_label ?? '—' },
                                { label: 'Ownership', value: r.ownership },
                                { label: 'Level', value: r.level },
                                { label: 'County', value: r.county ?? '—' },
                                {
                                    label: 'MFL code',
                                    value: r.mfl_code && (
                                        <>
                                            <code>{r.mfl_code}</code> ·{' '}
                                            <a href={kmhflUrl} target="_blank" rel="noopener">
                                                look up on KMHFL
                                            </a>
                                            {r.tenant_id && (
                                                <label className="ml-2 inline-flex items-center gap-1.5 text-sm">
                                                    <input
                                                        type="checkbox"
                                                        className={CHECKBOX}
                                                        checked={r.mfl_verified}
                                                        onChange={(e) =>
                                                            router.post(
                                                                route('control.requests.mfl-verified', r.id),
                                                                { verified: e.target.checked },
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                    />
                                                    <span>verified on KMHFL</span>
                                                </label>
                                            )}
                                        </>
                                    ),
                                },
                                { label: 'Services', value: r.services },
                                { label: 'Size', value: r.size },
                                { label: 'Records today', value: r.records },
                                { label: 'Payers', value: r.payers },
                                { label: 'Start', value: r.go_live },
                                { label: 'Received', value: r.received },
                                { label: 'Message', value: r.message },
                                {
                                    label: 'Email check',
                                    value: r.email_verified ? 'Confirmed with a code' : null,
                                },
                                {
                                    label: r.self_serve ? 'Set up' : 'Reviewed',
                                    value:
                                        r.reviewed &&
                                        `${r.reviewed}${r.self_serve ? ' by the applicant (setup mode)' : r.reviewer ? ` by ${r.reviewer}` : ''}`,
                                },
                                { label: 'Reason', value: r.review_note },
                                {
                                    label: 'Facility',
                                    value: r.tenant_id && (
                                        <>
                                            <code>{r.tenant_id}</code> ·{' '}
                                            <a href={`/f/${r.tenant_id}/login`} target="_blank" rel="noopener">
                                                sign-in page
                                            </a>
                                        </>
                                    ),
                                },
                            ]}
                        />
                    </DashboardPanel>
                </div>

                {r.tenant_setup && (
                    <div className="col-span-12 lg:col-span-5 flex flex-col gap-4">
                        <FormSection title="Verification" icon="shield-halved" bodyClassName="p-4" className="mb-0">
                            {r.in_review ? (
                                <Notice tone="info" icon="user-check" className="mb-4">
                                    Documents submitted for review on {r.submitted}. The facility can&apos;t change them
                                    until you verify it or ask for changes.
                                </Notice>
                            ) : (
                                <p className="text-muted text-sm">
                                    Created from the Get Started wizard and in setup mode: clinical features stay locked
                                    until you verify it. The facility hasn&apos;t submitted its documents for review
                                    yet.
                                </p>
                            )}
                            <p className="text-muted text-sm">
                                Review each document below, then verify, or ask the facility for changes.
                            </p>
                            {r.changes_requested && (
                                <Notice tone="warning" className="mb-4">
                                    Changes requested on {r.changes_requested}: {r.changes_note}
                                </Notice>
                            )}
                            <button type="button" className={cx(BUTTON_ACCENT, 'mb-6')} onClick={verify}>
                                <Icon name="circle-check" className="mr-2" />
                                Verify facility
                            </button>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    changes.post(route('control.requests.request-changes', r.id), {
                                        preserveScroll: true,
                                    });
                                }}
                            >
                                <FormField
                                    label="Ask for changes"
                                    htmlFor="changes_note"
                                    error={changes.errors.note}
                                    className="mb-2"
                                >
                                    <TextArea
                                        id="changes_note"
                                        rows={3}
                                        placeholder="What should the facility fix? Rejected documents are listed for them too."
                                        value={changes.data.note}
                                        onChange={(e) => changes.setData('note', e.target.value)}
                                    />
                                </FormField>
                                <button type="submit" className={BUTTON} disabled={changes.processing}>
                                    Send to facility
                                </button>
                            </form>
                        </FormSection>
                    </div>
                )}
                {r.verified && (
                    <div className="col-span-12 lg:col-span-5">
                        <Notice tone="success">Verified on {r.verified}.</Notice>
                    </div>
                )}

                {r.pending && (
                    <div className="col-span-12 lg:col-span-5 flex flex-col gap-4">
                        <FormSection
                            title="Approve and provision"
                            icon="check-circle"
                            bodyClassName="p-4"
                            className="mb-0"
                        >
                            <p className="mb-4 text-sm text-muted">
                                Creates the facility&apos;s own database and makes {r.contact_email} its admin. They are
                                emailed the sign-in link; the password is shown to you once.
                            </p>
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    approval.post(route('control.requests.approve', r.id));
                                }}
                                className="tibu-row gap-4"
                            >
                                <FormField
                                    label="Facility name"
                                    htmlFor="facility_name"
                                    error={approval.errors.facility_name}
                                    className="col-span-12"
                                >
                                    <TextInput
                                        id="facility_name"
                                        value={approval.data.facility_name}
                                        onChange={(e) => approval.setData('facility_name', e.target.value)}
                                        required
                                    />
                                </FormField>
                                <FormField
                                    label="Type"
                                    htmlFor="tier"
                                    error={approval.errors.tier}
                                    className="col-span-12"
                                >
                                    <FormSelect
                                        id="tier"
                                        value={approval.data.tier}
                                        onChange={(e) => approval.setData('tier', e.target.value)}
                                        options={toOptions(tiers)}
                                        placeholder="Not set"
                                    />
                                </FormField>
                                <div className="col-span-12">
                                    <button type="submit" className={BUTTON_ACCENT} disabled={approval.processing}>
                                        {approval.processing && <Icon name="spinner" className="animate-spin mr-2" />}
                                        Approve and provision
                                    </button>
                                </div>
                            </form>
                        </FormSection>

                        <FormSection title="Decline" icon="times-circle" bodyClassName="p-4" className="mb-0">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    decline.post(route('control.requests.decline', r.id));
                                }}
                                className="tibu-row gap-4"
                            >
                                <FormField
                                    label="Reason (kept on record, not sent)"
                                    htmlFor="review_note"
                                    error={decline.errors.review_note}
                                    className="col-span-12"
                                >
                                    <TextArea
                                        id="review_note"
                                        rows={3}
                                        maxLength={2000}
                                        value={decline.data.review_note}
                                        onChange={(e) => decline.setData('review_note', e.target.value)}
                                        required
                                    />
                                </FormField>
                                <div className="col-span-12">
                                    <button type="submit" className={BUTTON_DANGER} disabled={decline.processing}>
                                        Decline request
                                    </button>
                                </div>
                            </form>
                        </FormSection>
                    </div>
                )}
            </div>

            {checks && checks.rows.length > 0 && (
                <DashboardPanel
                    title={`Pre-verification: ${CHECK_TITLES[checks.overall]}`}
                    icon={CHECK_ICONS[checks.overall]}
                    headerVariant="section"
                    className="mt-6"
                    bodyClassName="p-4"
                >
                    <p className="text-sm text-muted">
                        Cross-checks between the documents and the Get Started answers. They update after every
                        correction. You make the final decision.
                    </p>
                    <ul className="mb-0">
                        {checks.rows.map((c, i) => (
                            <li key={i} className="flex gap-2 mb-1 text-sm">
                                <Icon
                                    name={CHECK_ROW[c.status]?.icon}
                                    className={`mt-1 ${CHECK_ROW[c.status]?.tone ?? ''}`}
                                />
                                <span>
                                    <span className="text-muted">{c.group}:</span> {c.message}
                                    <span className="sr-only"> ({c.status})</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </DashboardPanel>
            )}

            {documents.length > 0 && (
                <DashboardPanel
                    title={`Documents: ${documents.filter((d) => d.name).length} of ${documents.length} uploaded`}
                    icon="folder-open"
                    headerVariant="section"
                    className="mt-6"
                >
                    <ul className="divide-y divide-tone-100">
                        {documents.map((d) => (
                            <li key={d.type} className="py-3 px-6">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="grow">
                                        {d.label}
                                        {d.need === 'optional' && (
                                            <span className="text-muted text-sm"> (optional)</span>
                                        )}
                                    </span>
                                    {d.url ? (
                                        <>
                                            <StatusBadge status={d.status} />
                                            <a href={d.url} target="_blank" rel="noopener" className="text-sm">
                                                {d.name}
                                            </a>
                                            <span className="text-sm text-muted">{d.uploaded}</span>
                                            <Link href={d.review_url} className={BUTTON_SM}>
                                                Review
                                            </Link>
                                        </>
                                    ) : (
                                        <span className="text-sm text-muted">Not uploaded</span>
                                    )}
                                </div>
                                {d.reject_reason && <div className="text-sm text-red-700 mt-1">{d.reject_reason}</div>}
                                {d.note && <div className="text-sm text-muted mt-1">{d.note}</div>}
                                {d.fields.length > 0 && (
                                    <dl className="tibu-row gap-x-6 text-sm mb-0 mt-2">
                                        {d.fields.map((f) => (
                                            <Fragment key={f.name}>
                                                <dt className="col-span-12 sm:col-span-4 text-muted font-normal">
                                                    {f.name.replaceAll('_', ' ')}
                                                </dt>
                                                <dd className="col-span-12 sm:col-span-8 mb-1">
                                                    {f.value}{' '}
                                                    <span
                                                        className={`text-sm ${f.confidence < 0.7 ? 'text-amber-800' : 'text-muted'}`}
                                                        title="How sure the reader is"
                                                    >
                                                        ({Math.round(f.confidence * 100)}%
                                                        {f.confidence < 0.7 ? ', check' : ''})
                                                    </span>
                                                </dd>
                                            </Fragment>
                                        ))}
                                        {d.expires_on && (
                                            <>
                                                <dt className="col-span-12 sm:col-span-4 text-muted font-normal">
                                                    expires
                                                </dt>
                                                <dd className="col-span-12 sm:col-span-8 mb-1">{d.expires_on}</dd>
                                            </>
                                        )}
                                    </dl>
                                )}
                                {d.read_by && <div className="text-sm text-muted">Read with {d.read_by}.</div>}
                            </li>
                        ))}
                    </ul>
                </DashboardPanel>
            )}
            {audit.length > 0 && (
                <DashboardPanel
                    title="Review history"
                    icon="clock-rotate-left"
                    headerVariant="section"
                    className="mt-6"
                    bodyClassName="p-4"
                >
                    <ul className="text-sm mb-0">
                        {audit.map((a) => (
                            <li key={a.id} className="mb-1">
                                <span className="text-muted">{a.when}</span> · {a.by}: {a.action.replaceAll('_', ' ')}
                                {a.field && ` ${a.field} “${a.old || '—'}” → “${a.new || '—'}”`}
                                {a.note && <span className="text-muted"> ({a.note})</span>}
                            </li>
                        ))}
                    </ul>
                </DashboardPanel>
            )}
        </ControlLayout>
    );
}

Show.layout = ControlLayout.persistent;
