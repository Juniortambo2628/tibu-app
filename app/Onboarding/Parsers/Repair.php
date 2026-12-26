<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

/** Fixes for common OCR misreads, applied only where a field must be digits. */
final class Repair
{
    /** Letters OCR confuses with digits. */
    private const TO_DIGIT = ['O' => '0', 'o' => '0', '@' => '0', 'Q' => '0', 'D' => '0', 'I' => '1', 'l' => '1', 'L' => '1', '|' => '1', 'S' => '5', 's' => '5', 'B' => '8', 'Z' => '2', 'G' => '6'];

    /** Repair digit-like characters inside runs that are mostly digits (dates, numbers). */
    public static function digits(string $text): string
    {
        // "1st"/"Ist" (OCR reads 1 as I) before ordinals.
        $text = preg_replace('/\bIst\b/', '1st', $text);

        return preg_replace_callback('/\b[0-9OoIl|@SBZ]{2,}\b/', function ($m) {
            $digits = preg_match_all('/\d/', $m[0]);

            return $digits >= strlen($m[0]) / 2 ? strtr($m[0], self::TO_DIGIT) : $m[0];
        }, $text);
    }

    /** Force a string to digits (only call on a value known to be numeric). */
    public static function toDigits(string $value): string
    {
        return strtr($value, self::TO_DIGIT);
    }

    /**
     * KRA PIN: a letter (A or P), nine digits, a letter. OCR swaps letters and
     * digits in the middle, so repair the nine digit positions only.
     */
    public static function kraPin(string $text): ?string
    {
        $flat = strtoupper(preg_replace('/\s+/', '', $text));
        if (preg_match('/([AP])([0-9OILSBZ@QDG]{9})([A-Z])/', $flat, $m)) {
            $digits = self::toDigits($m[2]);

            return ctype_digit($digits) ? $m[1].$digits.$m[3] : null;
        }

        return null;
    }
}
