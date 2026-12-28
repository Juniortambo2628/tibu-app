<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Spatie\Activitylog\Models\Activity as BaseActivity;

/**
 * One entry of a facility's audit log: a record changed, opened or exported,
 * or someone signing in. Written once; nothing in the app edits or deletes it.
 */
class Activity extends BaseActivity
{
    public const VIEWED = 'viewed';

    public const EXPORTED = 'exported';

    public const SIGNED_IN = 'signed_in';

    public const PASSWORD_CHANGED = 'password_changed';

    /** Not changes to a record, so left out of the dashboard's feed. */
    public const ACCESS = [self::VIEWED, self::EXPORTED, self::SIGNED_IN];

    protected static function booted(): void
    {
        static::creating(function (self $activity) {
            $causer = $activity->causer;
            if ($causer instanceof User) {
                $activity->causer_name ??= trim("{$causer->first_name} {$causer->last_name}") ?: $causer->username;
            }
            $activity->patient_id ??= self::patientOf($activity->subject);
            if (! app()->runningInConsole() || app()->runningUnitTests()) {
                $activity->ip_address ??= request()->ip();
            }
        });
    }

    /** The patient a record is about, if it is about one. */
    public static function patientOf(?Model $record): ?int
    {
        $id = match (true) {
            $record === null => null,
            $record instanceof User => Patient::query()->where('user_id', $record->getKey())->value('patient_id'),
            $record instanceof Payment, $record instanceof InvoiceItem => Invoice::query()->withoutGlobalScopes()
                ->whereKey($record->invoice_id)->value('patient_id'),
            $record instanceof PrescriptionItem => Prescription::query()->withoutGlobalScopes()
                ->whereKey($record->prescription_id)->value('patient_id'),
            default => $record->getAttributes()['patient_id'] ?? null,
        };

        return $id === null ? null : (int) $id;
    }
}
