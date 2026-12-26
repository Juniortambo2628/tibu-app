import { cx } from '@/Ui/tones';

/**
 * Label / value tiles, two to a row: a record's short facts (phone, dates,
 * who did what). `items` is a list of [label, value] pairs; leave out the
 * ones that do not apply.
 */
export default function MetaGrid({ items, className = '' }) {
    return (
        <dl className={cx('grid grid-cols-2 gap-2', className)}>
            {items.filter(Boolean).map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-xl border border-tone-100 px-3 py-2">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="truncate text-sm font-semibold text-body">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
