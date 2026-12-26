import { CHIP } from '@/Ui/Tag';
import { CHIP_TONES, cx } from '@/Ui/tones';

/** Table cell text in the kit's table look: a main line and a quieter one under it. */

const REF_TONES = { primary: CHIP_TONES.brand, pink: CHIP_TONES.brand, info: CHIP_TONES.info };

/** A reference code (an invoice or request number) as a chip. */
export function RefBadge({ children, variant = 'pink' }) {
    if (children == null || children === '') return null;
    return (
        <span className={cx(CHIP, REF_TONES[variant] ?? REF_TONES.pink, 'font-mono tracking-wide')}>{children}</span>
    );
}

/** A text colour among the classes (text-muted, text-pink-500), not a size (text-sm). */
const hasColour = (classes) =>
    /(^|\s)text-(?!(xs|sm|base|lg|[0-9]?xl|left|right|center|start|end|wrap|nowrap|ellipsis|clip)(\s|$))/.test(classes);

export function TableCellPrimary({ children, className = '' }) {
    return <div className={cx('text-sm font-medium', !hasColour(className) && 'text-body', className)}>{children}</div>;
}

export function TableCellSub({ children, className = '' }) {
    return <div className={cx('mt-0.5 text-xs text-muted', className)}>{children}</div>;
}

export function TableCellStack({ primary, secondary, className = '' }) {
    return (
        <div className={className || undefined}>
            <TableCellPrimary>{primary}</TableCellPrimary>
            {secondary != null && secondary !== '' && <TableCellSub>{secondary}</TableCellSub>}
        </div>
    );
}

export function TableDateTimeCell({ date, time }) {
    return <TableCellStack primary={date || '—'} secondary={time || null} />;
}

export function TableDoctorCell({ doctor, fallback = 'Staff' }) {
    const user = doctor?.user;
    const name = user ? `Dr. ${user.last_name || user.first_name || fallback}` : `Dr. ${fallback}`;
    return <TableCellStack primary={name} secondary={doctor?.specialization || null} />;
}
