import { AdminSelect } from '@okjt/dashboard';
import { cx } from '@/Ui/tones';

/**
 * A <select> from [{ value, label }]: the kit's AdminSelect, bare.
 * `placeholder` is the empty first option (null for none). An `is-invalid`
 * class (older callers) or `invalid` marks it invalid. `<option>` children
 * may stand in for `options`.
 */
export default function FormSelect({
    options = [],
    placeholder = 'Select Option',
    className = '',
    invalid: invalidProp = false,
    children,
    ...props
}) {
    const invalid = invalidProp || /\bis-invalid\b/.test(className);
    const own = className.replace(/\b(form-select|is-invalid)\b/g, '').trim();

    return (
        <AdminSelect {...props} bare error={invalid || undefined} className={cx('bg-surface text-ink', own)}>
            {placeholder !== null && <option value="">{placeholder}</option>}
            {children ??
                options.map((opt, idx) => (
                    <option key={opt.value ?? idx} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
        </AdminSelect>
    );
}
