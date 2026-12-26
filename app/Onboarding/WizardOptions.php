<?php

declare(strict_types=1);

namespace App\Onboarding;

/**
 * Choices offered by the Get Started wizard, and the labels shown for stored
 * answers. Facility types and ownership classes follow KMPDC Form XIII (see
 * docs/projects/onboarding-v2/RESEARCH_ADDENDUM.md §12).
 */
final class WizardOptions
{
    /** Form XIII "type of health institution", grouped for display. */
    public const FACILITY_TYPES = [
        'Clinics' => [
            'dispensary' => 'Dispensary',
            'dental_clinic' => 'Dental clinic',
            'eye_clinic' => 'Eye clinic',
            'mobile_clinic' => 'Mobile clinic',
        ],
        'Health centres & homes' => [
            'basic_health_centre' => 'Basic health centre',
            'comprehensive_health_centre' => 'Comprehensive health centre',
            'maternity_home' => 'Maternity home',
            'nursing_home' => 'Nursing home or cottage hospital',
        ],
        'Hospitals' => [
            'primary_care_hospital' => 'Primary care hospital',
            'county_hospital' => 'County hospital',
            'county_referral_hospital' => 'County referral hospital',
            'specialized_hospital' => 'Specialized hospital',
            'specialized_tertiary_referral_hospital' => 'Specialized tertiary referral hospital',
            'national_referral_teaching_hospital' => 'National referral and teaching hospital',
        ],
        'Other' => [
            'internship_training_centre' => 'Internship training centre',
            'funeral_home' => 'Funeral home (stand-alone)',
        ],
    ];

    /**
     * What people call their facility → the Form XIII type it is registered
     * as. Licences print names like "MEDICAL CENTRE" that aren't Form XIII
     * types; matching is on whole words, longest phrase first.
     */
    public const TYPE_SYNONYMS = [
        'county referral' => 'county_referral_hospital',
        'national referral' => 'national_referral_teaching_hospital',
        'teaching hospital' => 'national_referral_teaching_hospital',
        'tertiary' => 'specialized_tertiary_referral_hospital',
        'specialist hospital' => 'specialized_hospital',
        'specialised hospital' => 'specialized_hospital',
        'specialized hospital' => 'specialized_hospital',
        'sub county hospital' => 'primary_care_hospital',
        'level 4 hospital' => 'primary_care_hospital',
        'mission hospital' => 'primary_care_hospital',
        'county hospital' => 'county_hospital',
        'cottage hospital' => 'nursing_home',
        'nursing home' => 'nursing_home',
        'maternity' => 'maternity_home',
        'medical centre' => 'basic_health_centre',
        'medical center' => 'basic_health_centre',
        'health centre' => 'basic_health_centre',
        'health center' => 'basic_health_centre',
        'medical clinic' => 'dispensary',
        'clinic' => 'dispensary',
        'dispensary' => 'dispensary',
        'dental' => 'dental_clinic',
        'dentist' => 'dental_clinic',
        'eye' => 'eye_clinic',
        'optical' => 'eye_clinic',
        'ophthalmic' => 'eye_clinic',
        'mobile' => 'mobile_clinic',
        'outreach' => 'mobile_clinic',
        'internship' => 'internship_training_centre',
        'funeral' => 'funeral_home',
        'mortuary' => 'funeral_home',
        'hospital' => 'primary_care_hospital',
    ];

    /** Form XIII ownership classes. */
    public const OWNERSHIP = [
        'private' => 'Privately owned',
        'faith_based' => 'Faith-based organization',
        'ngo' => 'NGO',
        'county_government' => 'County government',
        'national_government' => 'Government of Kenya',
    ];

    /** KMPDC levels 2–6. Licences can add a sub-letter (e.g. 3A), kept as a string. */
    public const LEVELS = [
        '2' => ['Level 2', 'Dispensaries and clinics'],
        '3' => ['Level 3', 'Health centres and medical centres'],
        '4' => ['Level 4', 'Primary care and sub-county hospitals'],
        '5' => ['Level 5', 'County referral hospitals'],
        '6' => ['Level 6', 'National and specialized referral hospitals'],
    ];

    public const LEVEL_SUFFIXES = ['' => 'None', 'A' => 'A', 'B' => 'B'];

    public const SERVICES = [
        'outpatient' => 'Outpatient',
        'inpatient' => 'Inpatient',
        'maternity' => 'Maternity',
        'theatre' => 'Theatre',
        'laboratory' => 'Laboratory',
        'pharmacy' => 'Pharmacy',
        'imaging' => 'Imaging / X-ray',
        'dental' => 'Dental',
        'eye' => 'Eye care',
        'physiotherapy' => 'Physiotherapy',
        'emergency' => 'Emergency',
        'ambulance' => 'Ambulance',
        'telehealth' => 'Telehealth',
    ];

    public const STAFF = ['1-5' => '1–5', '6-20' => '6–20', '21-50' => '21–50', '51-200' => '51–200', '200+' => '200+'];

    public const BEDS = ['none' => 'None', '1-10' => '1–10', '11-50' => '11–50', '51-200' => '51–200', '200+' => '200+'];

    public const DAILY_PATIENTS = ['<20' => 'Under 20', '20-50' => '20–50', '50-150' => '50–150', '150+' => '150+'];

    public const BRANCHES = ['1' => 'Just this one', '2-5' => '2–5', '6+' => '6 or more'];

    public const CURRENT_RECORDS = [
        'paper' => 'Paper files and registers',
        'spreadsheets' => 'Spreadsheets',
        'other_system' => 'Another system',
    ];

    public const PAYERS = [
        'sha' => 'SHA',
        'private_insurance' => 'Private insurers',
        'cash' => 'Cash / M-Pesa',
    ];

    public const GO_LIVE = [
        'now' => 'As soon as possible',
        '1_month' => 'Within a month',
        '3_months' => 'Within 3 months',
        'exploring' => 'Just exploring',
    ];

    public const ROLES = [
        'medical_superintendent' => 'Medical superintendent',
        'facility_in_charge' => 'Facility in-charge',
        'director_owner' => 'Director / owner',
        'administrator' => 'Administrator',
        'it' => 'IT / systems',
        'other' => 'Other',
    ];

    /**
     * The wizard's choices for the website page (resources/js/Pages/Central/
     * GetStarted.jsx), as [value, label] pairs so their order survives JSON
     * (a JavaScript object would put numeric keys like the levels first).
     *
     * @return array<string, mixed>
     */
    public static function forDisplay(array $counties): array
    {
        $pairs = fn (array $options): array => array_map(
            fn ($value, $label) => [(string) $value, $label],
            array_keys($options),
            array_values($options),
        );

        return [
            'facility_types' => array_map(
                fn ($heading, $options) => [$heading, $pairs($options)],
                array_keys(self::FACILITY_TYPES),
                array_values(self::FACILITY_TYPES),
            ),
            'ownership' => $pairs(self::OWNERSHIP),
            'levels' => $pairs(self::LEVELS),
            'level_suffixes' => $pairs(self::LEVEL_SUFFIXES),
            'services' => $pairs(self::SERVICES),
            'staff' => $pairs(self::STAFF),
            'beds' => $pairs(self::BEDS),
            'daily_patients' => $pairs(self::DAILY_PATIENTS),
            'branches' => $pairs(self::BRANCHES),
            'current_records' => $pairs(self::CURRENT_RECORDS),
            'payers' => $pairs(self::PAYERS),
            'go_live' => $pairs(self::GO_LIVE),
            'roles' => $pairs(self::ROLES),
            'counties' => $pairs(array_combine($counties, $counties)),
        ];
    }

    /** @return array<string, string> every facility type, ungrouped */
    public static function facilityTypes(): array
    {
        return array_merge(...array_values(self::FACILITY_TYPES));
    }

    /** The Form XIII type for a name like "Medical Centre", or null. */
    public static function matchType(?string $text): ?string
    {
        $text = ' '.trim((string) preg_replace('/[^a-z0-9]+/', ' ', mb_strtolower((string) $text))).' ';
        if (trim($text) === '') {
            return null;
        }

        $synonyms = self::TYPE_SYNONYMS;
        uksort($synonyms, fn ($a, $b) => strlen($b) <=> strlen($a));

        foreach ($synonyms as $phrase => $type) {
            if (str_contains($text, " {$phrase} ")) {
                return $type;
            }
        }

        return null;
    }

    /** Legacy 1–3 tier used by provisioning, derived from a level like "3A". */
    public static function tierForLevel(?string $level): ?int
    {
        return match ((int) substr((string) $level, 0, 1)) {
            5, 6 => 1,
            4 => 2,
            2, 3 => 3,
            default => null,
        };
    }

    public static function label(array $options, ?string $key): ?string
    {
        return $key === null ? null : ($options[$key] ?? $key);
    }

    /** @param  list<string>|null  $keys */
    public static function labels(array $options, ?array $keys): ?string
    {
        return $keys ? implode(', ', array_map(fn ($k) => $options[$k] ?? $k, $keys)) : null;
    }
}
