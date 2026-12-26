<?php

declare(strict_types=1);

namespace App\Support;

/** Rows for CSV files that people open in a spreadsheet. */
final class Csv
{
    /**
     * Like fputcsv, but text a spreadsheet would run as a formula stays text.
     *
     * @param  resource  $handle
     * @param  array<int|string, mixed>  $row
     */
    public static function put($handle, array $row): void
    {
        fputcsv($handle, array_map(self::cell(...), $row));
    }

    /** Phone numbers and amounts (+254 712 345 678, -500.00) are left as they are. */
    public static function cell(mixed $value): mixed
    {
        if (! is_string($value)
            || ! preg_match('/^\s*[=+\-@]|^[\t\r\n]/', $value)
            || preg_match('/^[+-]?[0-9][0-9 ().,-]*$/', $value)) {
            return $value;
        }

        return "'".$value;
    }
}
