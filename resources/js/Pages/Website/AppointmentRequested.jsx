import { Container } from '@okjt/site';
import { CalendarCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import FacilitySite from '@/Site/FacilitySite';
import { InlineNotice } from '@/Site/ui';
import { formatDateLong } from '@/Utils/dateUtils';
import { formatKes, useFacility } from '@/Utils/useFacility';

const PILL =
    'inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold uppercase tracking-[0.08em] transition-colors';

/** After booking from a facility's website without an account: what happens next. */
export default function AppointmentRequested({ appointment }) {
    const facility = useFacility();
    const telehealth = appointment.appointment_type === 'telehealth';
    const facts = [
        ['Reference', `#${appointment.appointment_id}`],
        [
            'Status',
            <span key="status" className="capitalize">
                {appointment.status}
            </span>,
        ],
        ['Visit', telehealth ? 'By video (telehealth)' : 'In person'],
        ['Preferred date', formatDateLong(appointment.appointment_date)],
        ['Preferred time', appointment.appointment_time || '—'],
        appointment.reason && ['Reason', appointment.reason, true],
    ].filter(Boolean);

    // The register page is a dashboard page: a plain link (a full page load).
    const register = route('register', {
        name: appointment.patient_name,
        email: appointment.patient_email || '',
        phone: appointment.patient_phone || '',
    });

    return (
        <Container className="pb-20 pt-10 sm:pt-16">
            <div className="mx-auto max-w-2xl rounded-[2rem] border border-line bg-surface p-6 shadow-sm sm:p-10">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-tint text-accent">
                    <CalendarCheck className="h-8 w-8" aria-hidden="true" />
                </div>
                <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink">We have your request</h1>
                <p className="mt-3 text-base leading-relaxed text-body">
                    Thank you, <strong>{appointment.patient_name}</strong>. Our team will write to{' '}
                    <strong>{appointment.patient_email}</strong> to confirm your appointment.
                </p>

                <dl className="mt-8 grid gap-x-6 gap-y-4 rounded-2xl bg-tint p-6 sm:grid-cols-2">
                    {facts.map(([label, value, wide]) => (
                        <div key={label} className={wide ? 'sm:col-span-2' : undefined}>
                            <dt className="text-xs font-semibold text-muted">{label}</dt>
                            <dd className="mt-1 font-medium text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>

                {telehealth && appointment.telehealth_payment_url && (
                    <div className="mt-6">
                        <InlineNotice>
                            <strong>Pay within 15 minutes to hold this appointment.</strong> Send{' '}
                            {formatKes(appointment.telehealth_payment_amount || facility.telehealth_fee)} by M-Pesa
                            {facility.mpesa_till_number ? ` to till ${facility.mpesa_till_number}` : ''}, then give us
                            the transaction code.
                            <div className="mt-3">
                                <a
                                    href={appointment.telehealth_payment_url}
                                    className={`${PILL} bg-fill text-on-ink hover:bg-fill-hover`}
                                >
                                    Send your M-Pesa code
                                </a>
                            </div>
                        </InlineNotice>
                    </div>
                )}

                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <a href={register} className={`${PILL} bg-fill text-on-ink hover:bg-fill-hover`}>
                        Create your patient account
                    </a>
                    <Link
                        to="/"
                        className={`${PILL} border border-line-strong text-body hover:border-accent hover:text-ink`}
                    >
                        Back to the home page
                    </Link>
                </div>
            </div>
        </Container>
    );
}

AppointmentRequested.layout = (page) => <FacilitySite cta={false}>{page}</FacilitySite>;
