import { cx } from '@/Ui/tones';

const isEmpty = (value) => value === null || value === undefined || value === '';

/**
 * Label / value pairs (a request's details), in the kit's detail-list look.
 * items: [{ label, value, fallback? }]; value may be any node.
 *
 * - `variant="stacked"` (default): the label beside the value, above it on phones.
 * - `variant="compact"`: small label left, value right, for side panels.
 * - Items without a value are skipped, unless `showEmpty` is set; then they show
 *   their own `fallback` or '—'.
 */
export default function FactList({ items = [], className = '', variant = 'stacked', showEmpty = false }) {
    const shown = items.filter((item) => item && (showEmpty || !isEmpty(item.value)));
    const display = ({ value, fallback }) => (isEmpty(value) ? (fallback ?? '—') : value);

    if (variant === 'compact') {
        return (
            <dl className={cx('divide-y divide-tone-100', className)}>
                {shown.map((item) => (
                    <div key={item.label} className="flex items-start justify-between gap-4 py-2">
                        <dt className="text-xs font-semibold text-muted">{item.label}</dt>
                        <dd className="m-0 min-w-0 text-right text-sm font-semibold text-body [overflow-wrap:anywhere]">
                            {display(item)}
                        </dd>
                    </div>
                ))}
            </dl>
        );
    }

    return (
        <dl className={cx('divide-y divide-tone-100', className)}>
            {shown.map((item) => (
                <div key={item.label} className="flex flex-col gap-0.5 py-2.5 md:flex-row md:gap-4">
                    <dt className="shrink-0 text-sm font-normal text-muted md:w-44">{item.label}</dt>
                    <dd className="m-0 min-w-0 flex-1 text-sm text-body [overflow-wrap:anywhere]">{display(item)}</dd>
                </div>
            ))}
        </dl>
    );
}
