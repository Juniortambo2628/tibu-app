// Tibu shows the clinic's time wherever the reader is. Kenya has no daylight saving.
const CLINIC_ZONE = 'Africa/Nairobi';
const CLINIC_OFFSET = '+03:00';
const CLINIC_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Reads a date or time from the server. One without a time zone is the clinic's.
 */
export const toDate = (value) => {
    if (typeof value === 'string') {
        if (/^\d{4}-\d\d-\d\d$/.test(value)) return new Date(`${value}T00:00:00${CLINIC_OFFSET}`);
        if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(value)) {
            return new Date(value.replace(' ', 'T') + CLINIC_OFFSET);
        }
    }
    return new Date(value);
};

/**
 * The clinic's date and time as YYYY-MM-DDTHH:mm, for <input type="datetime-local" />
 */
export const toLocalISO = (date) => {
    const d = date ? toDate(date) : new Date();
    return new Date(d.getTime() + CLINIC_OFFSET_MS).toISOString().slice(0, 16);
};

/**
 * Today at the clinic, or some days from today, as YYYY-MM-DD
 */
export const todayISO = (daysAhead = 0) => toLocalISO(new Date(Date.now() + daysAhead * DAY_MS)).slice(0, 10);

/**
 * Formats a date string into a human-readable format
 * Default: Apr 13, 2026 10:45 PM
 */
export const formatDateTime = (dateString, options = {}) => {
    if (!dateString) return 'N/A';

    try {
        const date = toDate(dateString);
        return new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
            timeZone: CLINIC_ZONE,
            ...options,
        }).format(date);
    } catch {
        return dateString;
    }
};

/**
 * Formats a date string into just a date format
 * Default: Apr 13, 2026
 */
export const formatDateOnly = (dateString) => {
    return formatDateTime(dateString, { hour: undefined, minute: undefined });
};

/**
 * Long-form date, e.g. Monday, 25 May 2026
 */
export const formatDateLong = (dateString, locale = 'en-KE') => {
    if (!dateString) return '—';

    try {
        return new Intl.DateTimeFormat(locale, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            timeZone: CLINIC_ZONE,
        }).format(toDate(dateString));
    } catch {
        return dateString;
    }
};

/**
 * Time only, e.g. 10:45 AM
 */
export const formatTime = (dateString, options = {}) => {
    if (!dateString) return '—';

    try {
        return new Intl.DateTimeFormat('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
            timeZone: CLINIC_ZONE,
            ...options,
        }).format(toDate(dateString));
    } catch {
        return dateString;
    }
};

/**
 * Calculate age from date of birth.
 * @param {string|null} dob - Date of birth string
 * @param {*} fallback - Value to return when dob is missing/invalid
 * @returns {number|string|null} Age in years, or fallback
 */
export const calculateAge = (dob, fallback = null) => {
    if (!dob) return fallback;
    if (isNaN(toDate(dob).getTime())) return fallback;
    const [year, month, day] = toLocalISO(dob).slice(0, 10).split('-').map(Number);
    const [thisYear, thisMonth, thisDay] = todayISO().split('-').map(Number);
    const hadBirthday = thisMonth > month || (thisMonth === month && thisDay >= day);
    return thisYear - year - (hadBirthday ? 0 : 1);
};
