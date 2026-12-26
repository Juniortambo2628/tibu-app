import { Link } from '@inertiajs/react';
import { ICON_TONES, cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

const ROW =
    'group flex w-full items-center gap-3 rounded-xl border border-tone-100 bg-surface px-3 py-3 text-left transition-colors hover:border-accent/30 hover:bg-tint focus-visible:outline-2 focus-visible:outline-accent';

/**
 * A shortcut on a dashboard: an icon on its tint, a label and a line under it.
 *
 *   label, sub   "Find patient", "Registry and records"
 *   icon         Font Awesome name, e.g. "users"
 *   color        primary | success | info | warning | danger | …
 *   url          a page to visit; without one it is a button (onClick)
 */
export default function QuickActionCard({ label, sub, icon, color = 'primary', url, onClick }) {
    const inner = (
        <>
            <span
                className={cx(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    ICON_TONES[color] ?? ICON_TONES.primary,
                )}
                aria-hidden="true"
            >
                <Icon name={icon} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-body">{label}</span>
                {sub && <span className="block truncate text-xs text-muted">{sub}</span>}
            </span>
            <Icon
                name="chevron-right"
                className="text-xs text-tone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
            />
        </>
    );

    if (url) {
        return (
            <Link href={url} className={ROW}>
                {inner}
            </Link>
        );
    }

    return (
        <button type="button" onClick={onClick} className={ROW}>
            {inner}
        </button>
    );
}
