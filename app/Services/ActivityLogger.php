<?php

namespace App\Services;

use App\Models\LabSample;
use App\Models\Payment;
use App\Models\User;
use App\Notifications\SystemNotification;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Notification;

class ActivityLogger
{
    /**
     * Log an activity and notify relevant users.
     *
     * @param  string  $module  The module/category (appointments, consultations, lab, pharmacy, billing)
     * @param  string  $description  Human readable description
     * @param  array  $properties  Extra data for the log
     * @param  User|null  $causer  The user who performed the action
     * @param  mixed  $subject  The model being acted upon
     * @param  array  $notifyUserIds  People told in Tibu and by email (the patient, whoever ordered a test)
     * @param  StaffAlert|null  $staff  Staff to tell
     */
    public static function log($module, $description, $properties = [], $causer = null, $subject = null, $notifyUserIds = [], ?StaffAlert $staff = null)
    {
        // 1. Log to Activity Log
        $causer ??= auth()->user();
        $activity = activity()->causedBy($causer);

        if ($subject instanceof Model) {
            $activity->performedOn($subject);
        }

        $activity = $activity->withProperties(array_merge($properties, ['module' => $module]))
            ->log($description);

        // 2. Send Notifications, except to whoever did it
        $named = User::active()->whereIn('user_id', array_filter($notifyUserIds))->get()->except([$causer?->getKey()]);
        $others = $staff ? $staff->users()->except([...$named->modelKeys(), $causer?->getKey()]) : collect();

        foreach ([[$named, true], [$others, $staff?->byEmail ?? false]] as [$users, $byEmail]) {
            foreach ($users->groupBy(fn (User $user) => $user->role === 'patient' ? 'patient' : 'staff') as $kind => $group) {
                Notification::send($group, new SystemNotification($module, [
                    'subject' => ucfirst($module).' update',
                    'message' => $description,
                    'activity_id' => $activity->id,
                    'url' => self::page($module, $subject, $kind === 'patient'),
                ], $byEmail));
            }
        }

        return $activity;
    }

    /** The page an alert opens, or null when there is none its reader may see. */
    private static function page(string $module, $subject, bool $forPatient): ?string
    {
        $id = $subject instanceof Model ? $subject->getKey() : null;
        $path = match (true) {
            $module === 'appointments' => '/appointments',
            $module === 'consultations' => '/consultations',
            $module === 'pharmacy' => '/prescriptions',
            $module === 'billing' => '/invoices',
            // Patients see results once they are out, on a page of their own.
            $module === 'lab' && $forPatient => '/lab-results',
            $module === 'lab' => $subject instanceof LabSample ? '/lab/samples' : '/lab/requests',
            $module === 'radiology' && ! $forPatient => '/radiology/requests',
            $module === 'clinical' && ! $forPatient => '/follow-ups',
            default => null,
        };
        if ($path === null) {
            return null;
        }
        $id = match (true) {
            $module === 'lab' && $forPatient => null,
            $subject instanceof Payment => $subject->invoice_id,
            default => $id,
        };

        // Facility pages live under /f/{tenant}; keep stored links inside it.
        return (tenancy()->initialized ? '/f/'.tenant('id') : '').$path.($id ? "/{$id}" : '');
    }
}
