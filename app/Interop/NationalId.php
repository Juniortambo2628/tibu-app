<?php

declare(strict_types=1);

namespace App\Interop;

use InvalidArgumentException;

/**
 * A patient's national identifier, the key that recognises the same person at
 * different Tibu facilities.
 *
 * Values are normalised (upper case, no spaces or dashes) so "12 345-678" and
 * "12345678" match. Across facilities only a keyed hash is ever shared: the
 * central database never stores the raw number.
 */
final class NationalId
{
    public const TYPES = [
        'national_id' => 'National ID',
        'birth_certificate' => 'Birth certificate',
        'passport' => 'Passport',
        'alien_id' => 'Alien ID',
    ];

    /** Accepted shapes after normalisation, per type. */
    private const PATTERNS = [
        'national_id' => '/^[0-9]{6,9}$/',
        'birth_certificate' => '/^[0-9A-Z]{5,20}$/',
        'passport' => '/^[0-9A-Z]{6,12}$/',
        'alien_id' => '/^[0-9A-Z]{6,12}$/',
    ];

    private function __construct(public readonly string $type, public readonly string $value) {}

    public static function make(string $type, string $value): self
    {
        if (! array_key_exists($type, self::TYPES)) {
            throw new InvalidArgumentException("Unknown identifier type [{$type}].");
        }

        $normalised = self::normalise($value);

        if (! preg_match(self::PATTERNS[$type], $normalised)) {
            throw new InvalidArgumentException('That does not look like a valid '.strtolower(self::TYPES[$type]).' number.');
        }

        return new self($type, $normalised);
    }

    /** Null when either part is missing or invalid. */
    public static function tryMake(?string $type, ?string $value): ?self
    {
        if (blank($type) || blank($value)) {
            return null;
        }

        try {
            return self::make($type, $value);
        } catch (InvalidArgumentException) {
            return null;
        }
    }

    public static function normalise(string $value): string
    {
        return strtoupper((string) preg_replace('/[\s\-\/\.]+/', '', $value));
    }

    /**
     * Keyed hash (HMAC-SHA256) of type + number: the only form of the
     * identifier that leaves a facility. Without the key the hash cannot be
     * reversed by trying every possible ID number.
     */
    public function hash(): string
    {
        return hash_hmac('sha256', $this->type.':'.$this->value, self::key());
    }

    /** Masked for display, e.g. "•••••678". */
    public function masked(): string
    {
        return str_repeat('•', max(strlen($this->value) - 3, 0)).substr($this->value, -3);
    }

    private static function key(): string
    {
        $key = (string) config('tibu.interop.identity_key');

        // Fall back to a key derived from APP_KEY so local development works
        // without setup. Production sets TIBU_IDENTITY_KEY and never changes
        // it (see docs/TENANCY.md).
        return $key !== '' ? $key : hash('sha256', 'tibu-identity|'.config('app.key'));
    }
}
