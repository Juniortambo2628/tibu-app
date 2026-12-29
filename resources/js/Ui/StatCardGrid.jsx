import { useId, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AdminSummaryCards } from '@okjt/dashboard';
import { usePageFrame } from '@/Shell/page';
import { useInCard } from '@/Ui/DashboardPanel';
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
        <div className="flex h-full min-w-0 items-center gap-3 rounded-2xl bg-surface px-3.5 py-3 border border-tone-100">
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

/** How many figures fit beside a page's title; the rest are cards on the page. */
const IN_HEADER = 4;

/** Whether these are the page's own figures: the first ones on it, outside any panel. */
function useHeaderPlace() {
    const id = useId();
    const frame = usePageFrame();
    const onPage = useInCard() === 'page';
    const claims = frame?.claims;
    const [mine, setMine] = useState(false);

    useLayoutEffect(() => {
        if (!claims || !onPage) return undefined;
        const held = claims.current;
        if (!held.figures) held.figures = id;
        setMine(held.figures === id);
        return () => {
            if (held.figures === id) held.figures = null;
        };
    }, [claims, onPage, id]);

    return mine ? frame.slots.figures : null;
}

/**
 * A page's figures. The first on a page stand beside its title, as on every
 * OKJT dashboard (the kit's AdminSummaryCards, `stats`); more than four, and
 * any others on the page, are cards in a grid.
 *
 * @param {Array} items  props for each StatCard
 * @param {2|3|4|6} [cols=4]  how many share a wide row (6: three to a row)
 */
export default function StatCardGrid({ items = [], cols = 4, className = 'mb-4' }) {
    const place = useHeaderPlace();
    if (!items.length) return null;

    const cards = place ? items.slice(IN_HEADER) : items;

    return (
        <>
            {place &&
                createPortal(
                    <AdminSummaryCards
                        variant="stats"
                        cards={items.slice(0, IN_HEADER).map(({ label, value, trend, sub }) => ({
                            label: [label, trend ?? sub].filter(Boolean).join(' · '),
                            value,
                        }))}
                    />,
                    place,
                )}
            {cards.length > 0 && (
                <div
                    className={cx(
                        'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4',
                        COLUMNS[cols] ?? COLUMNS[4],
                        className,
                    )}
                >
                    {cards.map((item, index) => (
                        <StatCard key={item.id ?? item.label ?? index} {...item} />
                    ))}
                </div>
            )}
        </>
    );
}
