import { describe, expect, it } from 'vitest';
import { contrastWithWhite } from '@/Utils/colourUtils';

describe('contrastWithWhite', () => {
    it('matches the WCAG ratios the server uses', () => {
        expect(contrastWithWhite('#000000')).toBe(21);
        expect(contrastWithWhite('#ffffff')).toBe(1);
        expect(contrastWithWhite('#ff0c64')).toBe(3.83);
        expect(contrastWithWhite('#1f4fa8')).toBe(7.66);
    });

    it('ignores anything that is not #rrggbb', () => {
        expect(contrastWithWhite('')).toBeNull();
        expect(contrastWithWhite('red')).toBeNull();
        expect(contrastWithWhite(undefined)).toBeNull();
    });
});
