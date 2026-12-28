<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Tibu kept its clock times in UTC until it moved to Nairobi time. This moves
 * the times already saved in the current database along with it. Kenya has no
 * daylight saving, so the difference is always three hours.
 */
final class StoredTimes
{
    /** Already the time on the clinic's clock. */
    private const LOCAL = [
        'doctor_busy_times' => ['starts_at', 'ends_at'],
    ];

    /**
     * Filled in by Tibu or typed by someone, who gave the clinic's time. When
     * it matches the moment the row was saved, Tibu filled it in.
     */
    private const MAYBE_TYPED = [
        'consultations' => ['consultation_date'],
        'lab_samples' => ['collected_at'],
        'payments' => ['payment_date'],
        'vital_signs' => ['measured_at'],
    ];

    public static function shift(int $hours): void
    {
        // SQLite is only ever a new, empty database in the tests.
        if (! in_array(DB::connection()->getDriverName(), ['mysql', 'mariadb'], true)) {
            return;
        }

        $columns = DB::table('information_schema.columns as c')
            ->join('information_schema.tables as t', fn ($join) => $join
                ->on('t.table_schema', '=', 'c.table_schema')->on('t.table_name', '=', 'c.table_name'))
            ->where('c.table_schema', DB::connection()->getDatabaseName())
            ->where('t.table_type', 'BASE TABLE')
            ->whereIn('c.data_type', ['datetime', 'timestamp'])
            ->get(['c.table_name as table_name', 'c.column_name as column_name'])
            ->groupBy('table_name')
            ->map(fn ($rows) => $rows->pluck('column_name')->all());

        // All or nothing: a second run after a half-finished one would move
        // some times twice.
        DB::transaction(function () use ($columns, $hours) {
            foreach ($columns as $table => $names) {
                $typed = in_array('created_at', $names, true)
                    ? array_values(array_intersect($names, self::MAYBE_TYPED[$table] ?? []))
                    : [];
                $local = self::LOCAL[$table] ?? [];

                // The database applies these in order, so the ones compared
                // with created_at come before created_at itself moves.
                $sets = array_map(fn ($name) => "`{$name}` = IF(ABS(TIMESTAMPDIFF(MINUTE, `{$name}`, `created_at`)) <= 30, "
                    ."`{$name}` + INTERVAL {$hours} HOUR, `{$name}`)", $typed);
                foreach (array_diff($names, $typed, $local) as $name) {
                    $sets[] = "`{$name}` = `{$name}` + INTERVAL {$hours} HOUR";
                }

                if ($sets !== []) {
                    DB::update("UPDATE `{$table}` SET ".implode(', ', $sets));
                }
            }
        });
    }
}
