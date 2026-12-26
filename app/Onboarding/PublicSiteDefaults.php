<?php

declare(strict_types=1);

namespace App\Onboarding;

use App\Models\FacilityRequest;
use App\Models\ServiceTab;
use App\Models\Setting;
use App\Models\Tenant;
use App\Onboarding\WizardOptions as O;

/**
 * Starts a new facility's public pages from its Get Started answers
 * (Onboarding v2, phase 2b): the services it ticked, its name and contact
 * details. applyTo() runs it inside the facility, after seeding. The
 * facility edits all of it later under Branding and Website settings.
 */
class PublicSiteDefaults
{
    private const ICONS = [
        'outpatient' => 'fa-user-doctor', 'inpatient' => 'fa-bed-pulse', 'maternity' => 'fa-baby',
        'theatre' => 'fa-syringe', 'laboratory' => 'fa-microscope', 'pharmacy' => 'fa-prescription-bottle-medical',
        'imaging' => 'fa-x-ray', 'dental' => 'fa-tooth', 'eye' => 'fa-eye', 'physiotherapy' => 'fa-person-walking',
        'emergency' => 'fa-truck-medical', 'ambulance' => 'fa-truck-medical', 'telehealth' => 'fa-video',
    ];

    public function applyTo(Tenant $tenant, FacilityRequest $request): void
    {
        $tenant->run(fn () => $this->apply($request));
    }

    public function apply(FacilityRequest $request): void
    {
        $services = array_values(array_intersect(array_keys(O::SERVICES), $request->services ?? []));

        if ($services !== []) {
            ServiceTab::query()->delete();
            foreach ($services as $i => $key) {
                $label = O::SERVICES[$key];
                ServiceTab::create([
                    'title' => $label,
                    'icon' => self::ICONS[$key] ?? 'fa-circle-check',
                    'content_title' => $label,
                    'content_lead' => "{$label} at {$request->facility_name}.",
                    'content_body' => 'Tell patients what to expect: who it is for, opening times and how to book.',
                    'sort_order' => $i + 1,
                ]);
            }
        }

        foreach ([
            'clinic_name' => $request->facility_name,
            'contact_email' => $request->contact_email,
            'contact_phone' => $request->contact_phone,
        ] as $key => $value) {
            $setting = Setting::query()->firstOrNew(['key' => $key], ['group' => 'contact']);
            if (blank($setting->value)) {
                $setting->value = $value;
                $setting->save();
            }
        }
    }
}
