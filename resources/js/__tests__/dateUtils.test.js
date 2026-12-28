import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    toLocalISO,
    todayISO,
    formatDateTime,
    formatDateOnly,
    formatDateLong,
    formatTime,
    calculateAge,
} from '@/Utils/dateUtils';

describe('dateUtils', () => {
    afterEach(() => vi.useRealTimers());

    it('toLocalISO gives the clinic date and time', () => {
        expect(toLocalISO('2026-04-13T22:45:00.000Z')).toBe('2026-04-14T01:45');
        expect(toLocalISO('2026-04-14T01:45:00+03:00')).toBe('2026-04-14T01:45');
        expect(toLocalISO('2026-04-14 01:45')).toBe('2026-04-14T01:45');
    });

    it('todayISO changes at midnight in Nairobi', () => {
        vi.useFakeTimers({ now: new Date('2026-12-31T20:59:00Z') });
        expect(todayISO()).toBe('2026-12-31');
        vi.setSystemTime(new Date('2026-12-31T21:00:00Z'));
        expect(todayISO()).toBe('2027-01-01');
        expect(todayISO(7)).toBe('2027-01-08');
        expect(calculateAge('2000-01-01')).toBe(27);
        expect(calculateAge('2000-01-02')).toBe(26);
    });

    it('shows clinic time and never moves a plain date', () => {
        expect(formatDateTime('2026-04-13T22:45:00.000Z')).toBe('Apr 14, 2026, 1:45 AM');
        expect(formatDateTime('2026-04-14 01:45')).toBe('Apr 14, 2026, 1:45 AM');
        expect(formatTime('2026-04-13T22:45:00.000Z')).toBe('1:45 AM');
        expect(formatDateOnly('2026-04-14')).toBe('Apr 14, 2026');
        expect(formatDateOnly('2026-04-14T00:00:00.000000Z')).toBe('Apr 14, 2026');
        expect(formatDateLong('2026-04-14')).toContain('14 April 2026');
    });

    it('formatDateTime returns a readable string for a valid ISO date', () => {
        expect(formatDateTime('2026-04-13T22:45:00.000Z')).toContain('Apr');
        expect(formatDateTime('2026-04-13T22:45:00.000Z')).toContain('2026');
    });

    it('formatDateTime returns "N/A" for falsy values', () => {
        expect(formatDateTime(null)).toBe('N/A');
        expect(formatDateTime('')).toBe('N/A');
    });

    it('formatDateOnly returns a date without time', () => {
        const result = formatDateOnly('2026-04-13T22:45:00.000Z');
        expect(result).toContain('Apr');
        expect(result).toContain('2026');
        expect(result).not.toContain(':');
    });

    it('formatDateLong returns a long-form date', () => {
        const result = formatDateLong('2026-04-13T22:45:00.000Z');
        expect(result).toContain('2026');
        expect(result.length).toBeGreaterThan(10);
    });

    it('formatTime returns a formatted time', () => {
        const result = formatTime('2026-04-13T22:45:00.000Z');
        expect(result).toMatch(/\d{1,2}:\d{2}/);
        expect(result).toMatch(/AM|PM/);
    });

    it('calculateAge returns the correct age from a date of birth', () => {
        const today = new Date();
        const dob = `${today.getFullYear() - 30}-01-01`;
        expect(calculateAge(dob)).toBe(30);
    });

    it('calculateAge returns the fallback when dob is missing or invalid', () => {
        expect(calculateAge(null)).toBeNull();
        expect(calculateAge('')).toBeNull();
        expect(calculateAge('not-a-date', 'unknown')).toBe('unknown');
    });
});
