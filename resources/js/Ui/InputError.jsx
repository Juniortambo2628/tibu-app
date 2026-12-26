import { cx } from '@/Ui/tones';

/** A field's validation message, under the field (the kit's field error). */
export default function InputError({ message, className = '', ...props }) {
    return message ? (
        <p {...props} className={cx('mb-0 mt-1.5 text-sm text-red-700', className)} role="alert">
            {message}
        </p>
    ) : null;
}
