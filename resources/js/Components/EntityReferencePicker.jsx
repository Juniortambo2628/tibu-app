import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/Ui/Icon';

/** The type filter's "every type" choice. */
const ALL = '*';

/**
 * Icon map for entity reference types. Centralised so all entity tags
 * (input chips, message body, dropdown rows) share one source of truth.
 */
export const REFERENCE_TYPE_ICONS = {
    patient: 'user-injured',
    appointment: 'calendar-check',
    consultation: 'stethoscope',
    lab_request: 'vial',
    medication: 'pills',
    prescription: 'prescription',
    invoice: 'file-invoice-dollar',
    payment: 'money-bill-wave',
};

/**
 * Human-readable label for an entity reference type. Replaces underscores
 * with spaces and applies a small set of display overrides.
 */
export const formatReferenceType = (type) => {
    if (!type) return '';
    const overrides = {
        lab_request: 'Lab Request',
    };
    if (overrides[type]) return overrides[type];
    return String(type)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Get the icon class for a reference type, falling back to a generic icon.
 */
export const getReferenceIcon = (type) => REFERENCE_TYPE_ICONS[type] || 'link';

/**
 * EntityReferencePicker — A consistent, accessible entity-reference dropdown.
 *
 * Used wherever users need to attach clinical-record references to a message
 * (or any future context that needs the same UX). Replaces the bespoke
 * dropdown that previously lived inline in Messages/Index.jsx, which used
 * arbitrary Tailwind values, a hard-coded z-index, and a single-replace
 * `_` → ` ` formatter that broke for multi-word types.
 *
 * @param {object} props
 * @param {Array<{ [type: string]: Array<{ id, label, type }> }>} props.entities
 *        Grouped entity map. Keys become the type-filter chips.
 * @param {(entity: { id, label, type }) => void} props.onSelect
 * @param {string} [props.label='Reference Hospital Records']
 * @param {string} [props.placeholder='Search entities...']
 * @param {string} [props.emptyLabel='No results found']
 * @param {boolean} [props.dropup=true]
 * @param {string} [props.className='']
 */
export default function EntityReferencePicker({
    entities = {},
    onSelect,
    label = 'Reference Hospital Records',
    placeholder = 'Search entities...',
    emptyLabel = 'No results found',
    dropup = true,
    className = '',
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [activeType, setActiveType] = useState(ALL);
    const [search, setSearch] = useState('');
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const searchRef = useRef(null);

    const types = useMemo(() => Object.keys(entities), [entities]);
    const totalCount = useMemo(() => types.reduce((sum, t) => sum + (entities[t]?.length || 0), 0), [entities, types]);

    useEffect(() => {
        if (!isOpen) {
            setSearch('');
            return undefined;
        }
        // Focus search input on open for keyboard-first users.
        const t = setTimeout(() => searchRef.current?.focus(), 0);
        return () => clearTimeout(t);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const handleClickOutside = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                setIsOpen(false);
                triggerRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen]);

    const normalisedSearch = search.trim().toLowerCase();
    const filteredEntities = useMemo(() => {
        const result = {};
        types.forEach((type) => {
            if (activeType !== ALL && activeType !== type) return;
            const list = entities[type] || [];
            const filtered = !normalisedSearch
                ? list
                : list.filter((item) => String(item.label).toLowerCase().includes(normalisedSearch));
            if (filtered.length > 0) result[type] = filtered;
        });
        return result;
    }, [entities, types, activeType, normalisedSearch]);

    if (types.length === 0 || totalCount === 0) {
        return null;
    }

    const handleSelect = (entity) => {
        onSelect?.(entity);
        setIsOpen(false);
    };

    const handleTriggerKey = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((open) => !open);
        }
    };

    const tab = (active) =>
        `shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
            active ? 'bg-accent text-white' : 'bg-tint text-body hover:bg-tone-100'
        }`;

    return (
        <div className={`relative ${className}`} ref={rootRef}>
            <button
                ref={triggerRef}
                type="button"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-tone-200 bg-surface px-3 text-xs font-semibold text-ink hover:bg-tint"
                onClick={() => setIsOpen((open) => !open)}
                onKeyDown={handleTriggerKey}
                aria-expanded={isOpen}
                aria-haspopup="dialog"
                aria-label="Add reference"
            >
                <Icon name="plus" />
                <span className="hidden sm:inline">Reference</span>
                {totalCount > 0 && (
                    <span className="rounded-full bg-accent px-1.5 text-[0.65rem] leading-4 text-white">
                        {totalCount}
                    </span>
                )}
            </button>

            <div
                className={`absolute right-0 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-tone-100 bg-surface shadow-xl ${
                    dropup ? 'bottom-[calc(100%+0.5rem)]' : 'top-[calc(100%+0.5rem)]'
                }`}
                role="dialog"
                aria-label={label}
                hidden={!isOpen}
            >
                <div className="flex gap-1.5 overflow-x-auto border-b border-tone-100 p-3">
                    <button type="button" className={tab(activeType === ALL)} onClick={() => setActiveType(ALL)}>
                        All
                    </button>
                    {types.map((type) => (
                        <button
                            key={type}
                            type="button"
                            className={tab(activeType === type)}
                            onClick={() => setActiveType(type)}
                        >
                            {formatReferenceType(type)}
                        </button>
                    ))}
                </div>

                <div className="border-b border-tone-100 p-3">
                    <div className="relative">
                        <Icon
                            name="search"
                            className="pointer-events-none absolute left-3 top-1/2 z-20 -translate-y-1/2 text-xs text-muted"
                        />
                        <input
                            ref={searchRef}
                            type="search"
                            aria-label={placeholder}
                            className="h-9 w-full rounded-full border border-tone-200 bg-surface pl-8 pr-3 text-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
                            placeholder={placeholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                <div className="max-h-72 overflow-y-auto p-2">
                    {Object.keys(filteredEntities).length > 0 ? (
                        Object.entries(filteredEntities).map(([type, list]) => (
                            <div key={type} className="mb-2 last:mb-0">
                                <div className="px-2 py-1 text-xs font-semibold text-muted">
                                    {formatReferenceType(type)}
                                </div>
                                {list.map((ent) => (
                                    <button
                                        key={`${type}-${ent.id}`}
                                        type="button"
                                        className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left text-sm text-ink hover:bg-tint"
                                        onClick={() => handleSelect(ent)}
                                        aria-label={`Add reference: ${ent.label}`}
                                    >
                                        <span className="flex min-w-0 items-center gap-2">
                                            <Icon name={getReferenceIcon(type)} className="shrink-0 text-accent" />
                                            <span className="truncate">{ent.label}</span>
                                        </span>
                                        <Icon name="plus" className="shrink-0 text-xs text-muted" />
                                    </button>
                                ))}
                            </div>
                        ))
                    ) : (
                        <div className="px-3 py-8 text-center text-sm text-muted">{emptyLabel}</div>
                    )}
                </div>
            </div>
        </div>
    );
}
