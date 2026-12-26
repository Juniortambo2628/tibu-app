<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * When a request has no referrer and the session no previous URL, Laravel's
 * back() falls back to "/" — which on the shared domain is the platform home,
 * not this facility. Seed the previous URL with the facility's home page so
 * back() keeps the user inside their facility.
 */
class DefaultBackToFacilityHome
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->hasSession() && ! $request->session()->previousUrl()) {
            $request->session()->setPreviousUrl(route('welcome'));
        }

        return $next($request);
    }
}
