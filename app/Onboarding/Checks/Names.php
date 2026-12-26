<?php

declare(strict_types=1);

namespace App\Onboarding\Checks;

/**
 * Name comparison for the cross-checks: uppercase, punctuation removed, LTD
 * folded to LIMITED, and words as a set so word order doesn't matter.
 */
final class Names
{
    private const FOLD = ['LTD' => 'LIMITED', 'CO' => 'COMPANY', '&' => 'AND', 'K' => 'KENYA'];

    public static function normalise(?string $name): string
    {
        $words = preg_split('/\s+/', trim((string) preg_replace('/[^A-Z0-9& ]+/', ' ', strtoupper((string) $name))));
        $words = array_unique(array_filter(array_map(fn ($w) => self::FOLD[$w] ?? $w, $words)));
        sort($words);

        return implode(' ', $words);
    }

    /** 0-1: how alike two names are after normalising. */
    public static function similarity(?string $a, ?string $b): float
    {
        $a = self::normalise($a);
        $b = self::normalise($b);
        if ($a === '' || $b === '') {
            return 0.0;
        }
        if ($a === $b) {
            return 1.0;
        }
        // Every word of the shorter name in the longer one (ignoring initials):
        // "JOHN DOE" vs "JOHN K DOE".
        $wa = array_filter(explode(' ', $a), fn ($w) => strlen($w) > 1);
        $wb = array_filter(explode(' ', $b), fn ($w) => strlen($w) > 1);
        [$short, $long] = count($wa) <= count($wb) ? [$wa, $wb] : [$wb, $wa];
        if (count($short) >= 2 && array_diff($short, $long) === []) {
            return 0.95;
        }
        similar_text($a, $b, $percent);

        return round($percent / 100, 3);
    }
}
