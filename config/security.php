<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Browser security headers (App\Http\Middleware\SecurityHeaders)
    |--------------------------------------------------------------------------
    |
    | Set SECURITY_CSP_REPORT_ONLY=true to have browsers report what the
    | content security policy would block without blocking it.
    |
    */

    'csp_report_only' => (bool) env('SECURITY_CSP_REPORT_ONLY', false),

    /*
    | API tokens: how many days a new token may last, and the default.
    | config/sanctum.php caps every token, older ones included, at the longest.
    */
    'api_token_days' => [30, 90, 365],
    'api_token_default_days' => 90,

];
