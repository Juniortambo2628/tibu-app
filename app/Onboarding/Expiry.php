<?php

declare(strict_types=1);

namespace App\Onboarding;

use Carbon\CarbonImmutable;

/**
 * When to remind a verified facility that a document is running out
 * (Onboarding v2, phase 7; the validity table in ONBOARDING_V2.md).
 *
 * Reminders are thresholds in days before expiry. The KMPDC licence ends on
 * 31 December, so 60 and 30 days land on 1 November and 1 December. A missed
 * run still sends the reminder late, once: the caller records each one sent.
 */
final class Expiry
{
    /** Days-before thresholds per type; anything else with an expiry date gets the default. */
    public const REMINDERS = [
        'kmpdc_licence' => [60, 30],
        'odpc_cert' => [60, 30],
        'county_permit' => [30, 7],
    ];

    public const DEFAULT = [30, 7];

    /** Onboarding-only or no expiry: never reminded. */
    public const NEVER = ['cr12', 'kra_pin'];

    public const EXPIRED = 'expired';

    /**
     * The reminder due today, if any: "60", "30", "7" (days) or "expired".
     * Null when the document is not yet inside any threshold or is never reminded.
     */
    public static function due(string $type, CarbonImmutable $expiresOn, CarbonImmutable $today): ?string
    {
        if (in_array($type, self::NEVER, true)) {
            return null;
        }
        $daysLeft = (int) $today->startOfDay()->diffInDays($expiresOn->startOfDay(), false);
        if ($daysLeft <= 0) {
            return self::EXPIRED;
        }
        $inside = array_filter(self::REMINDERS[$type] ?? self::DEFAULT, fn (int $t) => $daysLeft <= $t);

        return $inside === [] ? null : (string) min($inside);
    }
}
