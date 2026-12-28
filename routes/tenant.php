<?php

declare(strict_types=1);

use App\Http\Controllers\Tenant\TenantFileController;
use App\Http\Middleware\DefaultBackToFacilityHome;
use App\Http\Middleware\EnsureAccountActive;
use App\Http\Middleware\EnsureFacilityVerified;
use App\Http\Middleware\EnsureTenantNotSuspended;
use App\Http\Middleware\RecordAccess;
use Illuminate\Session\Middleware\AuthenticateSession;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Stancl\Tenancy\Middleware\InitializeTenancyByPath;

/*
|--------------------------------------------------------------------------
| Tenant (facility) routes
|--------------------------------------------------------------------------
|
| Path-identified on the central domain: every facility URL is
| /f/{tenant}/... where {tenant} is the facility slug (its id).
|
| - InitializeTenancyByPath switches the database (and, via
|   TenantUrlBootstrapper, URL defaults and the session cookie) to that
|   facility for the request. It is prioritised ahead of StartSession.
| - EnsureTenantNotSuspended blocks suspended facilities (503).
| - EnsureFacilityVerified keeps clinical features locked while a facility
|   made from the Get Started wizard is in setup mode.
|
| The whole clinical HMS (routes/web.php, which requires routes/auth.php) and
| its JSON API (routes/api.php) are mounted here unchanged. Route NAMES are
| unchanged too, so route('patients.index') — server-side and via Ziggy in the
| React app — resolves to /f/{tenant}/patients automatically.
|
| PreventAccessFromCentralDomains is intentionally NOT used: it exists for
| domain/subdomain identification and would 404 these routes on the shared
| cPanel domain. Separation is by the /f/{tenant} prefix instead.
|
*/

$tenantMiddleware = [
    InitializeTenancyByPath::class,
    EnsureTenantNotSuspended::class,
    EnsureFacilityVerified::class,
];

// AuthenticateSession signs out a person's other sessions when their password
// changes; EnsureAccountActive signs out anyone an administrator deactivates.
Route::middleware(['web', ...$tenantMiddleware, AuthenticateSession::class, EnsureAccountActive::class, DefaultBackToFacilityHome::class, RecordAccess::class])
    ->prefix('f/{tenant}')
    ->group(function () {
        // Diagnostic probe: which facility/database is this request bound to?
        // Local/testing only — it discloses the database name and user count.
        if (app()->environment(['local', 'testing'])) {
            Route::get('/whoami', function () {
                return response()->json([
                    'tenant_id' => tenant('id'),
                    'tenant_name' => tenant('name'),
                    'tenant_status' => tenant('status'),
                    'active_database' => DB::connection()->getDatabaseName(),
                    'users_in_this_facility' => DB::table('users')->count(),
                ]);
            })->name('tenant.whoami');
        }

        // This facility's uploaded files (isolated per facility on disk).
        Route::get('/files/{path}', TenantFileController::class)
            ->where('path', '.*')
            ->name('tenant.files');

        // The clinical HMS (web + auth routes).
        Route::group([], base_path('routes/web.php'));
    });

Route::middleware(['api', ...$tenantMiddleware, RecordAccess::class])
    ->prefix('f/{tenant}/api')
    ->group(base_path('routes/api.php'));
