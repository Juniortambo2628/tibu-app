import { ICON_TONES, cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** Tibu's `cols` (how many cards share a wide row) as the kit's grid. */
const COLUMNS = {
    2: 'md:grid-cols-2',
    3: 'md:grid-cols-3',
    4: 'md:grid-cols-2 xl:grid-cols-4',
    6: 'md:grid-cols-3',
};

/**
 * One KPI: the kit's summary card (AdminSummaryCards' plain look), with
 * Tibu's trend chip and subtitle.
 *
 *   icon    Font Awesome name, e.g. "calendar-check"
 *   color   primary | success | info | warning | danger | secondary | purple | pink | teal
 *   trend   a short chip above the value, e.g. "+12%"
 *   sub     a line under the label
 */
export function StatCard({ label, value, icon = 'chart-bar', color = 'primary', iconClassName, trend, sub }) {
    return (
        <div className="flex h-full min-w-0 items-center gap-3 rounded-2xl bg-surface px-3.5 py-3 shadow-[0_4px_20px_color-mix(in_srgb,var(--color-accent)_8%,transparent)]">
            {icon && (
                <span
                    className={cx(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        iconClassName || ICON_TONES[color] || ICON_TONES.primary,
                    )}
                    aria-hidden="true"
                >
                    <Icon name={icon} />
                </span>
            )}
            <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-xl font-semibold leading-tight text-body">
                    <span className="min-w-0 truncate">{value}</span>
                    {trend && (
                        <span className="rounded-full bg-tint px-2 py-0.5 text-xs font-semibold text-soft">
                            {trend}
                        </span>
                    )}
                </p>
                <p className="line-clamp-2 text-sm leading-snug text-muted">{label}</p>
                {sub && <p className="truncate text-xs text-tone-500">{sub}</p>}
            </div>
        </div>
    );
}

/**
 * KPI cards in a responsive grid: the kit's AdminSummaryCards layout.
 *
 * Not AdminSummaryCards itself: it takes hex colours only (it appends an
 * alpha to them) and its icons as components; Tibu's are named colours and
 * Font Awesome names.
 *
 * @param {Array} items  props for each StatCard
 * @param {2|3|4|6} [cols=4]  how many share a wide row (6: three to a row)
 */
// eslint-disable-next-line no-unused-vars
export default function StatCardGrid({ items = [], cols = 4, gap, className = 'mb-4' }) {
    if (!items.length) return null;

    return (
        <div className={className}>
            <div className={cx('grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4', COLUMNS[cols] ?? COLUMNS[4])}>
                {items.map((item, index) => (
                    <StatCard key={item.id ?? item.label ?? index} {...item} />
                ))}
            </div>
        </div>
    );
}
