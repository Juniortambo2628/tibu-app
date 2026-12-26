<?php

declare(strict_types=1);

namespace App\Security;

/**
 * Time-based one-time passwords (RFC 6238, SHA-1, 6 digits, 30 seconds): the
 * codes authenticator apps such as Google Authenticator, Microsoft
 * Authenticator and Authy show. Small enough to keep in-house rather than
 * add a package.
 */
final class Totp
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public const PERIOD = 30;

    public const DIGITS = 6;

    /** A new random secret, base32 (160 bits, as RFC 4226 recommends). */
    public static function secret(): string
    {
        return self::base32(random_bytes(20));
    }

    /** The code for a moment in time (default: now). */
    public static function code(string $secret, ?int $time = null): string
    {
        return self::at($secret, intdiv($time ?? time(), self::PERIOD));
    }

    /**
     * Check a code, allowing one step of clock drift either way. Returns the
     * time step that matched (so a code can't be used twice), or null.
     */
    public static function verify(string $secret, string $code, ?int $after = null, ?int $time = null): ?int
    {
        $code = preg_replace('/\s+/', '', $code);
        if (! preg_match('/^\d{'.self::DIGITS.'}$/', $code)) {
            return null;
        }

        $now = intdiv($time ?? time(), self::PERIOD);
        foreach ([$now - 1, $now, $now + 1] as $step) {
            if (($after === null || $step > $after) && hash_equals(self::at($secret, $step), $code)) {
                return $step;
            }
        }

        return null;
    }

    /** The otpauth:// address an authenticator app reads from the QR code. */
    public static function uri(string $secret, string $account, string $issuer): string
    {
        $label = rawurlencode($issuer).':'.rawurlencode($account);

        return "otpauth://totp/{$label}?".http_build_query([
            'secret' => $secret, 'issuer' => $issuer, 'digits' => self::DIGITS, 'period' => self::PERIOD,
        ], '', '&', PHP_QUERY_RFC3986);
    }

    private static function at(string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('J', $step), self::unbase32($secret), true);
        $offset = ord($hash[19]) & 0x0F;
        $value = ((ord($hash[$offset]) & 0x7F) << 24)
            | (ord($hash[$offset + 1]) << 16)
            | (ord($hash[$offset + 2]) << 8)
            | ord($hash[$offset + 3]);

        return str_pad((string) ($value % 10 ** self::DIGITS), self::DIGITS, '0', STR_PAD_LEFT);
    }

    private static function base32(string $bytes): string
    {
        $bits = '';
        foreach (str_split($bytes) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(
            fn ($chunk) => self::ALPHABET[bindec(str_pad($chunk, 5, '0'))],
            str_split($bits, 5),
        ));
    }

    private static function unbase32(string $secret): string
    {
        $bits = '';
        foreach (str_split(strtoupper(rtrim($secret, '='))) as $char) {
            $bits .= str_pad(decbin((int) strpos(self::ALPHABET, $char)), 5, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(fn ($byte) => chr(bindec($byte)), array_filter(
            str_split($bits, 8),
            fn ($byte) => strlen($byte) === 8,
        )));
    }
}
