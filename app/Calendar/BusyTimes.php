<?php

declare(strict_types=1);

namespace App\Calendar;

use App\Models\DoctorBusyTime;
use App\Models\DoctorCalendar;
use Carbon\CarbonImmutable;
use DateTimeZone;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Sabre\VObject\Component\VCalendar;
use Sabre\VObject\Reader;
use Throwable;

/** Reads when a doctor is busy from the private address of their own calendar. */
class BusyTimes
{
    public const TIMEZONE = 'Africa/Nairobi';

    private const DAYS_AHEAD = 90;

    private const MAX_BYTES = 5 * 1024 * 1024;

    /** Google, Outlook and Apple. Nothing else, so Tibu can't be sent to fetch other addresses. */
    private const HOSTS = '#^(calendar\.google\.com|outlook\.live\.com|outlook\.office365\.com|outlook\.office\.com|p\d+-(caldav|calendars)\.icloud\.com)$#';

    /** The address as https, or null when it isn't one of the calendars above. */
    public static function clean(?string $url): ?string
    {
        $url = preg_replace('#^webcal://#i', 'https://', trim((string) $url));
        $parts = parse_url($url);

        return is_array($parts)
            && strtolower($parts['scheme'] ?? '') === 'https'
            && preg_match(self::HOSTS, strtolower($parts['host'] ?? '')) === 1
            && ! isset($parts['user']) && ! isset($parts['pass'])
            && ($parts['port'] ?? 443) === 443
            && strlen($parts['path'] ?? '') > 1
                ? $url : null;
    }

    /**
     * Read the calendar again. On a problem the times from last time stay.
     *
     * @throws CalendarProblem
     */
    public function refresh(DoctorCalendar $calendar): void
    {
        try {
            $busy = $this->parse($this->fetch((string) $calendar->busy_url));
        } catch (CalendarProblem $e) {
            $calendar->update(['busy_error' => $e->getMessage()]);

            throw $e;
        }

        DB::transaction(function () use ($calendar, $busy) {
            DoctorBusyTime::where('staff_id', $calendar->staff_id)->delete();
            foreach (array_chunk($busy, 500) as $rows) {
                DoctorBusyTime::insert(array_map(fn (array $row) => ['staff_id' => $calendar->staff_id, ...$row], $rows));
            }
            $calendar->update(['busy_checked_at' => now(), 'busy_error' => null]);
        });
    }

    private function fetch(string $url): string
    {
        $url = self::clean($url) ?? throw new CalendarProblem('That is not a Google, Outlook or Apple calendar address.');

        // The address is a secret, and HTTP errors carry it: neither is logged.
        try {
            $response = Http::timeout(15)->connectTimeout(5)->withoutRedirecting()->withOptions([
                'progress' => function ($total, $received) {
                    if ($received > self::MAX_BYTES) {
                        throw new CalendarProblem('That calendar is too large to read.');
                    }
                },
            ])->get($url);
        } catch (Throwable $e) {
            for ($cause = $e; $cause !== null; $cause = $cause->getPrevious()) {
                if ($cause instanceof CalendarProblem) {
                    throw $cause;
                }
            }
            throw new CalendarProblem('The calendar did not answer. Tibu will try again.');
        }

        if (! $response->ok()) {
            throw new CalendarProblem('The calendar refused the address. Copy its private link again.');
        }
        if (strlen($response->body()) > self::MAX_BYTES) {
            throw new CalendarProblem('That calendar is too large to read.');
        }

        return $response->body();
    }

    /** @return list<array{starts_at: string, ends_at: string}> */
    private function parse(string $ics): array
    {
        $zone = new DateTimeZone(self::TIMEZONE);
        $from = CarbonImmutable::today($zone);
        $until = $from->addDays(self::DAYS_AHEAD);

        try {
            $calendar = Reader::read($ics, Reader::OPTION_FORGIVING);
            if (! $calendar instanceof VCalendar) {
                throw new CalendarProblem('That address does not hold a calendar.');
            }

            $busy = [];
            foreach ($calendar->expand($from, $until, $zone)->select('VEVENT') as $event) {
                if (strtoupper((string) $event->TRANSP) === 'TRANSPARENT'
                    || strtoupper((string) $event->STATUS) === 'CANCELLED'
                    || str_ends_with((string) $event->UID, DoctorFeed::UID_SUFFIX)
                    || ! isset($event->DTSTART)) {
                    continue;
                }

                $start = CarbonImmutable::instance($event->DTSTART->getDateTime($zone))->setTimezone($zone);
                $end = match (true) {
                    isset($event->DTEND) => CarbonImmutable::instance($event->DTEND->getDateTime($zone))->setTimezone($zone),
                    isset($event->DURATION) => $start->add($event->DURATION->getDateInterval()),
                    ! $event->DTSTART->hasTime() => $start->addDay(),
                    default => $start,
                };
                if ($end > $start) {
                    $busy[] = ['starts_at' => $start->format('Y-m-d H:i:s'), 'ends_at' => $end->format('Y-m-d H:i:s')];
                }
            }

            return $busy;
        } catch (CalendarProblem $e) {
            throw $e;
        } catch (Throwable) {
            throw new CalendarProblem('That address does not hold a calendar Tibu can read.');
        }
    }
}
