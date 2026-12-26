import { describe, expect, it } from 'vitest';
import { formatLabel, titleCase, toOptions } from '@/Utils/formatUtils';

describe('formatLabel', () => {
    it('turns snake_case into title case', () => {
        expect(formatLabel('no_show')).toBe('No Show');
        expect(formatLabel('lab_technician')).toBe('Lab Technician');
    });

    it('shows an em dash for empty values', () => {
        expect(formatLabel('')).toBe('—');
        expect(formatLabel(null)).toBe('—');
        expect(formatLabel(undefined)).toBe('—');
    });
});

describe('toOptions', () => {
    it('builds options from a map or a list', () => {
        expect(toOptions({ a: 'Alpha' })).toEqual([{ value: 'a', label: 'Alpha' }]);
        expect(toOptions(['x'])).toEqual([{ value: 'x', label: 'x' }]);
    });
});

describe('titleCase', () => {
    it('capitalises each word but keeps small joining words lower case', () => {
        expect(titleCase('personal profile & bio-data')).toBe('Personal Profile & Bio-Data');
        expect(titleCase('history of present illness')).toBe('History of Present Illness');
        expect(titleCase('the end of')).toBe('The End Of');
    });

    it('leaves acronyms and mixed-case words alone', () => {
        expect(titleCase('ODPC registration and KMHFL lookup')).toBe('ODPC Registration and KMHFL Lookup');
        expect(titleCase('eTIMS receipts')).toBe('eTIMS Receipts');
    });

    it('passes non-strings through', () => {
        const node = { type: 'span' };
        expect(titleCase(node)).toBe(node);
        expect(titleCase(undefined)).toBeUndefined();
    });
});
