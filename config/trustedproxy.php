<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Trusted proxies
    |--------------------------------------------------------------------------
    |
    | Reverse proxies whose X-Forwarded-For / -Proto / -Port headers Laravel
    | believes (comma-separated IPs or CIDR ranges). Unset by default: on the
    | Hestia VPS nginx hands requests straight to PHP-FPM, so no proxy is in
    | front and trusting forwarded headers would only let clients spoof their
    | IP (and get around rate limits). Set TRUSTED_PROXIES when a proxy such
    | as Cloudflare or a load balancer is put in front of the app.
    |
    */

    'proxies' => env('TRUSTED_PROXIES'),

];
