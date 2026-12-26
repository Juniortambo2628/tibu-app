<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Setup mode (Onboarding v2): a facility made from the Get Started wizard can
 * sign in, brand itself, preview its public pages, secure its account and add
 * co-admins straight away, but everything that touches patients, money or
 * clinical data stays locked until OKJTech verifies it.
 *
 * Runs after tenancy is initialised. Verified facilities pass straight through.
 */
class EnsureFacilityVerified
{
    /** Route names (Str::is patterns) open while a facility is in setup mode. */
    public const OPEN_IN_SETUP = [
        // Signing in and out, and the facility's own account security.
        'login', 'login.*', 'logout', 'password.*', 'verification.*', 'profile.*',
        'two-factor.*', 'security.*',
        // The setup checklist and what it links to.
        'setup.*', 'admin.settings.*', 'cms.*', 'blog.*', 'users.*',
        'notifications.*', 'api.context-switching',
        'tenant.files', 'tenant.whoami',
    ];

    /**
     * Public pages: signed-in staff can preview them in setup mode; the public
     * sees them once the facility is verified.
     */
    public const PREVIEW_IN_SETUP = [
        'welcome', 'blogs.public.*', 'privacy-policy', 'cookie-policy', 'terms-of-service',
    ];

    public const MESSAGE = 'That opens once your facility is verified. Finish the setup steps below in the meantime.';

    public function handle(Request $request, Closure $next): Response
    {
        $tenant = tenant();

        // Read the live value (as EnsureTenantNotSuspended does), so a
        // superadmin's "Activate" applies on the very next request.
        $status = $tenant
            ? Tenant::query()->whereKey($tenant->getTenantKey())->value('verification_status')
            : null;

        if (! in_array($status, Tenant::UNVERIFIED, true) || $request->routeIs(...self::OPEN_IN_SETUP)) {
            return $next($request);
        }
        if ($request->routeIs(...self::PREVIEW_IN_SETUP) && $request->user()) {
            return $next($request);
        }

        if ($request->expectsJson()) {
            return response()->json(['message' => self::MESSAGE], 403);
        }

        // Signed-in staff go to their setup checklist; anyone else (a patient
        // trying to book, say) learns the facility isn't open on Tibu yet.
        if ($request->user()) {
            // Where sign-in lands: straight to the checklist, no warning.
            if ($request->routeIs('dashboard', 'dashboard.role')) {
                return redirect()->route('setup.index');
            }

            return redirect()->route('setup.index')->with('info', self::MESSAGE);
        }

        abort(403, 'This facility is still being set up on Tibu. Its pages open soon.');
    }
}
