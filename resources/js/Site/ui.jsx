import { Children } from 'react';
import { Link } from 'react-router-dom';
import { labelCase } from '@okjt/ui';
import { ArrowUpRight } from 'lucide-react';

/**
 * Tibu's own pieces for its website pages, drawn in the OKJT kit's look
 * (@okjt/site: large rounded cards, pills, the theme's tokens) for what the
 * kit doesn't have: feature cards, tiles, form fields and choice cards.
 */

const PILL_BASE =
    'okjt-pill inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';
const PILL_VARIANTS = {
    dark: 'okjt-pill-dark bg-fill text-on-ink hover:bg-fill-hover',
    light: 'okjt-pill-light bg-surface text-ink hover:bg-tint',
    outline: 'okjt-pill-outline border border-line-strong text-body hover:border-accent hover:text-ink',
};
const PILL_SIZES = { sm: 'px-4 py-2 text-xs', md: 'px-6 py-3 text-sm', lg: 'px-7 py-3.5 text-sm sm:text-base' };

/** A button that looks like the kit's PillLink (form submits, Back), its words in the kit's Title Case. */
export function PillButton({ variant = 'dark', size = 'md', className = '', type = 'button', children, ...rest }) {
    return (
        <button
            type={type}
            className={`${PILL_BASE} ${PILL_VARIANTS[variant]} ${PILL_SIZES[size]} ${className}`}
            {...rest}
        >
            {Children.map(children, (child) => (typeof child === 'string' ? labelCase(child) : child))}
        </button>
    );
}

/** A white card with an icon, a title and a sentence. */
export function FeatureCard({ icon: Icon, title, children }) {
    return (
        <div className="okjt-card rounded-3xl border border-line bg-surface p-6 sm:p-7">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-tint text-accent">
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="mt-5 !font-display text-lg !font-semibold !text-ink">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-soft">{children}</p>
        </div>
    );
}

/** A card that turns dark on hover; a link when given `to`. `featured` is dark from the start. */
export function Tile({ icon: Icon, title, to, featured = false, children }) {
    const Tag = to ? Link : 'div';
    const tone = featured ? 'bg-panel text-white' : 'bg-surface text-ink hover:bg-panel hover:text-white';
    return (
        <Tag
            to={to}
            className={`okjt-card group relative flex min-h-[13rem] flex-col justify-between gap-8 rounded-3xl border border-line p-6 transition-colors duration-300 sm:p-7 ${tone}`}
        >
            <span
                className={`grid h-11 w-11 place-items-center rounded-2xl ${featured ? 'bg-white/10 text-accent-soft' : 'bg-tint text-accent group-hover:bg-white/10 group-hover:text-accent-soft'}`}
            >
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            {to && (
                <span
                    className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-white/15"
                    aria-hidden="true"
                >
                    <ArrowUpRight className="h-4 w-4" />
                </span>
            )}
            <div>
                <h3 className="!font-display text-lg !font-semibold !text-current">{title}</h3>
                <p
                    className={`mt-2 text-sm leading-relaxed ${featured ? 'text-white/70' : 'text-soft group-hover:text-white/70'}`}
                >
                    {children}
                </p>
            </div>
        </Tag>
    );
}

/** How joining works: one list, a row on the home page and a column on Get Started. */
export const JOIN_STEPS = [
    ['Tell us about your facility', 'A few quick questions, mostly taps. No payment details.'],
    [
        'Start setting up straight away',
        'Confirm your email and your workspace opens in setup mode: add your branding, preview your public pages and secure your sign-in.',
    ],
    [
        'Submit your documents',
        'Your licence, registration and data protection certificates. Tibu reads and cross-checks them, and our team reviews each one.',
    ],
    [
        'Approved and live',
        'Patient records, billing and every other feature unlock only once all your required documents are approved. We remind you before a licence expires.',
    ],
];

export function JoinSteps({ layout = 'row' }) {
    return (
        <ol className={`grid gap-4 ${layout === 'row' ? 'sm:grid-cols-2 lg:grid-cols-4' : ''}`}>
            {JOIN_STEPS.map(([title, text], i) => (
                <li key={title} className="okjt-card flex gap-4 rounded-3xl border border-line bg-surface p-5 sm:p-6">
                    <span className="!font-display text-3xl !font-extralight leading-none text-accent-soft">
                        {String(i + 1).padStart(2, '0')}
                    </span>
                    <div>
                        <h3 className="!font-sans text-base !font-semibold !text-ink">{title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-soft">{text}</p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

/** Options as [value, label] pairs (the server keeps their order that way) or { value: label }. */
const entries = (items) => (Array.isArray(items) ? items : Object.entries(items ?? {}));

const CONTROL =
    'block w-full rounded-2xl border border-line-strong bg-surface px-4 py-3 text-base text-ink placeholder:text-faint transition-colors focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-red-600';

/** A labelled control with a hint and an error, wired up for screen readers. */
export function Field({
    id,
    label,
    hint,
    error,
    required = false,
    as = 'input',
    options,
    empty,
    className = '',
    ...rest
}) {
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
    const control = {
        id,
        name: rest.name ?? id,
        required,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': describedBy,
        className: CONTROL,
        ...rest,
    };

    return (
        <div className={className}>
            <label htmlFor={id} className="mb-2 block text-sm font-semibold text-ink">
                {label}
                {required && (
                    <span className="text-accent" aria-hidden="true">
                        {' '}
                        *
                    </span>
                )}
            </label>
            {as === 'select' ? (
                <select {...control}>
                    {empty && <option value="">{empty}</option>}
                    {entries(options).map(([value, text]) => (
                        <option key={value} value={value}>
                            {text}
                        </option>
                    ))}
                </select>
            ) : as === 'textarea' ? (
                <textarea rows={4} {...control} />
            ) : (
                <input {...control} />
            )}
            {hint && (
                <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
                    {hint}
                </p>
            )}
            <FieldError id={`${id}-error`} error={error} />
        </div>
    );
}

export function FieldError({ id, error }) {
    return error ? (
        <p id={id} className="mt-1.5 text-sm font-medium text-red-700">
            {error}
        </p>
    ) : null;
}

/** A tick box with its sentence. */
export function Check({ id, checked, onChange, error, children, ...rest }) {
    return (
        <div>
            <label htmlFor={id} className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-body">
                <input
                    id={id}
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={(e) => onChange(e.target.checked)}
                    aria-invalid={error ? 'true' : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-accent)]"
                    {...rest}
                />
                <span>{children}</span>
            </label>
            <FieldError id={`${id}-error`} error={error} />
        </div>
    );
}

/**
 * A question answered with tappable cards (one answer) or chips (several).
 * `options`: [value, label] pairs (or { value: label }); a label may be
 * [label, hint]. Or `groups`: { heading: options } for sub-headings inside one question.
 */
export function Choices({
    name,
    legend,
    options,
    groups,
    value,
    onChange,
    multiple = false,
    variant = 'cards',
    required = false,
    hint,
    error,
}) {
    const id = `q-${name.replaceAll('_', '-')}`;
    const asChips = variant === 'chips';
    const selected = (multiple ? (value ?? []) : [value]).map(String);
    const sections = groups ?? { '': options };
    const toggle = (key) => {
        if (!multiple) {
            onChange(key);
            return;
        }
        onChange(selected.includes(key) ? selected.filter((v) => v !== key) : [...selected, key]);
    };

    return (
        <fieldset
            id={id}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
        >
            <legend className="text-sm font-semibold text-ink">
                {legend}
                {required && (
                    <span className="text-accent" aria-hidden="true">
                        {' '}
                        *
                    </span>
                )}
            </legend>
            {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
            {Object.entries(sections).map(([heading, items]) => (
                <div key={heading || 'all'} className="mt-3">
                    {heading && <div className="mb-2 text-xs font-semibold text-muted">{heading}</div>}
                    <div className={asChips ? 'flex flex-wrap gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
                        {entries(items).map(([key, text]) => {
                            const [label, sub] = Array.isArray(text) ? text : [text, null];
                            const on = selected.includes(String(key));
                            const shape = asChips
                                ? `rounded-full px-4 py-2 text-sm ${on ? 'border-fill bg-fill text-on-ink' : 'border-line-strong bg-surface text-body hover:border-accent'}`
                                : `rounded-2xl px-4 py-3 ${on ? 'border-accent bg-tint ring-4 ring-accent/10' : 'border-line bg-surface hover:border-line-strong'}`;
                            return (
                                <label
                                    key={key}
                                    className={`flex cursor-pointer items-start gap-3 border transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-accent/25 ${shape}`}
                                >
                                    <input
                                        type={multiple ? 'checkbox' : 'radio'}
                                        name={multiple ? `${name}[]` : name}
                                        value={key}
                                        checked={on}
                                        onChange={() => toggle(String(key))}
                                        className={
                                            asChips ? 'sr-only' : 'mt-1 h-4 w-4 shrink-0 accent-[var(--color-accent)]'
                                        }
                                    />
                                    <span>
                                        <span className={`block font-medium ${asChips ? '' : 'text-sm text-ink'}`}>
                                            {label}
                                        </span>
                                        {sub && <span className="mt-0.5 block text-xs text-muted">{sub}</span>}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </div>
            ))}
            <FieldError id={`${id}-error`} error={error} />
        </fieldset>
    );
}

/** A short status message inside a form. */
export function InlineNotice({ children }) {
    return (
        <div role="status" className="rounded-2xl border border-line bg-tint px-4 py-3 text-sm text-body">
            {children}
        </div>
    );
}
