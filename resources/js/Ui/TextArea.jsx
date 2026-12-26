import { forwardRef } from 'react';
import { AdminTextarea } from '@okjt/dashboard';
import { cx } from '@/Ui/tones';

/**
 * A multi-line field: the kit's AdminTextarea, bare (FormField draws the
 * label and the error), like TextInput. An `is-invalid` class (older
 * callers) or `invalid` marks it invalid.
 */
export default forwardRef(function TextArea({ className = '', rows = 3, invalid: invalidProp = false, ...props }, ref) {
    const invalid = invalidProp || /\bis-invalid\b/.test(className);
    const own = className.replace(/\b(form-control|is-invalid)\b/g, '').trim();

    return (
        <AdminTextarea
            {...props}
            ref={ref}
            bare
            rows={rows}
            error={invalid || undefined}
            className={cx('bg-surface text-ink placeholder:text-faint disabled:bg-tint', own)}
        />
    );
});
