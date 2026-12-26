import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/**
 * What a list shows when it has nothing in it, in the kit's EmptyState look:
 * a faint icon, a short title, an optional hint, and optionally the next step
 * (a button or link).
 *
 *   <EmptyState icon="calendar-times" title="No appointments found"
 *       message="Try adjusting your filters." action={<Link …>New appointment</Link>} />
 *
 * `framed` draws the dashed panel used when the empty state stands alone
 * (grid views); inside a table cell leave it off.
 *
 * Not the kit's own EmptyState: its action is a button it draws
 * ({ label, onClick }), and Tibu's are links (Inertia's <Link>).
 */
export default function EmptyState({ icon = 'folder-open', title, message, action, framed = false, className = '' }) {
    return (
        <div
            className={cx(
                'px-6 py-12 text-center',
                framed && 'rounded-2xl border border-dashed border-line-strong bg-surface',
                className,
            )}
            role="status"
        >
            <Icon name={icon} className="mb-4 block text-5xl text-tone-500 opacity-30" />
            {title && <p className="font-semibold text-body">{title}</p>}
            {message && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{message}</p>}
            {action && <div className="mt-4 flex justify-center">{action}</div>}
        </div>
    );
}
