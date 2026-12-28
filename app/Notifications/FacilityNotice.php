<?php

declare(strict_types=1);

namespace App\Notifications;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Log;
use Throwable;

/** An in-app message from Tibu to a facility's admins (Onboarding v2, phase 7). Database only: email goes separately. */
class FacilityNotice extends Notification
{
    public function __construct(private string $title, private string $message, private string $icon = 'fa-circle-info') {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return ['title' => $this->title, 'message' => $this->message, 'icon' => $this->icon, 'module' => 'onboarding'];
    }

    /** Notify every admin in the facility's own database. Never fails the caller. */
    public static function toAdmins(Tenant $tenant, string $title, string $message, string $icon = 'fa-circle-info'): void
    {
        try {
            $tenant->run(function () use ($title, $message, $icon) {
                User::active()->whereHas('roleRelation', fn ($q) => $q->where('role_name', 'admin'))
                    ->get()->each->notify(new self($title, $message, $icon));
            });
        } catch (Throwable $e) {
            if (tenancy()->initialized) {
                tenancy()->end();
            }
            Log::warning("In-app notice to {$tenant->getTenantKey()} failed: ".$e->getMessage());
        }
    }
}
