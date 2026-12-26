import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { AdminInput } from '@okjt/dashboard';
import { cx } from '@/Ui/tones';

/**
 * A text field: the kit's AdminInput, bare (FormField draws the label and
 * the error). `isFocused` focuses it on mount; an `is-invalid` class (older
 * callers) or `invalid` marks it invalid.
 */
export default forwardRef(function TextInput(
    { type = 'text', className = '', isFocused = false, invalid: invalidProp = false, ...props },
    ref,
) {
    const localRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => localRef.current?.focus(),
    }));

    useEffect(() => {
        if (isFocused) {
            localRef.current?.focus();
        }
    }, [isFocused]);

    const invalid = invalidProp || /\bis-invalid\b/.test(className);
    const own = className.replace(/\b(form-control|is-invalid)\b/g, '').trim();

    return (
        <AdminInput
            {...props}
            bare
            type={type}
            error={invalid || undefined}
            className={cx('bg-surface text-ink placeholder:text-faint disabled:bg-tint', own)}
            ref={localRef}
        />
    );
});
