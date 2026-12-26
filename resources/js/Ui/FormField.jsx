import InputError from '@/Ui/InputError';
import InputLabel from '@/Ui/InputLabel';
import Icon from '@/Ui/Icon';

/**
 * One form field: label (sentence case), the control, an optional hint with an
 * info icon, and the validation error. Used by full-page forms and dialogs alike.
 *
 * `className` places it in the form's grid (`col-span-*` in a `tibu-row`);
 * half the row from `md` up by default.
 */
export default function FormField({
    label,
    htmlFor,
    error,
    hint,
    children,
    required = false,
    className = 'col-span-12 md:col-span-6',
    labelClassName = '',
}) {
    return (
        <div className={className}>
            {label && (
                <InputLabel value={label} htmlFor={htmlFor} className={labelClassName}>
                    {required && (
                        <span className="ml-0.5 text-red-700" aria-hidden="true">
                            *
                        </span>
                    )}
                </InputLabel>
            )}
            {children}
            {hint && !error && (
                <p className="mb-0 mt-1.5 flex items-start gap-1.5 text-sm text-muted">
                    <Icon name="circle-info" className="mt-0.5 text-tone-400" />
                    <span>{hint}</span>
                </p>
            )}
            <InputError message={error} />
        </div>
    );
}
