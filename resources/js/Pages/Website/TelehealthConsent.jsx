import { useEffect, useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { Container, SectionHeading } from '@okjt/site';
import { CalendarDays, CreditCard, FileSignature, Phone, Video } from 'lucide-react';
import FacilitySite from '@/Site/FacilitySite';
import { Check, FeatureCard, Field, FieldError, InlineNotice, PillButton } from '@/Site/ui';

const STEPS = [
    { icon: Phone, title: 'Call or text', text: 'Call or text us to ask for a telehealth appointment.' },
    { icon: CalendarDays, title: 'Pick a time', text: 'Tell us the day and time that suit you; we will match it.' },
    { icon: CreditCard, title: 'Pay by M-Pesa', text: 'Pay to our till number (we text you the details).' },
    { icon: FileSignature, title: 'Sign the consent', text: 'Read and sign the consent form below.' },
    { icon: Video, title: 'Join the call', text: 'Your confirmation and meeting link come by email or text.' },
];

const CLAUSES = [
    'I understand that telehealth involves the use of electronic communications to enable consultation between me and my healthcare provider at a distance.',
    'I understand that the laws that protect the privacy and confidentiality of health information also apply to telehealth.',
    'I understand that I have the right to withhold or withdraw my consent to telehealth at any time without affecting my right to future care or treatment.',
    'I understand that the video call runs on Google Meet, a service outside this clinic, and that the clinic does not record it.',
    'I understand that I have the right to inspect all information obtained and recorded during the telehealth interaction.',
    'I understand that a variety of alternative methods of care may be available to me, and I may choose one or more of these at any time.',
    'I understand that telehealth may involve electronic communication of my personal medical information to other medical practitioners who may be located in other areas.',
    'I understand that it is my duty to inform my healthcare provider of electronic interactions regarding my care with any other healthcare provider.',
    'I understand that I may expect the anticipated benefits from the use of telehealth in my care, but that no results can be guaranteed or assured.',
    'I understand that my healthcare information may be shared with other individuals for scheduling and billing purposes.',
    'I have read and understand the information provided above regarding telehealth, have discussed it with my healthcare provider and all my questions have been answered to my satisfaction.',
];

/** A signature drawn with a mouse, finger or pen; `onChange` gets a PNG data URL, or '' once cleared. */
function SignaturePad({ id, onChange, error, clearRef }) {
    const canvasRef = useRef(null);
    const drawing = useRef(false);
    const last = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const ctx = canvasRef.current.getContext('2d');
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, []);

    // The canvas is drawn at 400×200 and shown at the box's width: scale the pointer to it.
    const point = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left) * canvas.width) / rect.width,
            y: ((e.clientY - rect.top) * canvas.height) / rect.height,
        };
    };

    const start = (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = true;
        last.current = point(e);
    };

    const move = (e) => {
        if (!drawing.current) return;
        const ctx = canvasRef.current.getContext('2d');
        const next = point(e);
        ctx.beginPath();
        ctx.moveTo(last.current.x, last.current.y);
        ctx.lineTo(next.x, next.y);
        ctx.stroke();
        last.current = next;
    };

    const stop = () => {
        if (!drawing.current) return;
        drawing.current = false;
        onChange(canvasRef.current.toDataURL());
    };

    const clear = () => {
        const canvas = canvasRef.current;
        canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        onChange('');
    };
    clearRef.current = clear;

    return (
        <div className="max-w-md">
            <div id={`${id}-label`} className="mb-2 block text-sm font-semibold text-ink">
                Your signature
                <span className="text-accent" aria-hidden="true">
                    {' '}
                    *
                </span>
            </div>
            <canvas
                ref={canvasRef}
                id={id}
                width="400"
                height="200"
                role="img"
                aria-labelledby={`${id}-label`}
                aria-describedby={`${id}-hint`}
                className="block w-full cursor-crosshair touch-none rounded-2xl border-2 border-dashed border-line-strong bg-white"
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={stop}
                onPointerCancel={stop}
            />
            <div className="mt-2 flex items-center justify-between gap-3">
                <p id={`${id}-hint`} className="text-sm text-muted">
                    Draw it in the box with your mouse or finger.
                </p>
                <PillButton variant="outline" size="sm" onClick={clear}>
                    Clear
                </PillButton>
            </div>
            <FieldError id={`${id}-error`} error={error} />
        </div>
    );
}

/** The telehealth guide and consent form on a facility's website. */
export default function TelehealthConsent({ user }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        patient_name: user ? `${user.first_name} ${user.last_name}` : '',
        patient_email: user?.email ?? '',
        patient_phone: user?.phone ?? '',
        doctor_name: '',
        patient_signature: '',
        verbal_consent: false,
    });
    const [agreed, setAgreed] = useState(() => CLAUSES.map(() => false));
    const clearSignature = useRef(() => {});
    const allAgreed = agreed.every(Boolean);
    const ready = allAgreed && Boolean(data.patient_signature);

    const submit = (e) => {
        e.preventDefault();
        if (!ready) return;
        post(route('telehealth.store'), {
            preserveScroll: true,
            onSuccess: () => {
                reset('doctor_name');
                clearSignature.current();
                setAgreed(CLAUSES.map(() => false));
            },
        });
    };

    return (
        <Container className="pb-20 pt-10 sm:pt-16">
            <SectionHeading
                as="h1"
                align="left"
                eyebrow="Telehealth"
                title="See a specialist from wherever you are"
                text="Talk to our clinicians by video, privately and securely. Booking takes five steps."
            />

            <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {STEPS.map((step, i) => (
                    <li key={step.title} className="grid">
                        <FeatureCard icon={step.icon} title={`${i + 1}. ${step.title}`}>
                            {step.text}
                        </FeatureCard>
                    </li>
                ))}
            </ol>

            <section
                aria-labelledby="consent-heading"
                className="mt-16 rounded-[2rem] border border-line bg-surface p-6 sm:p-10"
            >
                <h2 id="consent-heading" className="text-2xl font-semibold tracking-tight text-ink">
                    Telehealth consent form
                </h2>
                <p className="mt-2 text-base text-body">
                    Read each statement, tick it, and sign below before you send the form.
                </p>

                <form onSubmit={submit} className="mt-8 space-y-8">
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        <Field
                            id="patient_name"
                            label="Full name"
                            value={data.patient_name}
                            onChange={(e) => setData('patient_name', e.target.value)}
                            error={errors.patient_name}
                            autoComplete="name"
                            required
                        />
                        <Field
                            id="patient_email"
                            type="email"
                            label="Email"
                            value={data.patient_email}
                            onChange={(e) => setData('patient_email', e.target.value)}
                            error={errors.patient_email}
                            autoComplete="email"
                            placeholder="name@example.com"
                            required
                        />
                        <Field
                            id="patient_phone"
                            type="tel"
                            label="Phone"
                            value={data.patient_phone}
                            onChange={(e) => setData('patient_phone', e.target.value)}
                            error={errors.patient_phone}
                            autoComplete="tel"
                            placeholder="e.g. +254 7…"
                            required
                        />
                    </div>

                    <fieldset className="rounded-2xl bg-tint p-5 sm:p-6">
                        <legend className="sr-only">What you agree to</legend>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                            <span className="text-sm font-semibold text-ink" aria-hidden="true">
                                What you agree to
                            </span>
                            <Check
                                id="agree-all"
                                checked={allAgreed}
                                onChange={(on) => setAgreed(CLAUSES.map(() => on))}
                            >
                                Tick all
                            </Check>
                        </div>
                        <ol className="mt-4 max-h-96 space-y-3 overflow-y-auto pr-2">
                            {CLAUSES.map((clause, i) => (
                                <li key={i}>
                                    <Check
                                        id={`clause-${i}`}
                                        checked={agreed[i]}
                                        onChange={(on) => setAgreed(agreed.map((v, j) => (j === i ? on : v)))}
                                    >
                                        <span className="mr-1 font-semibold text-ink">{i + 1}.</span>
                                        {clause}
                                    </Check>
                                </li>
                            ))}
                        </ol>
                    </fieldset>

                    <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-2">
                        <SignaturePad
                            id="patient_signature"
                            onChange={(value) => setData('patient_signature', value)}
                            error={errors.patient_signature}
                            clearRef={clearSignature}
                        />
                        <div className="space-y-3 md:text-right">
                            {!ready && (
                                <div className="text-left">
                                    <InlineNotice>
                                        {allAgreed
                                            ? 'Sign in the box to send the form.'
                                            : 'Tick every statement and sign to send the form.'}
                                    </InlineNotice>
                                </div>
                            )}
                            <PillButton type="submit" size="lg" disabled={processing || !ready}>
                                {processing ? 'Sending…' : 'Sign and send'}
                            </PillButton>
                        </div>
                    </div>
                </form>
            </section>
        </Container>
    );
}

TelehealthConsent.layout = (page) => <FacilitySite>{page}</FacilitySite>;
