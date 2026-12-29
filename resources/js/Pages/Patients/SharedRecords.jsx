import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import DashboardPanel from '@/Ui/DashboardPanel';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { formatDateOnly, formatDateTime } from '@/Utils/dateUtils';
import EmptyState from '@/Ui/EmptyState';
import FormField from '@/Ui/FormField';
import Notice from '@/Ui/Notice';
import TextInput from '@/Ui/TextInput';
import { BUTTON, BUTTON_ACCENT, BUTTON_DANGER_SM } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** Resources of one type from a FHIR Bundle. */
const resourcesOf = (bundle, type) =>
    (bundle?.entry || []).map((e) => e.resource).filter((r) => r.resourceType === type);

const quantity = (c) => {
    const v = c.valueQuantity;
    if (!v) return c.valueString || '';
    const unit = { Cel: '°C', '/min': '/min', '%': '%', 'mm[Hg]': 'mmHg', 'kg/m2': 'kg/m²' }[v.unit] ?? v.unit;
    const tight = unit && (unit.startsWith('/') || unit === '%');
    return `${v.value}${tight ? '' : ' '}${unit}`;
};

function vitalsLine(obs) {
    const comps = obs.component || [];
    const sys = comps.find((c) => c.code?.coding?.[0]?.code === '8480-6');
    const dia = comps.find((c) => c.code?.coding?.[0]?.code === '8462-4');
    const parts = [];
    if (sys && dia) parts.push(`BP ${sys.valueQuantity.value}/${dia.valueQuantity.value} mmHg`);
    comps.filter((c) => c !== sys && c !== dia).forEach((c) => parts.push(`${c.code?.text}: ${quantity(c)}`));
    return parts.join(' · ');
}

function Section({ title, icon, items, empty = 'None recorded', render }) {
    return (
        <section>
            <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted">
                <Icon name={icon} />
                {title}
            </h3>
            {items.length === 0 ? (
                <p className="text-sm text-muted">{empty}</p>
            ) : (
                <ul className="divide-y divide-tone-100 text-sm text-body">
                    {items.map((item) => (
                        <li key={item.id} className="py-2">
                            {render(item)}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function FacilitySummary({ summary }) {
    const { bundle } = summary;
    const conditions = resourcesOf(bundle, 'Condition');
    const chronic = conditions.filter((c) => c.category?.[0]?.coding?.[0]?.code === 'problem-list-item');
    const diagnoses = conditions.filter((c) => c.category?.[0]?.coding?.[0]?.code === 'encounter-diagnosis');

    return (
        <DashboardPanel title={summary.facility} icon="hospital" bodyClassName="grid gap-6 p-4">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="grid content-start gap-6">
                    <Section
                        title="Allergies"
                        icon="triangle-exclamation"
                        items={resourcesOf(bundle, 'AllergyIntolerance')}
                        render={(a) => <span className="font-semibold text-red-700">{a.code?.text}</span>}
                    />
                    <Section
                        title="Long-term conditions"
                        icon="notes-medical"
                        items={chronic}
                        render={(c) => <span className="font-semibold">{c.code?.text}</span>}
                    />
                    <Section
                        title="Current medications (last 6 months)"
                        icon="pills"
                        items={resourcesOf(bundle, 'MedicationRequest')}
                        render={(m) => (
                            <>
                                <div className="font-semibold">{m.medicationCodeableConcept?.text}</div>
                                <div className="text-xs text-muted">
                                    {[m.dosageInstruction?.[0]?.text, m.authoredOn && formatDateOnly(m.authoredOn)]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </div>
                            </>
                        )}
                    />
                </div>
                <div className="grid content-start gap-6">
                    <Section
                        title="Diagnoses"
                        icon="stethoscope"
                        items={diagnoses}
                        render={(c) => (
                            <>
                                <div className="font-semibold">{c.code?.text}</div>
                                <div className="text-xs text-muted">
                                    {c.recordedDate && formatDateOnly(c.recordedDate)}
                                </div>
                            </>
                        )}
                    />
                    <Section
                        title="Recent lab results"
                        icon="flask"
                        items={resourcesOf(bundle, 'Observation').filter(
                            (o) => o.category?.[0]?.coding?.[0]?.code === 'laboratory',
                        )}
                        render={(o) => (
                            <>
                                <div className="font-semibold">{o.code?.text}</div>
                                {o.valueString && <div>{o.valueString}</div>}
                                <div className="text-xs text-muted">
                                    {[
                                        o.effectiveDateTime && formatDateOnly(o.effectiveDateTime),
                                        o.referenceRange?.[0]?.text && `Normal: ${o.referenceRange[0].text}`,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </div>
                            </>
                        )}
                    />
                    <Section
                        title="Recent vital signs"
                        icon="heart-pulse"
                        items={resourcesOf(bundle, 'Observation').filter(
                            (o) => o.category?.[0]?.coding?.[0]?.code === 'vital-signs',
                        )}
                        render={(o) => (
                            <>
                                <div className="font-semibold">{vitalsLine(o)}</div>
                                <div className="text-xs text-muted">
                                    {o.effectiveDateTime && formatDateTime(o.effectiveDateTime)}
                                </div>
                            </>
                        )}
                    />
                </div>
            </div>
            <Section
                title="Visits"
                icon="calendar-check"
                items={resourcesOf(bundle, 'Encounter')}
                render={(e) => (
                    <div className="flex justify-between gap-3">
                        <span>{e.reasonCode?.[0]?.text || 'Consultation'}</span>
                        <span className="text-xs whitespace-nowrap text-muted">
                            {e.period?.start && formatDateOnly(e.period.start)}
                        </span>
                    </div>
                )}
            />
        </DashboardPanel>
    );
}

export default function SharedRecords({ patient, grant, summaries, error, notice, config }) {
    const consent = useForm({ purpose: '' });
    const verify = useForm({ code: '' });

    const requestCode = (e) => {
        e.preventDefault();
        consent.post(route('patients.shared-records.request', patient.patient_id), { preserveScroll: true });
    };
    const submitCode = (e) => {
        e.preventDefault();
        verify.post(route('patients.shared-records.verify', patient.patient_id), {
            preserveScroll: true,
            onSuccess: () => verify.reset('code'),
        });
    };
    const endAccess = () =>
        router.post(route('patients.shared-records.revoke', patient.patient_id), {}, { preserveScroll: true });

    /** The code field: spaced digits, red when the code was wrong. */
    const codeField = { className: cx('tracking-[0.3em]', verify.errors.code && 'is-invalid') };

    const ready = patient.has_national_id && patient.has_dob;

    return (
        <AuthenticatedLayout
            headerTitle="Records from other facilities"
            breadcrumbs={[
                { label: 'Patients', url: route('patients.index') },
                { label: patient.name || `PAT-${patient.patient_id}`, url: route('patients.show', patient.patient_id) },
                { label: 'Other facilities', active: true },
            ]}
        >
            <Head title={`Other facilities · ${patient.name}`} />

            <div className="grid gap-4">
                {notice && <Notice>{notice}</Notice>}
                {error && <Notice tone="danger">{error}</Notice>}

                {!ready && (
                    <DashboardPanel title="Before you can request records" icon="id-card" bodyClassName="p-4">
                        <p className="mb-4 text-sm text-body">
                            Records are matched by the patient&apos;s national ID (or birth certificate number) and date
                            of birth. {!patient.has_national_id && 'This patient has no ID number recorded. '}
                            {!patient.has_dob && 'This patient has no date of birth recorded.'}
                        </p>
                        <Link href={route('patients.edit', patient.patient_id)} className={BUTTON_ACCENT}>
                            Add to patient profile
                        </Link>
                    </DashboardPanel>
                )}

                {ready && !grant && (
                    <DashboardPanel title="Ask the patient for consent" icon="user-check" bodyClassName="p-4">
                        <p className="text-sm text-body">
                            We will look for <strong>{patient.name}</strong> ({patient.national_id_label}) at other Tibu
                            facilities and text a one-time code to the phone number they hold. The patient reads the
                            code out to you if they agree.
                        </p>
                        <p className="mt-1 mb-4 text-sm text-muted">
                            Access is read-only, lasts {config.access_hours} hours, and every viewing is logged.
                        </p>
                        <form
                            onSubmit={requestCode}
                            className="grid grid-cols-1 items-start gap-3 md:grid-cols-3"
                            noValidate
                        >
                            <FormField
                                label="Reason for access"
                                htmlFor="purpose"
                                error={consent.errors.purpose}
                                className="md:col-span-2"
                            >
                                <TextInput
                                    id="purpose"
                                    {...(consent.errors.purpose ? { className: 'is-invalid' } : {})}
                                    placeholder="e.g. Continuing antenatal care"
                                    value={consent.data.purpose}
                                    onChange={(e) => consent.setData('purpose', e.target.value)}
                                    maxLength={255}
                                />
                            </FormField>
                            <button
                                className={cx(BUTTON_ACCENT, 'justify-center md:mt-7')}
                                disabled={consent.processing}
                            >
                                Send code to patient
                            </button>
                        </form>
                    </DashboardPanel>
                )}

                {grant?.status === 'awaiting_code' && (
                    <DashboardPanel title="Enter the patient's code" icon="mobile-screen" bodyClassName="p-4">
                        <p className="mb-4 text-sm text-body">
                            A 6-digit code was texted to the patient
                            {grant.phones?.length ? ` (${grant.phones.join(', ')})` : ''}. It expires{' '}
                            {grant.code_expires_at ? `at ${formatDateTime(grant.code_expires_at)}` : 'soon'}.
                        </p>
                        <form onSubmit={submitCode} className="flex flex-wrap items-start gap-3" noValidate>
                            <FormField label="Code" htmlFor="code" error={verify.errors.code} className="w-48">
                                <TextInput
                                    id="code"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={6}
                                    {...codeField}
                                    value={verify.data.code}
                                    onChange={(e) => verify.setData('code', e.target.value.replace(/\D/g, ''))}
                                />
                            </FormField>
                            <div className="flex gap-2 sm:mt-7">
                                <button className={BUTTON_ACCENT} disabled={verify.processing}>
                                    Confirm consent
                                </button>
                                <button type="button" className={BUTTON} onClick={endAccess}>
                                    Cancel request
                                </button>
                            </div>
                        </form>
                    </DashboardPanel>
                )}

                {grant?.status === 'active' && (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm text-muted">
                                Consent given for “{grant.purpose}”. Access ends{' '}
                                {grant.expires_at ? formatDateTime(grant.expires_at) : 'soon'}. Read-only summary; notes
                                stay at each facility.
                            </p>
                            <button type="button" className={BUTTON_DANGER_SM} onClick={endAccess}>
                                End access now
                            </button>
                        </div>
                        {summaries.length === 0 ? (
                            <EmptyState
                                framed
                                icon="circle-info"
                                title="No records available"
                                message="The other facilities returned no records for this patient."
                            />
                        ) : (
                            summaries.map((s) => <FacilitySummary key={s.facility_id} summary={s} />)
                        )}
                    </>
                )}
            </div>
        </AuthenticatedLayout>
    );
}

SharedRecords.layout = AuthenticatedLayout.persistent;
