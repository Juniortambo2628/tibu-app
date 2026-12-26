/** Format a number as Kenyan Shillings (no decimal places by default). */
export function formatCurrency(value, { maximumFractionDigits = 0 } = {}) {
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits,
    }).format(value || 0);
}

/** Format a plain number with locale grouping. */
export function formatNumber(value) {
    return new Intl.NumberFormat('en-KE').format(value || 0);
}

/** Choices for <FormSelect>: from { value: label } or a plain list of values. */
export function toOptions(choices) {
    if (Array.isArray(choices)) {
        return choices.map((value) => ({ value, label: value }));
    }
    return Object.entries(choices ?? {}).map(([value, label]) => ({ value, label }));
}

/** A snake_case value as a readable label: 'no_show' → 'No Show'. Empty values become '—'. */
export function formatLabel(value) {
    return (
        (value ?? '')
            .toString()
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()) || '—'
    );
}

const MINOR_WORDS = new Set([
    'a',
    'an',
    'and',
    'as',
    'at',
    'but',
    'by',
    'for',
    'from',
    'in',
    'into',
    'nor',
    'of',
    'on',
    'or',
    'per',
    'the',
    'to',
    'vs',
    'via',
    'with',
]);

/**
 * Headings in Title Case (card heads): 'personal profile & bio-data' → 'Personal Profile & Bio-Data'.
 * Small joining words stay lower case except first and last; words that already
 * hold a capital after their first letter (ODPC, KMHFL, eTIMS) are left alone.
 */
export function titleCase(text) {
    if (typeof text !== 'string') return text;
    const words = text.trim().split(/(\s+)/);
    const last = words.length - 1;
    return words
        .map((word, i) => {
            if (/^\s+$/.test(word) || /\p{Lu}/u.test(word.slice(1))) return word;
            const lower = word.toLowerCase();
            if (i !== 0 && i !== last && MINOR_WORDS.has(lower)) return lower;
            return lower.replace(/(^|[-/(])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
        })
        .join('');
}
