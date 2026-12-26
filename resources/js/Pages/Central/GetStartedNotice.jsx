import { router, useForm } from '@inertiajs/react';
import { Container, PillLink } from '@okjt/site';
import { ArrowRight, CircleCheck, Lock, Mail } from 'lucide-react';
import PlatformSite from '@/Site/PlatformSite';
import { Field, InlineNotice, PillButton } from '@/Site/ui';

/** The card every step after the wizard is drawn in: an icon, a heading, words and a form. */
function Notice({ icon: Icon, title, children }) {
    return (
        <Container className="pb-16 pt-10 sm:pt-16">
            <div className="okjt-card mx-auto max-w-2xl rounded-[2rem] border border-line bg-surface p-8 sm:p-12">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-tint text-accent">
                    <Icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <h1 className="mt-6 !font-display text-3xl !font-light leading-tight tracking-tight !text-ink sm:text-4xl">
                    {title}
                </h1>
                <div className="mt-4 space-y-4 text-body">{children}</div>
            </div>
        </Container>
    );
}

const Lead = ({ children }) => <p className="text-lg leading-relaxed text-soft">{children}</p>;
const Muted = ({ children }) => <p className="text-sm leading-relaxed text-muted">{children}</p>;

function Verify({ facilityRequest, canResend, codeSent, codeMinutes }) {
    const form = useForm({ code: '' });
    const submit = (e) => {
        e.preventDefault();
        form.post(route('get-started.verify.check'));
    };
    const resend = () => router.post(route('get-started.verify.resend'));

    return (
        <Notice icon={Mail} title="Check your email">
            <Lead>
                We sent a 6-digit code to <strong className="text-ink">{facilityRequest.contact_email}</strong>. Enter
                it to confirm your email and set up {facilityRequest.facility_name}.
            </Lead>
            {codeSent && <InlineNotice>We sent a new code. It may take a minute to arrive.</InlineNotice>}
            <form onSubmit={submit} noValidate className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <Field
                    id="code"
                    label="Code"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    placeholder="123456"
                    autoFocus
                    value={form.data.code}
                    onChange={(e) => form.setData('code', e.target.value)}
                    hint={`The code works for ${codeMinutes} minutes.`}
                    error={form.errors.code}
                    className="flex-1"
                />
                <PillButton type="submit" disabled={form.processing} className="sm:mt-7">
                    Confirm email <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PillButton>
            </form>
            <Muted>
                No email? Check your spam folder, or{' '}
                <button
                    type="button"
                    onClick={resend}
                    disabled={!canResend}
                    className="font-semibold text-accent underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-muted"
                >
                    send a new code
                </button>
                {!canResend && ' (in a minute)'}.
            </Muted>
        </Notice>
    );
}

function Password({ facilityRequest }) {
    const form = useForm({ password: '', password_confirmation: '' });
    const submit = (e) => {
        e.preventDefault();
        form.post(route('get-started.password.save'), { onFinish: () => form.reset() });
    };

    return (
        <Notice icon={Lock} title="Choose a password">
            <Lead>
                Email confirmed. Choose a password and we'll create {facilityRequest.facility_name}'s workspace now,
                with you as its administrator.
            </Lead>
            <form onSubmit={submit} noValidate className="space-y-5">
                <input
                    type="hidden"
                    name="username"
                    value={facilityRequest.contact_email}
                    autoComplete="username"
                    readOnly
                />
                <Field
                    id="password"
                    type="password"
                    label="Password"
                    required
                    autoComplete="new-password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    hint="At least 8 characters."
                    error={form.errors.password}
                />
                <Field
                    id="password_confirmation"
                    type="password"
                    label="Type it again"
                    required
                    autoComplete="new-password"
                    value={form.data.password_confirmation}
                    onChange={(e) => form.setData('password_confirmation', e.target.value)}
                />
                <PillButton type="submit" disabled={form.processing}>
                    {form.processing ? 'Creating your workspace…' : 'Create my workspace'}{' '}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </PillButton>
                <Muted>This takes up to a minute. Please keep this page open.</Muted>
            </form>
        </Notice>
    );
}

function Ready({ tenant, loginUrl }) {
    return (
        <Notice icon={CircleCheck} title={`${tenant.name} is ready`}>
            <Lead>
                Sign in to add your logo, preview your public pages, secure your account and invite a co-administrator.
            </Lead>
            <Muted>
                Patient records, billing and the other clinical features open once our team has approved all of your
                facility's required documents. Upload them from your setup checklist and submit them for review; we'll
                email you when that's done.
            </Muted>
            {/* A plain link: the facility's sign-in is a dashboard page (a full page load). */}
            <a
                href={loginUrl}
                className="okjt-pill okjt-pill-dark inline-flex items-center gap-2 rounded-full bg-fill px-6 py-3 text-sm font-semibold uppercase tracking-[0.08em] text-on-ink transition-colors hover:bg-fill-hover"
            >
                Sign in <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Muted>
                Your sign-in address:{' '}
                <a href={loginUrl} className="font-semibold text-accent hover:underline">
                    {loginUrl}
                </a>
                . We've emailed it to you too.
            </Muted>
        </Notice>
    );
}

function Thanks() {
    return (
        <Notice icon={CircleCheck} title="Thank you. We have your request.">
            <Lead>
                We have emailed you a confirmation. Our onboarding team will review your request and contact you,
                usually within two working days.
            </Lead>
            <Muted>Nothing else is needed from you for now.</Muted>
            <PillLink to="/" variant="outline">
                Back to Tibu
            </PillLink>
        </Notice>
    );
}

const NOTICES = { verify: Verify, password: Password, ready: Ready, thanks: Thanks };

/** The steps after the Get Started wizard (GetStartedAccountController, GetStartedController::thanks). */
export default function GetStartedNotice({ notice, ...props }) {
    const Page = NOTICES[notice];
    return <Page {...props} />;
}

GetStartedNotice.layout = (page) => <PlatformSite cta={false}>{page}</PlatformSite>;
