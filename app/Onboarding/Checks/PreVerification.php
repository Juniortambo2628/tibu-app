<?php

declare(strict_types=1);

namespace App\Onboarding\Checks;

use App\Models\FacilityDocument;
use App\Models\FacilityRequest;
use App\Onboarding\DocumentTypes;
use Carbon\CarbonImmutable;

/**
 * Gathers one request's documents and runs the cross-checks (phase 6).
 * Computed on every view of the review page, so it follows manual edits.
 */
final class PreVerification
{
    public static function for(FacilityRequest $request, ?CarbonImmutable $today = null): array
    {
        $docs = FacilityDocument::query()->where('tenant_id', $request->tenant_id)
            ->where('status', '!=', FacilityDocument::REJECTED)->get();

        $byType = $docs->mapWithKeys(fn (FacilityDocument $d) => [$d->type => [
            'label' => DocumentTypes::TYPES[$d->type]['label'] ?? $d->type,
            'fields' => array_map(fn ($f) => $f['value'] ?? null, $d->fields ?? []),
            'expires_on' => $d->expires_on?->toDateString(),
        ]])->all();

        $missing = collect(DocumentTypes::checklist($request))
            ->filter(fn ($slot) => $slot['need'] === DocumentTypes::CONDITIONAL && in_array($slot['type'], ['pharmacy_licence', 'lab_licence', 'imaging_licence', 'ambulance_registration'], true))
            ->reject(fn ($slot) => isset($byType[$slot['type']]))
            ->pluck('label')->values()->all();

        return CrossChecks::run([
            'facility_name' => $request->facility_name,
            'county' => $request->county,
            'level' => $request->level,
            'ownership' => $request->ownership,
            'facility_type' => $request->facility_type,
            'beds_band' => $request->beds_band,
            'contact_name' => $request->contact_name,
        ], $byType, $missing, self::duplicates($request, $docs->all()), $today ?? CarbonImmutable::today());
    }

    /**
     * The same KMPDC registration no., KRA PIN, MFL code or file already used
     * by another facility.
     *
     * @param  list<FacilityDocument>  $docs
     * @return array<string, string>
     */
    private static function duplicates(FacilityRequest $request, array $docs): array
    {
        $mine = ['registration_no' => null, 'pin' => null];
        foreach ($docs as $d) {
            if ($d->type === 'kmpdc_licence') {
                $mine['registration_no'] = $d->fields['registration_no']['value'] ?? null;
            }
            if ($d->type === 'kra_pin') {
                $mine['pin'] = $d->fields['pin']['value'] ?? null;
            }
        }
        $hashes = array_map(fn ($d) => $d->sha256, $docs);

        $found = [];
        $others = FacilityDocument::query()->where('tenant_id', '!=', $request->tenant_id)
            ->where(fn ($q) => $q->whereIn('type', ['kmpdc_licence', 'kra_pin'])->orWhereIn('sha256', $hashes ?: ['-']))
            ->get(['tenant_id', 'type', 'fields', 'sha256']);
        foreach ($others as $other) {
            if (in_array($other->sha256, $hashes, true)) {
                $found['An uploaded file'] = "facility {$other->tenant_id}";
            }
            if ($mine['registration_no'] && $other->type === 'kmpdc_licence'
                && ($other->fields['registration_no']['value'] ?? null) === $mine['registration_no']) {
                $found["KMPDC registration no. {$mine['registration_no']}"] = "facility {$other->tenant_id}";
            }
            if ($mine['pin'] && $other->type === 'kra_pin' && ($other->fields['pin']['value'] ?? null) === $mine['pin']) {
                $found["KRA PIN {$mine['pin']}"] = "facility {$other->tenant_id}";
            }
        }

        if ($request->mfl_code) {
            $taken = FacilityRequest::query()->whereKeyNot($request->getKey())->where('mfl_code', $request->mfl_code)
                ->whereNotNull('tenant_id')->value('tenant_id');
            if ($taken) {
                $found["MFL code {$request->mfl_code}"] = "facility {$taken}";
            }
        }

        return $found;
    }
}
