<?php

declare(strict_types=1);

namespace App\Billing;

use InvalidArgumentException;

/** Amounts in minor units (cents); parsing and display. */
final class Money
{
    public const CURRENCIES = ['KES', 'USD', 'UGX', 'TZS', 'RWF', 'EUR', 'GBP'];

    /** "12,500.50" → 1250050. */
    public static function toMinor(string|int|float $amount): int
    {
        $clean = str_replace([',', ' '], '', (string) $amount);
        if (! preg_match('/^\d+(\.\d{1,2})?$/', $clean)) {
            throw new InvalidArgumentException('Enter an amount like 12500 or 12500.50.');
        }
        [$whole, $fraction] = array_pad(explode('.', $clean), 2, '0');

        return (int) $whole * 100 + (int) str_pad($fraction, 2, '0');
    }

    /** 1250050 → "12,500.50". */
    public static function plain(int $minor): string
    {
        return number_format($minor / 100, 2);
    }

    /** 1250050, "KES" → "KES 12,500.50". */
    public static function format(int $minor, string $currency): string
    {
        return $currency.' '.self::plain($minor);
    }
}
