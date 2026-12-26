import { useId } from 'react';
import { CHECKBOX } from '@/Ui/DashboardTable';
import { cx } from '@/Ui/tones';

/**
 * A checkbox with its label beside it. `asSwitch` draws it as an on/off
 * switch (role="switch"), for a setting that applies at once. Other props
 * (checked, onChange, disabled, name) go to the <input>.
 */
export default function Checkbox({ label, id, asSwitch = false, className = '', labelClassName = '', ...props }) {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
        <label htmlFor={inputId} className={cx('inline-flex cursor-pointer items-center gap-2', className)}>
            {asSwitch ? (
                <span className="relative inline-flex shrink-0">
                    <input id={inputId} type="checkbox" role="switch" className="peer sr-only" {...props} />
                    <span
                        aria-hidden="true"
                        className="h-5 w-9 rounded-full bg-tone-200 transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 peer-disabled:opacity-50"
                    ></span>
                    <span
                        aria-hidden="true"
                        className="absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-4"
                    ></span>
                </span>
            ) : (
                <input id={inputId} type="checkbox" className={CHECKBOX} {...props} />
            )}
            <span className={cx('text-sm text-body', labelClassName)}>{label}</span>
        </label>
    );
}
