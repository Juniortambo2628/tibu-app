<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Block web access to a facility that the control plane has suspended.
 *
 * Runs after tenancy is initialized (so tenant() is the current facility).
 * This is what makes the control plane's "suspend" actually close the door.
 */
class EnsureTenantNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = tenant();

        // Read the live status rather than the in-memory model: in long-lived
        // processes the initialised tenant can be stale, and suspension is a
        // safety control. One primary-key lookup on the central database.
        $status = $tenant
            ? Tenant::query()->whereKey($tenant->getTenantKey())->value('status')
            : null;

        if ($status === 'suspended') {
            abort(503, 'This facility is currently suspended. Please contact the Tibu administrator.');
        }

        return $next($request);
    }
}
