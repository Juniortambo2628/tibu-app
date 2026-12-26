<?php

declare(strict_types=1);

namespace App\Onboarding\Parsers;

use Carbon\CarbonImmutable;

/**
 * Dates as Kenyan certificates print them (addendum §9.10): 01-07-2019,
 * 26/08/2025, 07 JUN, 2024, 29TH JUL, 2013, 1st January 2022, 2011-05-16,
 * and dates in words ("this ELEVENTH Day of MAY ... Nineteen Hundred and
 * EIGHTY SEVEN"). Two-digit-year slash dates are ambiguous (dd/mm or mm/dd):
 * resolve them with {@see Dates::resolvePeriod()}.
 */
final class Dates
{
    private const MONTHS = [
        'jan' => 1, 'feb' => 2, 'mar' => 3, 'apr' => 4, 'may' => 5, 'jun' => 6,
        'jul' => 7, 'aug' => 8, 'sep' => 9, 'oct' => 10, 'nov' => 11, 'dec' => 12,
        'mov' => 11, // OCR often reads NOV as MOV
    ];

    private const UNITS = [
        'one' => 1, 'two' => 2, 'three' => 3, 'four' => 4, 'five' => 5, 'six' => 6, 'seven' => 7,
        'eight' => 8, 'nine' => 9, 'ten' => 10, 'eleven' => 11, 'twelve' => 12, 'thirteen' => 13,
        'fourteen' => 14, 'fifteen' => 15, 'sixteen' => 16, 'seventeen' => 17, 'eighteen' => 18,
        'nineteen' => 19, 'twenty' => 20, 'thirty' => 30, 'forty' => 40, 'fifty' => 50,
        'sixty' => 60, 'seventy' => 70, 'eighty' => 80, 'ninety' => 90,
    ];

    private const ORDINALS = [
        'first' => 1, 'second' => 2, 'third' => 3, 'fourth' => 4, 'fifth' => 5, 'sixth' => 6,
        'seventh' => 7, 'eighth' => 8, 'ninth' => 9, 'tenth' => 10, 'eleventh' => 11, 'twelfth' => 12,
        'thirteenth' => 13, 'fourteenth' => 14, 'fifteenth' => 15, 'sixteenth' => 16,
        'seventeenth' => 17, 'eighteenth' => 18, 'nineteenth' => 19, 'twentieth' => 20, 'thirtieth' => 30,
    ];

    /** The first unambiguous date in the text, or null. Ambiguous dd/mm/yy dates return null. */
    public static function parse(?string $text): ?CarbonImmutable
    {
        if ($text === null || trim($text) === '') {
            return null;
        }
        $text = Repair::digits($text);

        // 2011-05-16
        if (preg_match('/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/', $text, $m)) {
            return self::make((int) $m[1], (int) $m[2], (int) $m[3]);
        }
        // 01-07-2019, 26/08/2025 (four-digit year: always day first in Kenya)
        if (preg_match('/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/', $text, $m)) {
            return self::make((int) $m[3], (int) $m[2], (int) $m[1]);
        }
        // 07 JUN, 2024 · 29TH JUL, 2013 · 1st January 2022 · 26th June 2020 · 16 April, 2016
        if (preg_match('/\b(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:day\s+of\s+)?([A-Za-z]{3,9})[,.]?\s+(\d{4})\b/i', $text, $m)
            && ($month = self::month($m[2]))) {
            return self::make((int) $m[3], $month, (int) $m[1]);
        }
        // December 2019 (month and year only: the caller decides first or last day)
        return self::words($text);
    }

    /** "December 2019" → the last day of that month (licences expire on the last day). */
    public static function endOfMonth(?string $text): ?CarbonImmutable
    {
        if ($text && preg_match('/\b([A-Za-z]{3,9})\s+(\d{4})\b/', Repair::digits($text), $m) && ($month = self::month($m[1]))) {
            return CarbonImmutable::create((int) $m[2], $month, 1)->endOfMonth()->startOfDay();
        }

        return null;
    }

    /**
     * An effective → expiry pair printed as dd/mm/yy or mm/dd/yy, with the
     * printed duration in months. Returns [from, to] for the one reading that
     * matches the duration, or null when none or both do (manual entry).
     *
     * @return array{CarbonImmutable, CarbonImmutable}|null
     */
    public static function resolvePeriod(string $from, string $to, int $months): ?array
    {
        $readings = [];
        foreach (['dmy', 'mdy'] as $order) {
            $a = self::slashDate($from, $order);
            $b = self::slashDate($to, $order);
            if ($a && $b && $b->greaterThan($a) && abs($a->addMonths($months)->diffInDays($b)) <= 16) {
                $readings[$order] = [$a, $b];
            }
        }
        $unique = array_unique(array_map(fn ($r) => $r[0]->toDateString().$r[1]->toDateString(), $readings));

        return count($unique) === 1 ? reset($readings) : null;
    }

    /** "Nineteen Hundred and EIGHTY SEVEN" style dates: "this ELEVENTH Day of MAY ... ". */
    public static function words(string $text): ?CarbonImmutable
    {
        $lower = strtolower(preg_replace('/[^A-Za-z ]+/', ' ', $text));
        if (! preg_match('/\b('.implode('|', array_keys(self::ORDINALS)).'|twenty\s+\w+|thirty\s+\w+)\s+day\s+of\s+([a-z]+)\b(.*)$/', $lower, $m)
            || ! ($month = self::month($m[2]))) {
            return null;
        }
        $day = self::ORDINALS[$m[1]] ?? self::compoundOrdinal($m[1]);
        $year = self::yearInWords($m[3]);

        return $day && $year ? self::make($year, $month, $day) : null;
    }

    private static function slashDate(string $text, string $order): ?CarbonImmutable
    {
        if (! preg_match('/\b(\d{1,2})\/(\d{1,2})\/(\d{2})\b/', Repair::digits($text), $m)) {
            return null;
        }
        [$first, $second, $year] = [(int) $m[1], (int) $m[2], 2000 + (int) $m[3]];

        return $order === 'dmy' ? self::make($year, $second, $first) : self::make($year, $first, $second);
    }

    private static function compoundOrdinal(string $phrase): ?int
    {
        $parts = preg_split('/\s+/', $phrase);
        $tens = self::UNITS[$parts[0]] ?? null;
        $unit = self::ORDINALS[$parts[1] ?? ''] ?? null;

        return $tens && $unit ? $tens + $unit : null;
    }

    /** "nineteen hundred and eighty seven" → 1987; "two thousand and twelve" → 2012. */
    private static function yearInWords(string $text): ?int
    {
        $words = array_values(array_filter(preg_split('/\s+/', $text), fn ($w) => $w !== 'and' && $w !== ''));
        $total = 0;
        $current = 0;
        $seen = false;
        foreach ($words as $word) {
            if (isset(self::UNITS[$word])) {
                $current += self::UNITS[$word];
                $seen = true;
            } elseif ($word === 'hundred') {
                $current *= 100;
            } elseif ($word === 'thousand') {
                $total += $current * 1000;
                $current = 0;
            } elseif ($seen) {
                break;
            }
        }
        $year = $total + $current;

        return $year >= 1900 && $year <= 2100 ? $year : null;
    }

    private static function month(string $name): ?int
    {
        return self::MONTHS[strtolower(substr($name, 0, 3))] ?? null;
    }

    private static function make(int $year, int $month, int $day): ?CarbonImmutable
    {
        return checkdate($month, $day, $year) && $year >= 1900 && $year <= 2100
            ? CarbonImmutable::create($year, $month, $day)
            : null;
    }
}
