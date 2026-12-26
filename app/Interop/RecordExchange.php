<?php

declare(strict_types=1);

namespace App\Interop;

use App\Interop\Fhir\PatientSummary;
use App\Interop\Sms\SmsFailed;
use App\Interop\Sms\SmsSender;
use App\Models\Patient;
use App\Models\PatientIdentity;
use App\Models\RecordAccessGrant;
use App\Models\RecordAccessLog;
use App\Models\Tenant;
use App\Models\User;
use App\Support\FacilityBranding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Log;

/**
 * Consent-based exchange of a patient's clinical summary between facilities.
 *
 * 1. requestConsent(): find the patient at other facilities (central index,
 *    hashed national ID), confirm the date of birth matches at each, and text
 *    a one-time code to the phone number THOSE facilities hold — never one the
 *    requester supplies.
 * 2. verifyCode(): the patient reads the code out; access opens for a limited
 *    window.
 * 3. summaries(): read-only FHIR summaries from each source, every viewing
 *    logged.
 *
 * Runs inside the requesting facility's context; reads each source facility
 * by switching to it (its own database) and back.
 */
class RecordExchange
{
    public function __construct(private readonly SmsSender $sms) {}

    public function currentGrant(Patient $patient): ?RecordAccessGrant
    {
        return RecordAccessGrant::query()
            ->where('requesting_tenant_id', $this->tenantId())
            ->where('requesting_patient_id', $patient->getKey())
            ->whereIn('status', [RecordAccessGrant::PENDING, RecordAccessGrant::ACTIVE])
            ->latest()
            ->get()
            ->first(fn (RecordAccessGrant $g) => $g->isActive() || $g->isAwaitingCode());
    }

    /**
     * @return array{grant: RecordAccessGrant|null, phones: list<string>, sources: int}
     *                                                                                  grant is null when no other facility holds a matching record.
     */
    public function requestConsent(Patient $patient, User $requester, string $purpose): array
    {
        $id = $patient->nationalId();
        if (! $id) {
            throw new ExchangeException("Add the patient's national ID (or birth certificate number) first.");
        }

        $dob = $this->dob($patient);
        if (! $dob) {
            throw new ExchangeException("Add the patient's date of birth first.");
        }

        $phones = [];
        $sources = 0;
        foreach ($this->sources($id->hash()) as [$tenant, $identity]) {
            $phone = $tenant->run(function () use ($identity, $dob) {
                $source = Patient::with('user')->find($identity->patient_id);

                return $source && $this->dob($source) === $dob
                    ? KenyanPhone::normalise($source->user?->phone)
                    : false;
            });

            if ($phone === false) {
                continue; // no such patient there, or the date of birth differs
            }
            $sources++;
            if ($phone) {
                $phones[$phone] = true;
            }
        }

        if ($sources === 0) {
            return ['grant' => null, 'phones' => [], 'sources' => 0];
        }
        if ($phones === []) {
            throw new ExchangeException('The other facilities have no mobile number for this patient, so consent cannot be confirmed by SMS.');
        }

        // A new request replaces any earlier one still waiting for its code.
        RecordAccessGrant::query()
            ->where('requesting_tenant_id', $this->tenantId())
            ->where('requesting_patient_id', $patient->getKey())
            ->where('status', RecordAccessGrant::PENDING)
            ->update(['status' => RecordAccessGrant::REVOKED]);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $minutes = (int) config('tibu.interop.code_ttl_minutes');

        $grant = RecordAccessGrant::create([
            'identity_hash' => $id->hash(),
            'requesting_tenant_id' => $this->tenantId(),
            'requesting_patient_id' => $patient->getKey(),
            'requested_by_user_id' => $requester->getKey(),
            'requested_by_name' => trim($requester->first_name.' '.$requester->last_name) ?: (string) $requester->username,
            'purpose' => $purpose,
            'code_hash' => $this->hashCode($code),
            'code_expires_at' => now()->addMinutes($minutes),
        ]);

        $message = FacilityBranding::name()." is asking to see your health records from other Tibu facilities. If you agree, give them this code: {$code}. It expires in {$minutes} minutes. If you did not ask for this, ignore this message.";

        $sent = [];
        foreach (array_keys($phones) as $phone) {
            try {
                $this->sms->send($phone, $message);
                $sent[] = KenyanPhone::mask($phone);
            } catch (SmsFailed $e) {
                Log::warning('Consent SMS failed: '.$e->getMessage());
            }
        }

        if ($sent === []) {
            $grant->forceFill(['status' => RecordAccessGrant::FAILED])->save();

            throw new ExchangeException('The SMS could not be sent. Please try again in a few minutes.');
        }

        return ['grant' => $grant, 'phones' => $sent, 'sources' => $sources];
    }

    /** True when the code is right and access is now open. */
    public function verifyCode(RecordAccessGrant $grant, string $code): bool
    {
        $this->assertOwnGrant($grant);

        if ($grant->status !== RecordAccessGrant::PENDING) {
            throw new ExchangeException('This request is no longer waiting for a code.');
        }
        if ($grant->code_expires_at->isPast()) {
            throw new ExchangeException('The code has expired. Send a new one.');
        }

        if (hash_equals($grant->code_hash, $this->hashCode(trim($code)))) {
            $grant->forceFill([
                'status' => RecordAccessGrant::ACTIVE,
                'granted_at' => now(),
                'expires_at' => now()->addHours((int) config('tibu.interop.access_hours')),
            ])->save();

            return true;
        }

        $grant->attempts++;
        if ($grant->attempts >= (int) config('tibu.interop.max_code_attempts')) {
            $grant->status = RecordAccessGrant::FAILED;
        }
        $grant->save();

        if ($grant->status === RecordAccessGrant::FAILED) {
            throw new ExchangeException('Too many wrong codes. Send a new code to try again.');
        }

        return false;
    }

    /**
     * The patient's summary from each other facility, while access is open.
     *
     * @return list<array{facility_id: string, facility: string, bundle: array}>
     */
    public function summaries(RecordAccessGrant $grant, Patient $patient, User $viewer): array
    {
        $this->assertOwnGrant($grant);

        if (! $grant->isActive() || (int) $grant->requesting_patient_id !== (int) $patient->getKey()) {
            throw new ExchangeException('Access to shared records has ended.');
        }

        $dob = $this->dob($patient);
        $months = (int) config('tibu.interop.summary_months');
        $viewerName = trim($viewer->first_name.' '.$viewer->last_name) ?: (string) $viewer->username;
        $results = [];

        foreach ($this->sources($grant->identity_hash) as [$tenant, $identity]) {
            $bundle = $tenant->run(function () use ($tenant, $identity, $dob, $months) {
                $source = Patient::with('user')->find($identity->patient_id);
                if (! $source || $this->dob($source) !== $dob) {
                    return null;
                }

                return (new PatientSummary((string) $tenant->getTenantKey(), FacilityBranding::name()))->build($source, $months);
            });

            if (! $bundle) {
                continue;
            }

            $counts = [];
            foreach ($bundle['entry'] as $entry) {
                $type = $entry['resource']['resourceType'];
                $counts[$type] = ($counts[$type] ?? 0) + 1;
            }

            RecordAccessLog::create([
                'grant_id' => $grant->getKey(),
                'requesting_tenant_id' => $this->tenantId(),
                'source_tenant_id' => (string) $tenant->getTenantKey(),
                'accessed_by_name' => $viewerName,
                'resource_counts' => $counts,
                'accessed_at' => now(),
            ]);

            $results[] = [
                'facility_id' => (string) $tenant->getTenantKey(),
                'facility' => collect($bundle['entry'])->firstWhere('resource.resourceType', 'Organization')['resource']['name'] ?? $tenant->name,
                'bundle' => $bundle,
            ];
        }

        return $results;
    }

    public function revoke(RecordAccessGrant $grant): void
    {
        $this->assertOwnGrant($grant);

        $grant->forceFill(['status' => RecordAccessGrant::REVOKED, 'expires_at' => now()])->save();
    }

    /**
     * Active facilities (other than this one) holding a record for the hash.
     *
     * @return list<array{0: Tenant, 1: PatientIdentity}>
     */
    private function sources(string $identityHash): array
    {
        $identities = IdentityIndex::elsewhere($identityHash, $this->tenantId());
        $tenants = Tenant::query()->whereIn('id', $identities->pluck('tenant_id')->unique())->get()->keyBy('id');

        $sources = [];
        foreach ($identities as $identity) {
            $tenant = $tenants->get($identity->tenant_id);
            if ($tenant && ($tenant->status ?? 'active') === 'active') {
                $sources[] = [$tenant, $identity];
            }
        }

        return $sources;
    }

    private function assertOwnGrant(RecordAccessGrant $grant): void
    {
        if ($grant->requesting_tenant_id !== $this->tenantId()) {
            abort(404);
        }
    }

    private function dob(Patient $patient): ?string
    {
        $dob = $patient->date_of_birth ?? $patient->user?->date_of_birth;

        return $dob ? Carbon::parse($dob)->toDateString() : null;
    }

    private function hashCode(string $code): string
    {
        return hash_hmac('sha256', $code, 'tibu-consent|'.config('app.key'));
    }

    private function tenantId(): string
    {
        return (string) tenant()->getTenantKey();
    }
}
