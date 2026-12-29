import { titleCase } from '@/Utils/formatUtils';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The subtle-* heads' tints; every other variant is the plain head. */
const TONES = {
    'subtle-success': 'bg-emerald-50/60',
    'subtle-info': 'bg-sky-50/60',
    'subtle-purple': 'bg-violet-50/60',
    danger: 'bg-red-50/60',
};

/**
 * The head of a dashboard card: the title in Title Case (never upper case)
 * with its icon in the accent colour, an optional line of description, and
 * actions on the right.
 */
export default function DashboardCardHeader({ title, description, icon, variant, actions, className = '' }) {
    return (
        <div
            className={cx(
                'flex flex-wrap items-center justify-between gap-3 border-b border-tone-100 px-4 py-3.5 sm:px-5',
                TONES[variant],
                className,
            )}
        >
            <div className="min-w-0">
                <h2
                    tabIndex={-1}
                    className="flex items-center gap-2 text-base font-semibold leading-snug text-ink outline-none"
                >
                    {icon && <Icon name={icon} className="text-accent" />}
                    <span className="min-w-0">{titleCase(title)}</span>
                </h2>
                {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}
