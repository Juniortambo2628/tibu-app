<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Guard the control plane: require a signed-in superadmin on the `central`
 * guard, otherwise send them to the control-plane login.
 */
class EnsureCentralAuthenticated
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! Auth::guard('central')->check()) {
            return redirect()->guest(route('control.login'));
        }

        // Make the central guard the default for this request so auth() and
        // the authenticated superadmin resolve correctly in controllers/views.
        Auth::shouldUse('central');

        return $next($request);
    }
}
