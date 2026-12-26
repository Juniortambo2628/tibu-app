<?php

declare(strict_types=1);

namespace App\Interop;

/** Phone numbers as entered at Kenyan facilities, normalised for SMS. */
final class KenyanPhone
{
    /**
     * "0712 345 678", "712345678", "254712345678", "+254 712 345 678" →
     * "+254712345678". Null when it isn't a usable mobile number.
     */
    public static function normalise(?string $raw): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw);

        if (preg_match('/^0([17]\d{8})$/', $digits, $m)) {
            return '+254'.$m[1];
        }
        if (preg_match('/^([17]\d{8})$/', $digits, $m)) {
            return '+254'.$m[1];
        }
        if (preg_match('/^254([17]\d{8})$/', $digits, $m)) {
            return '+254'.$m[1];
        }

        return null;
    }

    /** "+254712345678" → "+2547•• ••• 678". */
    public static function mask(string $e164): string
    {
        return substr($e164, 0, 5).'•• ••• '.substr($e164, -3);
    }
}
