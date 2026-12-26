<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Onboarding ("Get Started")
    |--------------------------------------------------------------------------
    |
    | New onboarding requests are emailed to every control-plane superadmin,
    | plus the addresses listed here (comma-separated), e.g. a sales inbox.
    |
    */

    'onboarding_notify' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('TIBU_ONBOARDING_NOTIFY', ''))
    ))),

    // Public Kenya Master Health Facility List search, linked from a facility
    // request so a superadmin can check its MFL code by hand (no public API).
    // TODO(onboarding-v2): confirm the current address with the Ministry of Health.
    'kmhfl_url' => env('TIBU_KMHFL_URL', 'https://kmhfl.health.go.ke/'),

    // Kenya's 47 counties, offered on the Get Started form.
    'counties' => [
        'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
        'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
        'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos',
        'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', "Murang'a",
        'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu',
        'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana',
        'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot',
    ],

    /*
    |--------------------------------------------------------------------------
    | Cross-facility record exchange (Phase 5)
    |--------------------------------------------------------------------------
    |
    | identity_key: secret for hashing national IDs in the central index. Set
    | it once in production and never change it (changing it orphans the
    | index until `php artisan tibu:reindex-identities` is run).
    |
    */

    'interop' => [
        'identity_key' => env('TIBU_IDENTITY_KEY', ''),
        // How long the patient's SMS code stays valid.
        'code_ttl_minutes' => (int) env('TIBU_CONSENT_CODE_MINUTES', 10),
        // Wrong codes allowed before the request fails.
        'max_code_attempts' => 5,
        // How long access lasts once the patient has consented.
        'access_hours' => (int) env('TIBU_CONSENT_ACCESS_HOURS', 24),
        // How far back the summary reaches.
        'summary_months' => 24,
    ],

    /*
    |--------------------------------------------------------------------------
    | SMS
    |--------------------------------------------------------------------------
    |
    | 'log' writes messages to the log (development). 'africastalking' sends
    | through Africa's Talking; use username "sandbox" for their test API.
    |
    */

    'sms' => [
        'driver' => env('TIBU_SMS_DRIVER', 'log'),
        'africastalking' => [
            'username' => env('AFRICASTALKING_USERNAME'),
            'api_key' => env('AFRICASTALKING_API_KEY'),
            'from' => env('AFRICASTALKING_SENDER_ID'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Facility billing
    |--------------------------------------------------------------------------
    */

    'billing' => [
        // Days between an invoice being issued and falling due.
        'payment_terms_days' => (int) env('TIBU_PAYMENT_TERMS_DAYS', 14),
        // Printed on every invoice email, e.g. "M-Pesa Paybill 123456, account TIBU".
        'payment_instructions' => env('TIBU_PAYMENT_INSTRUCTIONS'),
    ],

];
