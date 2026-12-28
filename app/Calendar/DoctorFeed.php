<?php

declare(strict_types=1);

namespace App\Calendar;

use App\Models\Appointment;
use App\Models\Staff;
use Carbon\CarbonImmutable;
use DateTimeZone;
use Sabre\VObject\Component\VCalendar;

/**
 * A doctor's appointments as a calendar other apps can follow. It leaves
 * Tibu, so it says when, and nothing about who or why.
 */
class DoctorFeed
{
    public const UID_SUFFIX = '@appointments.tibu';

    private const MINUTES = 30;

    public static function for(Staff $doctor): string
    {
        $calendar = new VCalendar(['PRODID' => '-//Tibu//Appointments//EN', 'X-WR-CALNAME' => 'Tibu appointments']);
        $calendar->add('REFRESH-INTERVAL', 'PT1H', ['VALUE' => 'DURATION']);
        $calendar->add('X-PUBLISHED-TTL', 'PT1H');
        $utc = new DateTimeZone('UTC');

        $appointments = Appointment::where('doctor_id', $doctor->staff_id)
            ->whereNotIn('status', Appointment::FREES_SLOT)
            ->whereBetween('appointment_date', [
                today(BusyTimes::TIMEZONE)->subDays(30)->toDateString(),
                today(BusyTimes::TIMEZONE)->addDays(180)->toDateString(),
            ])
            ->whereNotNull('appointment_time')
            ->orderBy('appointment_date')
            ->get();

        foreach ($appointments as $appointment) {
            $start = $appointment->startsAt();
            $end = $appointment->end_time
                ? CarbonImmutable::parse($start->toDateString().' '.$appointment->end_time, BusyTimes::TIMEZONE)
                : null;

            $calendar->add('VEVENT', [
                'UID' => tenant('id').'-'.$appointment->appointment_id.self::UID_SUFFIX,
                'SUMMARY' => $appointment->appointment_type === Appointment::TYPE_TELEHEALTH ? 'Tibu video call' : 'Tibu appointment',
                'DTSTART' => $start->setTimezone($utc)->toDateTimeImmutable(),
                'DTEND' => ($end && $end > $start ? $end : $start->addMinutes(self::MINUTES))->setTimezone($utc)->toDateTimeImmutable(),
                'DTSTAMP' => ($appointment->updated_at ?? now())->toImmutable()->setTimezone($utc)->toDateTimeImmutable(),
                'STATUS' => $appointment->status === 'pending' ? 'TENTATIVE' : 'CONFIRMED',
                'URL' => route('appointments.show', $appointment->appointment_id),
            ]);
        }

        return $calendar->serialize();
    }
}
