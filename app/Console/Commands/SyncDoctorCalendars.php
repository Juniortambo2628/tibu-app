<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Calendar\BusyTimes;
use App\Calendar\CalendarProblem;
use App\Models\DoctorCalendar;
use Illuminate\Console\Command;

/** Runs per facility via `tenants:run`. */
class SyncDoctorCalendars extends Command
{
    protected $signature = 'tibu:sync-calendars';

    protected $description = 'Read when doctors are busy from their own calendars';

    public function handle(BusyTimes $busyTimes): int
    {
        if (tenancy()->initialized && tenant('status') === 'suspended') {
            return self::SUCCESS;
        }

        foreach (DoctorCalendar::whereNotNull('busy_url')->has('doctor')->get() as $calendar) {
            try {
                $busyTimes->refresh($calendar);
            } catch (CalendarProblem $e) {
                // The doctor sees it on their profile.
                $this->warn("Calendar #{$calendar->id}: {$e->getMessage()}");
            }
        }

        return self::SUCCESS;
    }
}
