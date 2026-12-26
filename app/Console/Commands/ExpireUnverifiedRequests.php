<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use Illuminate\Console\Command;

/**
 * Hourly: Get Started requests whose email was never confirmed expire
 * FacilityRequest::EXPIRE_AFTER_HOURS after the last code was sent
 * (Onboarding v2, phase 2). The record stays for the control plane; the
 * applicant can start again from Get Started.
 *
 * Requests without a code (made before the wizard) are left for a superadmin.
 */
class ExpireUnverifiedRequests extends Command
{
    protected $signature = 'tibu:expire-requests';

    protected $description = 'Expire Get Started requests whose email was not confirmed within 24 hours.';

    public function handle(): int
    {
        $stale = FacilityRequest::query()->pending()
            ->whereNull('email_verified_at')
            ->whereNotNull('email_code_sent_at')
            ->where('email_code_sent_at', '<=', now()->subHours(FacilityRequest::EXPIRE_AFTER_HOURS))
            ->get();

        $count = 0;
        foreach ($stale as $request) {
            // Only a request still pending and unconfirmed: never one that was
            // confirmed or handled since the query ran.
            $expired = FacilityRequest::query()->whereKey($request->getKey())->pending()->whereNull('email_verified_at')
                ->update(['status' => FacilityRequest::EXPIRED, 'email_code_hash' => null]);
            if ($expired) {
                OnboardingAudit::record($request, 'expired');
                $count++;
            }
        }

        $this->info($count.' unconfirmed request(s) expired.');

        return self::SUCCESS;
    }
}
