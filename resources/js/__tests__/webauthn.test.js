import { describe, expect, it } from 'vitest';
import { base64url, fromBase64url, passkeyError } from '@/Utils/webauthn';

describe('webauthn helpers', () => {
    it('round-trips base64url without padding', () => {
        for (const bytes of [[], [0], [251, 255], [1, 2, 3, 4, 5]]) {
            const encoded = base64url(new Uint8Array(bytes));
            expect(encoded).not.toMatch(/[+/=]/);
            expect([...fromBase64url(encoded)]).toEqual(bytes);
        }
    });

    it('explains cancelled ceremonies', () => {
        expect(passkeyError({ name: 'NotAllowedError' })).toMatch(/cancelled/);
        expect(passkeyError(new Error('x'))).toMatch(/try again/);
    });
});
