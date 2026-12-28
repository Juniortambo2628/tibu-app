import { Head, Link } from '@inertiajs/react';
import FacilityLogo from '@/Components/FacilityLogo';
import FacilityName from '@/Components/FacilityName';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';

const REASONS = {
    early: {
        title: 'Your call isn’t open yet',
        text: 'You can join from 15 minutes before it starts. Come back to this page then.',
    },
    no_link: {
        title: 'The call link isn’t ready yet',
        text: 'The clinic still needs to add it. Try again in a few minutes, or call the clinic.',
    },
    no_link_staff: {
        title: 'This call has no Google Meet link',
        text: 'Add one on the appointment, or save the doctor’s own link under Profile, Calls and calendar.',
    },
    over: { title: 'This call has ended', text: 'If you still need to speak to the doctor, call the clinic.' },
    cancelled: { title: 'This visit was cancelled', text: 'Book another time, or call the clinic.' },
};

/** Where a call's address leads when the call can't be joined right now. */
export default function CallNotOpen({ reason, when, appointmentUrl }) {
    const { title, text } = REASONS[reason];

    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-surface px-4 text-center">
            <Head title={title} />
            <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <FacilityLogo className="h-8 w-auto" />
                <FacilityName />
            </div>
            <div className="max-w-md">
                <h1 className="text-2xl font-semibold text-ink">{title}</h1>
                <p className="mt-2 text-body">{text}</p>
                <p className="mt-4 text-sm font-semibold text-body">{when}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
                {['early', 'no_link', 'no_link_staff'].includes(reason) && (
                    <button type="button" className={BUTTON_ACCENT} onClick={() => window.location.reload()}>
                        Try again
                    </button>
                )}
                <Link href={appointmentUrl} className={BUTTON}>
                    See the appointment
                </Link>
            </div>
        </main>
    );
}
