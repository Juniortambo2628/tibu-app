/**
 * Patient national identifier types — kept in step with App\Interop\NationalId.
 * The identifier lets Tibu find this patient's records at other facilities,
 * with the patient's consent.
 */
export const NATIONAL_ID_TYPES = [
    { value: 'national_id', label: 'National ID' },
    { value: 'birth_certificate', label: 'Birth certificate' },
    { value: 'passport', label: 'Passport' },
    { value: 'alien_id', label: 'Alien ID' },
];

export const NATIONAL_ID_HINT = 'Lets this patient share records from other Tibu facilities, with their consent.';
