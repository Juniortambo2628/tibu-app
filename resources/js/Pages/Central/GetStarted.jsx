import { useEffect, useState } from 'react';
import { Link, useForm, usePage } from '@inertiajs/react';
import { Container, Eyebrow, Photo } from '@okjt/site';
import { StepFlow } from '@okjt/ui';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import PlatformSite from '@/Site/PlatformSite';
import { Check, Choices, Field, InlineNotice, JoinSteps, PillButton } from '@/Site/ui';

/** "Can't find your type?": a typed name is matched to a Form XIII type by the server. */
function TypeHint({ form, open }) {
    const [shown, setShown] = useState(open);
    return (
        <div className="rounded-2xl border border-line bg-paper p-4">
            <button
                type="button"
                className="text-sm font-semibold text-accent hover:text-accent-strong"
                aria-expanded={shown}
                onClick={() => setShown((v) => !v)}
            >
                Can't find your type?
            </button>
            {shown && (
                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                    <Field
                        id="type_hint"
                        label="What do you call your facility?"
                        placeholder="e.g. Medical centre, Mission hospital"
                        maxLength={80}
                        value={form.data.type_hint ?? ''}
                        onChange={(e) => form.setData('type_hint', e.target.value)}
                        className="flex-1"
                    />
                    <PillButton type="submit" variant="outline" size="sm" name="match_type" value="1" data-match-type>
                        Find it
                    </PillButton>
                </div>
            )}
        </div>
    );
}

function FacilityStep({ form, options, typeMatched, typeUnmatched }) {
    const { data, setData, errors } = form;
    const typeName = Object.fromEntries(options.facility_types.flatMap(([, items]) => items))[data.facility_type];

    return (
        <>
            <Field
                id="facility_name"
                label="Facility name"
                required
                maxLength={255}
                autoComplete="organization"
                value={data.facility_name ?? ''}
                onChange={(e) => setData('facility_name', e.target.value)}
                hint="As it appears on your KMPDC licence."
                error={errors.facility_name}
            />

            {typeMatched && (
                <InlineNotice>
                    We matched “{typeMatched}” to <strong>{typeName}</strong>. Change it below if that isn't right.
                </InlineNotice>
            )}
            {typeUnmatched && (
                <InlineNotice>We couldn't match “{typeUnmatched}”. Choose the closest type below.</InlineNotice>
            )}

            <Choices
                name="facility_type"
                legend="Type of facility"
                groups={Object.fromEntries(options.facility_types)}
                value={data.facility_type}
                onChange={(v) => setData('facility_type', v)}
                required
                hint="As registered with KMPDC (Form XIII)."
                error={errors.facility_type}
            />
            <TypeHint form={form} open={Boolean(typeUnmatched || errors.facility_type)} />

            <Choices
                name="ownership"
                legend="Who owns it?"
                options={options.ownership}
                value={data.ownership}
                onChange={(v) => setData('ownership', v)}
                required
                error={errors.ownership}
            />
            <Choices
                name="level_digit"
                legend="KMPDC level"
                options={options.levels}
                value={data.level_digit}
                onChange={(v) => setData('level_digit', v)}
                required
                hint="Printed on your licence, e.g. “LEVEL 3A”."
                error={errors.level_digit}
            />
            <Choices
                name="level_suffix"
                legend="Sub-level (if your licence shows one)"
                variant="chips"
                options={options.level_suffixes}
                value={data.level_suffix ?? ''}
                onChange={(v) => setData('level_suffix', v)}
                error={errors.level_suffix}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field
                    id="county"
                    as="select"
                    label="County"
                    required
                    options={options.counties}
                    empty="Choose a county"
                    value={data.county ?? ''}
                    onChange={(e) => setData('county', e.target.value)}
                    error={errors.county}
                />
                <div className="space-y-3">
                    <Field
                        id="mfl_code"
                        label="MFL facility code"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="e.g. 12345"
                        value={data.mfl_code ?? ''}
                        onChange={(e) => setData('mfl_code', e.target.value)}
                        hint="Your Kenya Master Health Facility List code, if you have one."
                        error={errors.mfl_code}
                    />
                    <Check id="mfl_unknown" checked={data.mfl_unknown} onChange={(v) => setData('mfl_unknown', v)}>
                        I don't know it
                    </Check>
                </div>
            </div>
        </>
    );
}

function chips(form, name, legend, items, { multiple = false, hint } = {}) {
    return (
        <Choices
            name={name}
            legend={legend}
            variant="chips"
            options={items}
            multiple={multiple}
            value={form.data[name] ?? (multiple ? [] : '')}
            onChange={(v) => form.setData(name, v)}
            required
            hint={hint}
            error={form.errors[name] ?? form.errors[`${name}.0`]}
        />
    );
}

function YouStep({ form, options }) {
    const { data, setData, errors } = form;
    return (
        <>
            {/* Honeypot: people never see or fill it. */}
            <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={data.website ?? ''}
                    onChange={(e) => setData('website', e.target.value)}
                />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field
                    id="contact_name"
                    label="Your name"
                    required
                    maxLength={255}
                    autoComplete="name"
                    value={data.contact_name ?? ''}
                    onChange={(e) => setData('contact_name', e.target.value)}
                    error={errors.contact_name}
                />
                <Field
                    id="contact_role"
                    as="select"
                    label="Your role"
                    required
                    options={options.roles}
                    empty="Choose one"
                    value={data.contact_role ?? ''}
                    onChange={(e) => setData('contact_role', e.target.value)}
                    error={errors.contact_role}
                />
                <Field
                    id="contact_email"
                    type="email"
                    label="Work email"
                    required
                    maxLength={255}
                    autoComplete="email"
                    value={data.contact_email ?? ''}
                    onChange={(e) => setData('contact_email', e.target.value)}
                    hint="This becomes your facility admin sign-in."
                    error={errors.contact_email}
                />
                <Field
                    id="contact_phone"
                    type="tel"
                    label="Phone"
                    required
                    maxLength={32}
                    placeholder="+254 712 345 678"
                    autoComplete="tel"
                    value={data.contact_phone ?? ''}
                    onChange={(e) => setData('contact_phone', e.target.value)}
                    error={errors.contact_phone}
                />
            </div>

            <details className="rounded-2xl border border-line bg-paper p-4 text-sm text-body">
                <summary className="cursor-pointer font-semibold text-ink">How we use your information</summary>
                <p className="mt-3 leading-relaxed">
                    OKJTech uses these details only to set up and support your facility on Tibu: to contact you about
                    this request, create your facility's workspace and admin account, and check the documents you upload
                    later. We don't sell or share them. Your facility's patient data is kept in its own database,
                    separate from every other facility. You can ask us to correct or delete your details at any time.
                </p>
            </details>

            <Check id="consent" checked={data.consent} onChange={(v) => setData('consent', v)} error={errors.consent}>
                I agree to OKJTech using these details as described above, and contacting me about this request.
            </Check>
        </>
    );
}

/** One step's form. Keyed by step, so each step starts from its own answers. */
function StepForm({ step, steps, index, answers, options, typeMatched, typeUnmatched }) {
    const keys = Object.keys(steps);
    const isLast = step === keys[keys.length - 1];
    const prev = index > 0 ? keys[index - 1] : null;
    const form = useForm({ ...answers });
    // Errors from a redirect (the last step sends you back to the first step
    // with a problem) arrive with the page, not from this form's own request.
    const pageErrors = usePage().props.errors;
    useEffect(() => {
        if (Object.keys(pageErrors ?? {}).length > 0) {
            form.setError(pageErrors);
        }
        // Only when the step opens: later errors come from the form itself.
    }, []);

    const submit = (e) => {
        e.preventDefault();
        const matching = e.nativeEvent.submitter?.hasAttribute('data-match-type');
        form.transform((data) => ({ ...data, ...(matching ? { match_type: '1' } : {}) }));
        form.post(isLast ? route('get-started.store') : route('get-started.save', step), { preserveScroll: true });
    };

    const hasErrors = Object.keys(form.errors).length > 0;

    return (
        <form onSubmit={submit} noValidate className="space-y-7">
            {hasErrors && (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    Please check the highlighted answers.
                </div>
            )}

            {step === 'facility' && (
                <FacilityStep form={form} options={options} typeMatched={typeMatched} typeUnmatched={typeUnmatched} />
            )}
            {step === 'services' &&
                chips(form, 'services', 'Which services do you offer?', options.services, {
                    multiple: true,
                    hint: 'Choose all that apply.',
                })}
            {step === 'size' && (
                <>
                    {chips(form, 'staff_band', 'How many staff?', options.staff)}
                    {chips(form, 'beds_band', 'How many in-patient beds?', options.beds)}
                    {chips(form, 'daily_patients_band', 'Patients seen on a typical day', options.daily_patients)}
                    {chips(form, 'branches_band', 'How many branches?', options.branches)}
                </>
            )}
            {step === 'today' && (
                <>
                    <Choices
                        name="current_records"
                        legend="How do you keep patient records today?"
                        options={options.current_records}
                        value={form.data.current_records}
                        onChange={(v) => form.setData('current_records', v)}
                        required
                        error={form.errors.current_records}
                    />
                    <Field
                        id="current_system_name"
                        label="Which system?"
                        maxLength={120}
                        placeholder="Name of the system you use"
                        value={form.data.current_system_name ?? ''}
                        onChange={(e) => form.setData('current_system_name', e.target.value)}
                        hint="Only if you use another system."
                        error={form.errors.current_system_name}
                    />
                    {chips(form, 'payers', 'How do patients pay?', options.payers, {
                        multiple: true,
                        hint: 'Choose all that apply.',
                    })}
                    {chips(form, 'go_live', 'When would you like to start?', options.go_live)}
                </>
            )}
            {step === 'you' && <YouStep form={form} options={options} />}

            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
                {prev && (
                    <Link
                        href={route('get-started.step', prev)}
                        className="okjt-pill inline-flex items-center gap-2 rounded-full border border-line-strong px-6 py-3 text-sm font-semibold text-body transition-colors hover:border-accent hover:text-ink"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
                    </Link>
                )}
                <PillButton type="submit" disabled={form.processing} className="ml-auto">
                    {isLast ? 'Send request' : 'Continue'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PillButton>
            </div>
        </form>
    );
}

export default function GetStarted(props) {
    const { step, steps, index } = props;
    const titles = Object.values(steps);

    return (
        <Container className="pb-12 pt-10 sm:pt-14">
            <header className="max-w-3xl">
                <Eyebrow>Get started</Eyebrow>
                <h1 className="mt-3 !font-display text-4xl !font-light leading-tight tracking-tight !text-ink sm:text-5xl">
                    Bring your facility onto Tibu
                </h1>
                <p className="mt-4 text-lg text-soft">
                    A few quick questions, mostly taps. We use them to set up your facility's own secure workspace.
                </p>
            </header>

            <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
                <section
                    aria-labelledby="wizard-title"
                    className="okjt-card rounded-[2rem] border border-line bg-surface p-6 sm:p-10 lg:col-span-8"
                >
                    <StepFlow
                        steps={titles.map((title, i) => ({
                            title,
                            state: i < index ? 'done' : i === index ? 'current' : 'todo',
                        }))}
                        cursor={index + 1}
                    />
                    <p className="mt-6 text-sm text-muted">
                        Step {index + 1} of {titles.length}
                    </p>
                    <h2 id="wizard-title" className="mt-1 !font-display text-3xl !font-light !text-ink">
                        {steps[step]}
                    </h2>
                    {index > 0 && (
                        <nav aria-label="Answered steps" className="mt-3 flex flex-wrap gap-2 text-sm">
                            {Object.entries(steps)
                                .slice(0, index)
                                .map(([key, title]) => (
                                    <Link
                                        key={key}
                                        href={route('get-started.step', key)}
                                        className="rounded-full bg-tint px-3 py-1 text-body hover:text-ink"
                                    >
                                        {title}
                                    </Link>
                                ))}
                        </nav>
                    )}
                    <div className="mt-8">
                        <StepForm key={`${step}:${props.typeMatched ?? ''}:${props.typeUnmatched ?? ''}`} {...props} />
                    </div>
                </section>

                <aside className="space-y-4 lg:col-span-4">
                    <JoinSteps layout="column" />
                    <div className="relative isolate min-h-[18rem] overflow-hidden rounded-[2rem]">
                        <Photo image="doctor" position="50% 22%" width={1200} />
                        <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
                            <Lock className="h-4 w-4 text-accent" aria-hidden="true" /> Your facility's data stays yours
                        </span>
                    </div>
                </aside>
            </div>
        </Container>
    );
}

GetStarted.layout = (page) => <PlatformSite cta={false}>{page}</PlatformSite>;
