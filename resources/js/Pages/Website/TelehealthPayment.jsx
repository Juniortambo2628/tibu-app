import { useForm } from '@inertiajs/react';
import { Container } from '@okjt/site';
import { Link } from 'react-router-dom';
import FacilitySite from '@/Site/FacilitySite';
import { Field, InlineNotice, PillButton } from '@/Site/ui';
import { formatDateLong } from '@/Utils/dateUtils';
import { formatKes, useFacility } from '@/Utils/useFacility';

/** A telehealth booking's payment: the M-Pesa code (and a receipt) for the clinic to approve. */
export default function TelehealthPayment({ appointment, payment_token }) {
    const facility = useFacility();
    const { data, setData, post, processing, errors } = useForm({
        transaction_reference: '',
        receipt: null,
    });
    const sent = Boolean(appointment.telehealth_payment_submitted_at);

    const submit = (event) => {
        event.preventDefault();
        post(route('telehealth.payment.submit', payment_token), { forceFormData: true, preserveScroll: true });
    };

    return (
        <Container className="pb-20 pt-10 sm:pt-16">
            <div className="mx-auto max-w-xl rounded-[2rem] border border-line bg-surface p-6 shadow-sm sm:p-10">
                <h1 className="text-3xl font-semibold tracking-tight text-ink">Your telehealth payment</h1>
                <p className="mt-3 text-base leading-relaxed text-body">
                    Pay <strong>{formatKes(appointment.telehealth_payment_amount || facility.telehealth_fee)}</strong>{' '}
                    by M-Pesa
                    {facility.mpesa_till_number ? (
                        <>
                            {' '}
                            to till <strong>{facility.mpesa_till_number}</strong>
                        </>
                    ) : null}
                    , then send us the transaction code within 15 minutes of booking to keep your appointment.
                </p>

                <div className="mt-6 rounded-2xl bg-tint p-5">
                    <div className="font-semibold text-ink">Appointment #{appointment.appointment_id}</div>
                    <div className="mt-1 text-sm text-body">
                        {formatDateLong(appointment.appointment_date)}
                        {appointment.appointment_time ? ` at ${appointment.appointment_time}` : ''}
                    </div>
                </div>

                {sent && (
                    <div className="mt-6">
                        <InlineNotice>
                            We have your payment code. The clinic will confirm your appointment once they have checked
                            it.
                        </InlineNotice>
                    </div>
                )}

                <form onSubmit={submit} className="mt-8 space-y-5">
                    <Field
                        id="transaction_reference"
                        label="M-Pesa transaction code"
                        value={data.transaction_reference}
                        onChange={(e) => setData('transaction_reference', e.target.value)}
                        error={errors.transaction_reference}
                        autoComplete="off"
                        placeholder="e.g. SFK3XY12AB"
                        required
                    />
                    <Field
                        id="receipt"
                        type="file"
                        label="Picture of the receipt"
                        hint="Optional. JPG or PNG, up to 5 MB."
                        accept="image/jpeg,image/png"
                        onChange={(e) => setData('receipt', e.target.files[0] ?? null)}
                        error={errors.receipt}
                    />
                    <PillButton type="submit" disabled={processing} className="w-full">
                        {processing ? 'Sending…' : sent ? 'Send a corrected code' : 'Send the code'}
                    </PillButton>
                </form>

                <Link to="/" className="mt-6 block text-center text-sm text-muted hover:text-ink">
                    Back to the home page
                </Link>
            </div>
        </Container>
    );
}

TelehealthPayment.layout = (page) => <FacilitySite cta={false}>{page}</FacilitySite>;
