<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Mail\Onboarding\DocumentExpiring;
use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Models\OnboardingAudit;
use App\Models\Tenant;
use App\Notifications\FacilityNotice;
use App\Onboarding\DocumentTypes;
use App\Onboarding\Expiry;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Daily: remind verified facilities about documents that are expiring or have
 * expired (Onboarding v2, phase 7). Each reminder goes once per expiry date,
 * recorded in the onboarding audit, so a renewal with a new date starts afresh.
 */
class DocumentExpiryReminders extends Command
{
    protected $signature = 'tibu:document-expiry';

    protected $description = 'Email and notify verified facilities whose verification documents are expiring.';

    public function handle(): int
    {
        $today = CarbonImmutable::now('Africa/Nairobi');
        $sent = 0;

        $verified = Tenant::query()->where('verification_status', Tenant::VERIFIED)->pluck('id');
        $documents = FacilityDocument::query()->whereIn('tenant_id', $verified)
            ->where('status', FacilityDocument::ACCEPTED)->whereNotNull('expires_on')->get();

        foreach ($documents as $doc) {
            $due = Expiry::due($doc->type, CarbonImmutable::parse($doc->expires_on->toDateString()), $today);
            if ($due === null) {
                continue;
            }
            $request = FacilityRequest::query()->where('tenant_id', $doc->tenant_id)->latest()->first();
            if (! $request) {
                continue;
            }
            $key = $due.':'.$doc->expires_on->toDateString();
            $already = OnboardingAudit::query()->where('facility_request_id', $request->id)
                ->where('action', 'expiry_reminder')->where('field', $doc->type)->where('new_value', $key)->exists();
            if ($already) {
                continue;
            }

            $this->remind($request, $doc, $due === Expiry::EXPIRED);
            OnboardingAudit::record($request, 'expiry_reminder', [
                'facility_document_id' => $doc->id, 'field' => $doc->type, 'new_value' => $key,
            ]);
            $sent++;
        }

        $this->info("{$sent} expiry reminder(s) sent.");

        return self::SUCCESS;
    }

    private function remind(FacilityRequest $request, FacilityDocument $doc, bool $expired): void
    {
        $label = DocumentTypes::TYPES[$doc->type]['label'] ?? $doc->type;
        $url = rtrim((string) config('app.url'), '/')."/f/{$doc->tenant_id}/setup/documents";
        $date = $doc->expires_on->format('j M Y');

        try {
            Mail::to($request->contact_email)->send(new DocumentExpiring($request, $doc, $label, $expired, $url));
        } catch (Throwable $e) {
            Log::warning('Expiry reminder email failed: '.$e->getMessage());
        }

        $tenant = Tenant::find($doc->tenant_id);
        if ($tenant) {
            FacilityNotice::toAdmins($tenant,
                $expired ? "{$label} has expired" : "{$label} expires on {$date}",
                $expired
                    ? "It expired on {$date}. Upload the renewed one under Verification Documents in the menu."
                    : 'Upload the renewal under Verification Documents in the menu once you have it.',
                'fa-calendar-xmark');
        }
    }
}
