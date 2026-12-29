import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Container, Eyebrow, ImageCard, PhotoHero, PillLink, SectionHeading } from '@okjt/site';
import {
    ArrowRight,
    Building2,
    CircleCheck,
    Database,
    FileClock,
    Fingerprint,
    FlaskConical,
    Hospital,
    HousePlus,
    Layers3,
    Lock,
    MessageSquareLock,
    Pill,
    Receipt,
    Rocket,
    ScanLine,
    ShieldCheck,
    UsersRound,
    Video,
} from 'lucide-react';
import PlatformSite from '@/Site/PlatformSite';
import { FeatureCard, FieldError, JoinSteps, Tile } from '@/Site/ui';

const TIER_CARDS = {
    1: [Building2, 'Many departments, high patient volumes, and referrals coming in and going out.'],
    2: [Hospital, 'Outpatient, inpatient, lab and pharmacy working from the same records.'],
    3: [HousePlus, 'Quick registration, consultations and dispensing, without the paperwork.'],
};

const ALSO = ['Radiology', 'Procedures', 'Follow-ups', 'Staff messaging', 'Your own branded website'];

function Section({ id, white = false, children }) {
    return (
        <section id={id} className={`scroll-mt-24 py-20 sm:py-28 ${white ? 'bg-surface' : ''}`}>
            <Container>{children}</Container>
        </section>
    );
}

/** Staff sign-in: go straight to a facility's own sign-in page (/f/{facility}/login). */
function FacilityFinder() {
    const { errors } = usePage().props;
    const [facility, setFacility] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = (e) => {
        e.preventDefault();
        router.get(
            route('central.go'),
            { facility },
            { preserveState: true, preserveScroll: true, onFinish: () => setBusy(false), onStart: () => setBusy(true) },
        );
    };

    return (
        <form
            id="sign-in"
            onSubmit={submit}
            className="scroll-mt-28 rounded-[2rem] bg-panel p-6 text-white shadow-2xl sm:p-8"
            noValidate
        >
            <Eyebrow light>Staff sign-in</Eyebrow>
            <h2 className="mt-3 !font-display text-2xl !font-light !text-white sm:text-3xl">Already on Tibu?</h2>
            <p className="mt-2 text-sm text-white/70">Go straight to your facility's sign-in page.</p>
            <label htmlFor="facility" className="mt-6 block text-xs font-semibold text-white/70">
                Facility address
            </label>
            <div className="mt-2 flex gap-2">
                <div className="flex min-w-0 flex-1 items-center rounded-full border border-white/20 bg-white/10 pl-4 focus-within:border-white/60">
                    <span className="text-white/60">/f/</span>
                    <input
                        id="facility"
                        name="facility"
                        value={facility}
                        onChange={(e) => setFacility(e.target.value)}
                        placeholder="your-facility"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck="false"
                        required
                        aria-invalid={errors.facility ? 'true' : undefined}
                        aria-describedby={errors.facility ? 'facility-error' : undefined}
                        className="min-w-0 flex-1 bg-transparent py-3 pl-1 pr-4 text-white placeholder:text-white/40 focus:outline-none"
                    />
                </div>
                <button
                    type="submit"
                    disabled={busy}
                    aria-label="Go to your facility"
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-tint disabled:opacity-60"
                >
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
            </div>
            {errors.facility && (
                <div className="mt-2 rounded-xl bg-white/10 px-3 py-2">
                    <FieldError id="facility-error" error={errors.facility} />
                </div>
            )}
        </form>
    );
}

export default function Home({ tiers, interop }) {
    return (
        <>
            <PhotoHero
                image={['team', 'care']}
                position="50% 40%"
                eyebrow="Hospital management, connected"
                title="Every facility. One connected system."
                text="Patient records, appointments, lab, pharmacy, billing and telehealth, run by each hospital, clinic and health centre on its own secure system."
                tall
                after={
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <ImageCard
                            image="doctor"
                            position="50% 25%"
                            title="Each facility on its own database"
                            text="Records never mixed with another facility's, and shared only with the patient's consent."
                            className="min-h-[20rem] lg:col-span-7"
                        />
                        <div className="lg:col-span-5">
                            <FacilityFinder />
                        </div>
                    </div>
                }
            >
                <PillLink to="/get-started" variant="light" size="lg">
                    Get started
                </PillLink>
                <PillLink to="/#modules" variant="glass" size="lg" arrow>
                    See what's included
                </PillLink>
            </PhotoHero>

            <Section id="why">
                <SectionHeading
                    eyebrow="Why Tibu"
                    title="Built for how facilities really work"
                    text="From a single clinic to a county referral hospital, every facility gets the whole system, its own data, and a verified place on the network."
                />
                <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FeatureCard icon={Layers3} title="One record per patient">
                        Reception, consultation, lab, pharmacy and billing all work from the same patient record.
                    </FeatureCard>
                    <FeatureCard icon={Hospital} title="Set up around you">
                        Your departments, staff roles, services and prices, configured for your facility.
                    </FeatureCard>
                    <FeatureCard icon={MessageSquareLock} title="Sharing with consent">
                        Another facility sees a patient's summary only after the patient approves with an SMS code.
                    </FeatureCard>
                    <FeatureCard icon={Rocket} title="Start the same day">
                        Confirm your email and start setting up. Clinical features open once your required documents are
                        approved.
                    </FeatureCard>
                </div>
            </Section>

            <Section id="modules" white>
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                    <SectionHeading
                        align="left"
                        eyebrow="Modules"
                        title="Everything your facility runs on"
                        text="One system for the whole patient journey, from the front desk to discharge."
                    />
                    <PillLink to="/get-started" className="self-start lg:self-auto">
                        Get started
                    </PillLink>
                </div>
                <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <ImageCard
                        image="care"
                        position="50% 60%"
                        title="Consultations & records"
                        text="Histories, vitals, diagnoses, prescriptions and notes in one timeline for every patient."
                        className="min-h-[24rem] lg:col-span-7"
                    />
                    <ImageCard
                        image="office"
                        position="50% 30%"
                        title="Appointments & queues"
                        text="Book, check in and see who is waiting, department by department."
                        className="min-h-[24rem] lg:col-span-5"
                    />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Tile icon={FlaskConical} title="Laboratory">
                        Request tests, record results and send them back to the clinician.
                    </Tile>
                    <Tile icon={Pill} title="Pharmacy">
                        Prescriptions flow from the consultation room to dispensing.
                    </Tile>
                    <Tile icon={Receipt} title="Billing & insurance">
                        Invoices, payments and insurance claims in one place.
                    </Tile>
                    <Tile icon={Video} title="Telehealth">
                        Video consultations with patients wherever they are.
                    </Tile>
                </div>
                <div className="mt-8 flex flex-wrap items-center gap-2 text-sm text-soft">
                    <span className="mr-1">Also included:</span>
                    {ALSO.map((module) => (
                        <span key={module} className="rounded-full border border-line bg-paper px-3 py-1 text-body">
                            {module}
                        </span>
                    ))}
                </div>
            </Section>

            <Section id="facilities">
                <SectionHeading
                    eyebrow="Who it's for"
                    title="Made for every level of care"
                    text="Whatever your size, you get the full system, set up around how your facility works."
                />
                <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {Object.entries(tiers).map(([tier, name]) => {
                        const [icon, text] = TIER_CARDS[tier] ?? [Hospital, ''];
                        return (
                            <Tile key={tier} icon={icon} title={name}>
                                {text}
                            </Tile>
                        );
                    })}
                    <Tile icon={UsersRound} title="Not sure where you fit?" to="/get-started" featured>
                        Tell us about your facility and we'll suggest a setup.
                    </Tile>
                </div>
            </Section>

            <Section id="how" white>
                <SectionHeading
                    eyebrow="How it works"
                    title="From sign-up to go-live"
                    text="No installation and no servers to buy. You start setting up the moment you sign up. Full access is subject to our team approving all of your facility's required documents."
                />
                <div className="mt-14">
                    <JoinSteps />
                </div>
            </Section>

            <Section id="privacy">
                <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
                    <div className="lg:sticky lg:top-28 lg:col-span-5">
                        <SectionHeading
                            align="left"
                            eyebrow="Privacy & security"
                            title="Patient data, handled with care"
                            text="Health records are personal. Tibu keeps every facility in control of its own, and patients in control of who else sees theirs."
                        />
                        <div className="mt-10 rounded-[2rem] bg-panel p-6 text-white sm:p-8" aria-hidden="true">
                            <Eyebrow light>How a record is shared</Eyebrow>
                            <div className="mt-4 rounded-3xl rounded-bl-md bg-white/10 p-5 text-sm leading-relaxed text-white/85">
                                Lakeside Hospital is asking to see your health records from other Tibu facilities. If
                                you agree, give them this code: <strong className="text-white">482913</strong>
                                <small className="mt-2 block text-white/55">
                                    SMS to the patient · expires in {interop.code_ttl_minutes} minutes
                                </small>
                            </div>
                            <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
                                <CircleCheck className="h-4 w-4 text-positive" />
                                Access granted for {interop.access_hours} hours
                            </span>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                        <FeatureCard icon={Database} title="Its own database">
                            Each facility's records live in a database of their own, never mixed with another's.
                        </FeatureCard>
                        <FeatureCard icon={ShieldCheck} title="Consent first">
                            A patient's summary leaves a facility only with a code the patient receives by SMS.
                        </FeatureCard>
                        <FeatureCard icon={Fingerprint} title="Protected identities">
                            ID numbers are matched as one-way hashes, never shown to other facilities.
                        </FeatureCard>
                        <FeatureCard icon={FileClock} title="Every access recorded">
                            Each time a shared record is opened, Tibu logs who opened it and when.
                        </FeatureCard>
                        <FeatureCard icon={Lock} title="Passkeys and two-step sign-in">
                            Staff can sign in with a passkey or an authenticator-app code, with recovery codes as a
                            backup.
                        </FeatureCard>
                        <FeatureCard icon={ScanLine} title="Verified facilities">
                            No facility sees patient records until our team has approved all of its required licence and
                            registration documents.
                        </FeatureCard>
                    </div>
                </div>
            </Section>
        </>
    );
}

Home.layout = (page) => <PlatformSite overlay>{page}</PlatformSite>;
