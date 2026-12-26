import { Head } from '@inertiajs/react';
import { useEffect } from 'react';
import FacilityLogo from '@/Components/FacilityLogo';
import FacilityName from '@/Components/FacilityName';
import { BUTTON, BUTTON_ACCENT } from '@/Ui/Buttons';
import Icon from '@/Ui/Icon';

/**
 * One letterhead for every printable document (invoice, receipt, lab
 * report, prescription, consultation record). Opens the print dialog on
 * load and shows Print / Close buttons on screen only.
 *
 *   <PrintLayout title="Invoice" reference="INV-0042" date="2026-10-12"
 *       contact={{ address, phone, email }} footer="Thank you…">…</PrintLayout>
 */
export default function PrintLayout({
    title,
    reference,
    date,
    meta,
    contact = {},
    footer,
    autoPrint = true,
    children,
}) {
    useEffect(() => {
        if (autoPrint) window.print();
    }, [autoPrint]);

    const contactLine = [contact.phone, contact.email].filter(Boolean).join(' | ');

    return (
        <div className={SHEET}>
            <Head title={[title, reference].filter(Boolean).join(' ')} />

            <div className="mb-6 flex justify-end gap-2 print:hidden">
                <button type="button" className={BUTTON_ACCENT} onClick={() => window.print()}>
                    <Icon name="print" className="mr-2" />
                    Print
                </button>
                <button type="button" className={BUTTON} onClick={() => window.close()}>
                    Close
                </button>
            </div>

            <header className="mb-6 flex items-start justify-between gap-6 border-b-2 border-ink pb-5">
                <div className="flex items-center gap-4">
                    <FacilityLogo className="max-h-16 max-w-[120px] object-contain" />
                    <div>
                        <div className="text-[1.35rem] font-bold">
                            <FacilityName />
                        </div>
                        {contact.address && <div className={MUTED}>{contact.address}</div>}
                        {contactLine && <div className={MUTED}>{contactLine}</div>}
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-lg font-bold uppercase tracking-[0.06em]">{title}</div>
                    {reference && <div className={MUTED}>{reference}</div>}
                    {date && <div className={MUTED}>{date}</div>}
                    {meta}
                </div>
            </header>

            <main>{children}</main>

            <footer className={`mt-8 border-t border-line pt-3 text-center ${MUTED}`}>
                {footer ?? (
                    <>
                        Computer-generated document — <FacilityName />
                    </>
                )}
            </footer>
        </div>
    );
}

/** Small grey text: the letterhead's details, a document's status. */
export const MUTED = 'text-[0.85em] text-muted';

/** A label's look (also for headings inside a document). */
export const PRINT_LABEL = 'text-[0.75em] font-bold uppercase tracking-[0.04em] text-muted';

/** An A4 sheet; a document's plain tables are drawn bordered. */
const SHEET = [
    'mx-auto max-w-[210mm] bg-white p-8 text-[13px] leading-normal text-ink',
    'print:max-w-none print:p-0',
    '[&_table]:mb-5 [&_table]:w-full [&_table]:border-collapse',
    '[&_:is(th,td)]:border [&_:is(th,td)]:border-line [&_:is(th,td)]:px-2.5 [&_:is(th,td)]:py-2 [&_:is(th,td)]:text-left [&_:is(th,td)]:align-top',
    '[&_th]:bg-tint [&_th]:text-[0.8em] [&_th]:uppercase [&_th]:tracking-[0.04em]',
].join(' ');

/** A titled block inside a printed document. */
export function PrintSection({ title, children }) {
    return (
        <section className="mb-5 break-inside-avoid">
            {title && <h2 className="mb-2 mt-4 border-b border-line pb-1 text-base font-bold">{title}</h2>}
            {children}
        </section>
    );
}

/** A label above a value; empty values print as an em dash. */
export function PrintField({ label, value, children }) {
    const content = children ?? value;
    const empty = content === null || content === undefined || String(content).trim() === '';
    return (
        <div className="mb-2">
            <div className={PRINT_LABEL}>{label}</div>
            <div className="whitespace-pre-wrap">{empty ? '—' : content}</div>
        </div>
    );
}

/** Signature lines at the foot of a document. */
export function PrintSignatures({ labels }) {
    return (
        <div className="mt-12 flex justify-between gap-8">
            {labels.map((label) => (
                <div key={label} className="w-56 text-center">
                    <div className="mb-1.5 h-10 border-b border-ink"></div>
                    <div className={MUTED}>{label}</div>
                </div>
            ))}
        </div>
    );
}

/** Contact details from the clinic_settings prop most print controllers send. */
export function clinicContact(settings = {}) {
    return { address: settings.contact_address, phone: settings.contact_phone, email: settings.contact_email };
}
