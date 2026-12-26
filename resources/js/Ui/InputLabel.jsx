import { cx } from '@/Ui/tones';

/** A field label, as the kit's fields draw theirs: sentence case, above the field. */
export default function InputLabel({ value, className = '', children, ...props }) {
    return (
        <label {...props} className={cx('mb-1.5 block text-sm font-medium text-tone-700', className)}>
            {value}
            {children}
        </label>
    );
}
