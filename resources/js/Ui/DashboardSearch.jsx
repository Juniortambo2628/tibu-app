import { useEffect, useState } from 'react';
import { BUTTON_ACCENT } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/**
 * A list page's search: a field and a Search button on a card, in the kit's
 * look. The page runs the search (`onSubmit(value)`, usually a visit with
 * the query); `onChange` follows the typing.
 */
export default function DashboardSearch({
    placeholder = 'Search anything...',
    value = '',
    onChange,
    onSubmit,
    className = '',
}) {
    const [localValue, setLocalValue] = useState(value);

    useEffect(() => {
        setLocalValue(value);
    }, [value]);

    const handleChange = (e) => {
        setLocalValue(e.target.value);
        onChange?.(e.target.value);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit?.(localValue);
    };

    return (
        <form
            role="search"
            onSubmit={handleSubmit}
            className={cx(
                'mb-4 flex items-center gap-2 rounded-2xl bg-surface p-1.5 shadow-[0_4px_20px_color-mix(in_srgb,var(--color-accent)_8%,transparent)]',
                className,
            )}
        >
            <label className="flex min-w-0 flex-1 items-center gap-3 pl-3">
                <Icon name="search" className="text-tone-300" />
                <span className="sr-only">{placeholder}</span>
                <input
                    type="search"
                    className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm text-body outline-none placeholder:text-tone-400"
                    placeholder={placeholder}
                    value={localValue}
                    onChange={handleChange}
                />
            </label>
            <button type="submit" className={BUTTON_ACCENT}>
                Search
                <Icon name="arrow-right" className="text-xs opacity-70" />
            </button>
        </form>
    );
}
