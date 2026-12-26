import { cx } from '@/Ui/tones';

/**
 * A titled block of free text from a record: an address, an allergy, a
 * clinician's notes. `alert` draws it in red, for what must not be missed.
 */
export default function Note({ title, alert = false, className = '', children }) {
    return (
        <section
            className={cx(
                'rounded-xl p-3 text-sm whitespace-pre-line',
                alert ? 'bg-red-50 text-red-900' : 'bg-tint text-body',
                className,
            )}
        >
            <h3 className="mb-1 text-xs font-semibold opacity-75">{title}</h3>
            {children}
        </section>
    );
}
