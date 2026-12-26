/*
 * Tibu's named colours (the `color` and `tone` props pages pass) as the kit's
 * Tailwind classes. Brand is the theme's accent; the rest are Tailwind's own
 * palette at shades that pass the contrast check on their tint.
 */

/** A chip: tinted background, darker text. */
export const CHIP_TONES = {
    brand: 'bg-accent/10 text-accent-dark',
    primary: 'bg-accent/10 text-accent-dark',
    pink: 'bg-accent/10 text-accent-dark',
    success: 'bg-emerald-50 text-emerald-800',
    info: 'bg-sky-50 text-sky-800',
    teal: 'bg-teal-50 text-teal-800',
    warning: 'bg-amber-50 text-amber-800',
    danger: 'bg-red-50 text-red-700',
    purple: 'bg-violet-50 text-violet-700',
    neutral: 'bg-tone-100 text-tone-700',
    secondary: 'bg-tone-100 text-tone-700',
    // Solid, for the few states that must stand out (overdue, emergency).
    'solid-danger': 'bg-red-700 text-white',
    'solid-ink': 'bg-ink text-on-ink',
};

/** An icon on its tint (summary cards, menu items). */
export const ICON_TONES = {
    primary: 'bg-accent/10 text-accent',
    pink: 'bg-accent/10 text-accent',
    success: 'bg-emerald-50 text-emerald-700',
    info: 'bg-sky-50 text-sky-700',
    teal: 'bg-teal-50 text-teal-700',
    warning: 'bg-amber-50 text-amber-700',
    danger: 'bg-red-50 text-red-700',
    purple: 'bg-violet-50 text-violet-700',
    secondary: 'bg-tone-100 text-tone-600',
};

/** Only the classes that are there (no "undefined", no double spaces). */
export const cx = (...parts) => parts.filter(Boolean).join(' ');
