<?php

declare(strict_types=1);

namespace App\Onboarding;

use App\Models\FacilityRequest;
use App\Onboarding\WizardOptions as O;

/**
 * The documents a facility uploads for verification (Onboarding v2, phase 3;
 * docs/projects/ONBOARDING_V2.md "Document types"), and which of them a given
 * facility needs, from its Get Started answers.
 *
 * "parser" says what phase 4 can read: "real" types are confirmed against
 * samples; "manual" types are typed in by the reviewer.
 */
final class DocumentTypes
{
    public const REQUIRED = 'required';

    public const CONDITIONAL = 'conditional'; // required because of an answer

    public const OPTIONAL = 'optional';

    /** How the facility is registered (asked on the documents page). */
    public const LEGAL_FORMS = [
        'company' => 'Limited company',
        'business_name' => 'Business name (sole proprietor or partnership)',
        'trust_ngo' => 'Trust, society or NGO',
        'government' => 'Government facility',
    ];

    public const TYPES = [
        'kmpdc_licence' => [
            'label' => 'KMPDC operating licence (this year)',
            'issuer' => 'KMPDC',
            'hint' => 'The annual health institution licence. Not the payment receipt.',
            'parser' => 'real',
        ],
        'business_reg' => [
            'label' => 'Business registration certificate',
            'issuer' => 'BRS / NGO Board',
            'hint' => 'Certificate of incorporation, business name certificate, or trust/NGO certificate.',
            'parser' => 'real',
        ],
        'cr12' => [
            'label' => 'CR12 official search',
            'issuer' => 'BRS',
            'hint' => 'Lists the directors. No more than 6 months old.',
            'parser' => 'real',
        ],
        'kra_pin' => [
            'label' => 'KRA PIN certificate',
            'issuer' => 'KRA',
            'hint' => 'The PIN certificate of the facility\'s owning entity.',
            'parser' => 'real',
        ],
        'odpc_cert' => [
            'label' => 'ODPC registration certificate',
            'issuer' => 'ODPC',
            'hint' => 'Registration as a data controller or processor. Health facilities must register.',
            'parser' => 'real',
        ],
        'county_permit' => [
            'label' => 'County single business permit (this year)',
            'issuer' => 'County government',
            'hint' => 'Read automatically for Nairobi; other counties are checked by hand.',
            'parser' => 'real',
        ],
        'director_id' => [
            'label' => 'Your national ID or passport',
            'issuer' => 'NRB / Immigration',
            'hint' => 'Of the person who signed up.',
            'parser' => 'manual',
        ],
        'authorisation_letter' => [
            'label' => 'Letter authorising you to act for the facility',
            'issuer' => 'The facility',
            'hint' => 'Signed by a director or the owner, on letterhead.',
            'parser' => 'manual',
        ],
        'incharge_licence' => [
            'label' => 'Practising licence of the officer in charge',
            'issuer' => 'KMPDC, NCK or COC',
            'hint' => 'The current licence of the clinician in charge of the facility.',
            'parser' => 'manual',
        ],
        'pharmacy_licence' => [
            'label' => 'Pharmacy premises licence',
            'issuer' => 'PPB',
            'hint' => 'Needed because you offer pharmacy.',
            'parser' => 'manual',
        ],
        'lab_licence' => [
            'label' => 'Laboratory licence',
            'issuer' => 'KMLTTB',
            'hint' => 'Needed because you offer laboratory services.',
            'parser' => 'manual',
        ],
        'imaging_licence' => [
            'label' => 'Radiation facility licence',
            'issuer' => 'KENRA',
            'hint' => 'Needed because you offer imaging or X-ray.',
            'parser' => 'manual',
        ],
        'ambulance_registration' => [
            'label' => 'Ambulance and emergency care registration',
            'issuer' => 'KMPDC',
            'hint' => 'Needed because you offer ambulance or emergency services.',
            'parser' => 'manual',
        ],
        'kmpdc_registration_cert' => [
            'label' => 'KMPDC registration certificate (one-time)',
            'issuer' => 'KMPDC',
            'hint' => 'Optional. Helps us confirm the facility\'s registration number.',
            'parser' => 'manual',
        ],
    ];

    /**
     * The fields a reviewer checks or types in, per type (phase 5). Parsers
     * pre-fill the ones they can read; the rest start empty.
     */
    public const FIELDS = [
        'kmpdc_licence' => [
            'institution_name' => 'Institution name', 'registration_no' => 'Registration no.', 'licence_serial' => 'Licence serial',
            'ownership_class' => 'Ownership', 'facility_type' => 'Operates as', 'level' => 'Level', 'county' => 'County',
            'max_inpatients' => 'Max in-patients', 'postal_address' => 'Postal address', 'issue_date' => 'Issue date',
            'valid_from' => 'Valid from', 'expiry' => 'Expiry', 'mfl_code' => 'MFL code',
            'qr_host' => 'QR: website', 'qr_type' => 'QR: document type',
        ],
        'business_reg' => [
            'company_name' => 'Name', 'company_number' => 'Number', 'company_type' => 'Type',
            'incorporation_date' => 'Registered on', 'act' => 'Act',
        ],
        'cr12' => [
            'company_name' => 'Company', 'company_number' => 'Company number', 'search_date' => 'Search date (as at)',
            'registration_date' => 'Registered on', 'directors' => 'Directors', 'people' => 'People and roles', 'ref_no' => 'REF NO',
        ],
        'kra_pin' => ['pin' => 'PIN', 'taxpayer_name' => 'Taxpayer name', 'certificate_date' => 'Certificate date', 'obligation_status' => 'Status'],
        'odpc_cert' => [
            'organisation_name' => 'Organisation', 'odpc_id' => 'Identification', 'serial_no' => 'Serial no.', 'role' => 'Registered as',
            'valid_from' => 'Valid from', 'valid_to' => 'Valid to',
            'qr_name' => 'QR: name', 'qr_expiry' => 'QR: expiry', 'qr_category' => 'QR: category', 'qr_issue_no' => 'QR: issue no.',
        ],
        'county_permit' => [
            'business_name' => 'Business name', 'permit_no' => 'Permit / business no.', 'kra_pin' => 'KRA PIN', 'county' => 'County',
            'effective_date' => 'Effective date', 'expiry_date' => 'Expiry date', 'fee_kes' => 'Fee (KES)',
            'qr_number' => 'QR: permit / business no.',
        ],
        'director_id' => ['full_name' => 'Full name', 'id_number' => 'ID or passport no.', 'date_of_birth' => 'Date of birth'],
        'authorisation_letter' => ['applicant_name' => 'Person authorised', 'signed_by' => 'Signed by', 'signer_role' => 'Signer\'s role', 'letter_date' => 'Date'],
        'incharge_licence' => ['name' => 'Name', 'licence_no' => 'Licence no.', 'cadre' => 'Cadre / board', 'expiry' => 'Expiry'],
        'pharmacy_licence' => ['licence_no' => 'Licence no.', 'premises_name' => 'Premises', 'expiry' => 'Expiry'],
        'lab_licence' => ['licence_no' => 'Licence no.', 'premises_name' => 'Laboratory', 'expiry' => 'Expiry'],
        'imaging_licence' => ['licence_no' => 'Licence no.', 'premises_name' => 'Facility', 'expiry' => 'Expiry'],
        'ambulance_registration' => ['registration_no' => 'Registration no.', 'operator_name' => 'Operator', 'expiry' => 'Expiry'],
        'kmpdc_registration_cert' => ['registration_no' => 'Registration no.', 'institution_name' => 'Institution name', 'issue_date' => 'Issue date'],
    ];

    /** Why a reviewer rejects a document; shown to the facility. */
    public const REJECT_REASONS = [
        'unreadable' => 'The file is unreadable or cut off. Please upload a clearer scan or photo.',
        'wrong_document' => 'This isn\'t the document we asked for.',
        'expired' => 'The document has expired. Please upload the current one.',
        'name_mismatch' => 'The name on it doesn\'t match your facility or company.',
        'incomplete' => 'Pages are missing. Please upload the whole document.',
        'other' => 'Something else (see the note).',
    ];

    /** Accepted files: PDF or a photo/scan, up to 10 MB. */
    public const MIMES = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'heif'];

    public const MAX_KB = 10240;

    /** The legal form to assume from the ownership answer, when it is unambiguous. */
    public static function defaultLegalForm(?string $ownership): ?string
    {
        return match ($ownership) {
            'faith_based', 'ngo' => 'trust_ngo',
            'county_government', 'national_government' => 'government',
            default => null, // private: ask
        };
    }

    /**
     * The checklist for one facility: every type with whether it is needed
     * and why.
     *
     * @return list<array{type: string, label: string, issuer: string, hint: string, parser: string, need: string, why: ?string}>
     */
    public static function checklist(FacilityRequest $request): array
    {
        $services = $request->services ?? [];
        $legal = $request->legal_form ?? self::defaultLegalForm($request->ownership);
        $government = $legal === 'government';
        $applicantIsOwner = $request->contact_role === O::label(O::ROLES, 'director_owner');

        $need = [
            'kmpdc_licence' => [self::REQUIRED, null],
            'business_reg' => $government ? [self::OPTIONAL, 'Not needed for government facilities'] : [self::REQUIRED, null],
            'cr12' => match ($legal) {
                'company' => [self::CONDITIONAL, 'Your facility is a limited company'],
                null => [self::OPTIONAL, 'Only for limited companies'],
                default => null,
            },
            'kra_pin' => $government ? [self::OPTIONAL, null] : [self::REQUIRED, null],
            'odpc_cert' => [self::REQUIRED, null],
            'county_permit' => $government ? null : [self::REQUIRED, null],
            'director_id' => [self::REQUIRED, null],
            'authorisation_letter' => $applicantIsOwner ? null : [self::CONDITIONAL, 'You are not the director or owner'],
            'incharge_licence' => [self::REQUIRED, null],
            'pharmacy_licence' => in_array('pharmacy', $services, true) ? [self::CONDITIONAL, 'You offer pharmacy'] : null,
            'lab_licence' => in_array('laboratory', $services, true) ? [self::CONDITIONAL, 'You offer laboratory services'] : null,
            'imaging_licence' => in_array('imaging', $services, true) ? [self::CONDITIONAL, 'You offer imaging or X-ray'] : null,
            'ambulance_registration' => array_intersect(['ambulance', 'emergency'], $services) !== []
                ? [self::CONDITIONAL, 'You offer ambulance or emergency services'] : null,
            'kmpdc_registration_cert' => [self::OPTIONAL, null],
        ];

        $slots = [];
        foreach (self::TYPES as $type => $info) {
            if (! isset($need[$type])) {
                continue;
            }
            [$level, $why] = $need[$type];
            $slots[] = ['type' => $type, ...$info, 'need' => $level, 'why' => $why];
        }

        return $slots;
    }

    /** @return list<string> the types this facility must upload */
    public static function requiredTypes(FacilityRequest $request): array
    {
        return array_values(array_map(
            fn ($slot) => $slot['type'],
            array_filter(self::checklist($request), fn ($slot) => $slot['need'] !== self::OPTIONAL),
        ));
    }
}
