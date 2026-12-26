import { useEffect, useId, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Spinner } from '@okjt/ui';
import { BUTTON_BLOCK } from '@/Ui/Buttons';
import { cx } from '@/Ui/tones';
import Icon from '@/Ui/Icon';

/** The kit's field (AdminInput) look, for the trigger. */
const FIELD =
    'flex min-h-[42px] w-full cursor-pointer items-center gap-2 rounded-lg border bg-[var(--okjt-field-bg,transparent)] px-4 py-2 text-left focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none';

/**
 * The searchable (or async) select: a field and a dropdown with a search box,
 * the options and an optional "add new" action. FormSelect is the plain one.
 *
 *   options       [{ label, value, sublabel? }] (labelField / valueField rename them)
 *   asyncUrl      search as you type (two letters or more): GET asyncUrl?q=…
 *                 answers with options
 *   onChange      (value, option); (null, null) when cleared
 *   initialLabel  what to show for a value set before the options are known
 *   onAddNew      an "add new" button under the options (addNewLabel)
 *   dropup        open above the field
 *
 *   invalid       draw the field as in error (an `is-invalid` class, from older
 *                 callers, does the same)
 *   aria-label    names the field for screen readers; a <label htmlFor> can't
 *                 reach it, as the field is a combobox, not an <input>
 */
export default function DashboardSelect({
    options = [],
    asyncUrl = null,
    value,
    onChange,
    placeholder = 'Search or select...',
    searchPlaceholder = 'Type to search...',
    labelField = 'label',
    valueField = 'value',
    onAddNew = null,
    addNewLabel = 'Add New',
    className = '',
    initialLabel = null,
    dropup = false,
    style = {},
    invalid: invalidProp = false,
    'aria-label': ariaLabel,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [asyncOptions, setAsyncOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedDisplay, setSelectedDisplay] = useState(initialLabel || '');

    const rootRef = useRef(null);
    const debounceTimer = useRef(null);
    const listId = useId();

    const invalid = invalidProp || /\bis-invalid\b/.test(className);
    const own = className.replace(/\bis-invalid\b/g, '').trim();

    const filteredOptions = useMemo(() => {
        if (asyncUrl) return asyncOptions;
        if (!searchTerm) return options;
        return options.filter((opt) => String(opt[labelField]).toLowerCase().includes(searchTerm.toLowerCase()));
    }, [options, searchTerm, asyncOptions, asyncUrl, labelField]);

    useEffect(() => {
        if (value) {
            const found = options.find((opt) => opt[valueField] == value);
            if (found) setSelectedDisplay(found[labelField]);
            else if (initialLabel) setSelectedDisplay(initialLabel);
        } else {
            setSelectedDisplay(initialLabel || '');
        }
    }, [value, options, initialLabel, labelField, valueField]);

    useEffect(() => {
        if (!asyncUrl || searchTerm.length < 2) {
            setAsyncOptions([]);
            return undefined;
        }

        setLoading(true);
        clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(async () => {
            try {
                const joiner = asyncUrl.includes('?') ? '&' : '?';
                const response = await axios.get(`${asyncUrl}${joiner}q=${encodeURIComponent(searchTerm)}`);
                setAsyncOptions(response.data);
            } catch (err) {
                console.error('DashboardSelect search failed:', err);
            } finally {
                setLoading(false);
            }
        }, 300);

        return () => clearTimeout(debounceTimer.current);
    }, [searchTerm, asyncUrl]);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) setIsOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const hasValue = !!value;
    const choose = (opt) => {
        onChange(opt[valueField], opt);
        setSelectedDisplay(opt[labelField]);
        setIsOpen(false);
        setSearchTerm('');
    };

    return (
        <div className={cx('relative', own)} ref={rootRef} style={style}>
            <div
                role="combobox"
                tabIndex={0}
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                aria-controls={listId}
                aria-invalid={invalid || undefined}
                aria-label={ariaLabel}
                className={cx(FIELD, invalid ? 'border-red-400' : 'border-tone-200')}
                onClick={() => setIsOpen(!isOpen)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsOpen(!isOpen);
                    } else if (e.key === 'Escape') {
                        setIsOpen(false);
                    }
                }}
            >
                {loading && <Spinner size="sm" />}
                <span className={cx('min-w-0 flex-1 truncate', hasValue ? 'text-body' : 'text-tone-400')}>
                    {selectedDisplay || placeholder}
                </span>
                {hasValue ? (
                    <button
                        type="button"
                        aria-label="Clear selection"
                        className="grid h-6 w-6 place-items-center rounded-full text-tone-400 hover:bg-tone-100 hover:text-tone-700"
                        onClick={(e) => {
                            e.stopPropagation();
                            onChange(null, null);
                            setSelectedDisplay('');
                            setSearchTerm('');
                        }}
                    >
                        <Icon name="xmark" />
                    </button>
                ) : (
                    <Icon name="chevron-down" className="text-xs text-tone-400" />
                )}
            </div>

            {isOpen && (
                <div
                    className={cx(
                        'absolute right-0 left-0 z-30 overflow-hidden rounded-xl border border-tone-100 bg-surface shadow-xl',
                        dropup ? 'bottom-full mb-1' : 'top-full mt-1',
                    )}
                >
                    <label className="flex items-center gap-2 border-b border-tone-100 px-3 py-2">
                        <Icon name="magnifying-glass" className="text-sm text-tone-400" />
                        <input
                            type="text"
                            className="min-w-0 flex-1 border-0 bg-transparent py-1 text-sm text-body outline-none placeholder:text-tone-400"
                            placeholder={searchPlaceholder}
                            aria-label={searchPlaceholder}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            autoFocus
                        />
                    </label>

                    <div id={listId} className="max-h-64 overflow-y-auto py-1" role="listbox">
                        {loading && asyncUrl && <p className="px-4 py-3 text-sm text-muted">Searching…</p>}

                        {!loading &&
                            filteredOptions.map((opt, i) => {
                                const selected = value == opt[valueField];
                                return (
                                    <div
                                        key={opt[valueField] || i}
                                        role="option"
                                        tabIndex={-1}
                                        aria-selected={selected}
                                        className={cx(
                                            'flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-tint focus:bg-tint focus:outline-none',
                                            selected ? 'font-medium text-accent' : 'text-body',
                                        )}
                                        onClick={() => choose(opt)}
                                        onKeyDown={(e) => e.key === 'Enter' && choose(opt)}
                                    >
                                        <span className="flex min-w-0 flex-col">
                                            <span className="truncate">{opt[labelField]}</span>
                                            {opt.sublabel && <span className="text-xs text-muted">{opt.sublabel}</span>}
                                        </span>
                                        {selected && <Icon name="check" />}
                                    </div>
                                );
                            })}

                        {!loading && filteredOptions.length === 0 && (
                            <p className="px-4 py-3 text-sm text-muted">
                                {asyncUrl && searchTerm.length < 2
                                    ? 'Type at least 2 letters to search.'
                                    : 'No matches.'}
                            </p>
                        )}
                    </div>

                    {onAddNew && (
                        <div className="border-t border-tone-100 p-2">
                            <button
                                type="button"
                                className={BUTTON_BLOCK}
                                onClick={() => {
                                    setIsOpen(false);
                                    onAddNew();
                                }}
                            >
                                <Icon name="plus" />
                                {addNewLabel}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
