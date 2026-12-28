<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\ThrottleEachRoute;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;
use Stancl\Tenancy\Exceptions\TenantCouldNotBeIdentifiedByPathException;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        // Central platform pages only. The clinical HMS (routes/web.php,
        // routes/auth.php) and its API (routes/api.php) are mounted per facility
        // under /f/{tenant} by routes/tenant.php.
        web: __DIR__.'/../routes/central.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            // Control-plane (superadmin) routes, server-rendered with Blade.
            Route::middleware('web')->group(base_path('routes/admin.php'));

            // Tenant (facility) routes — path-identified at /f/{tenant}/...
            // (the file declares its own middleware stack).
            Route::group([], base_path('routes/tenant.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Which proxies are trusted comes from config/trustedproxy.php
        // (TRUSTED_PROXIES, unset by default). Even from a trusted proxy,
        // X-Forwarded-Host is ignored so links in emails can't be pointed at
        // another host.
        $middleware->trustProxies(headers: Request::HEADER_X_FORWARDED_FOR
            | Request::HEADER_X_FORWARDED_PORT
            | Request::HEADER_X_FORWARDED_PROTO);

        $middleware->append(SecurityHeaders::class);

        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'throttle' => ThrottleEachRoute::class,
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
        ]);

        $middleware->api(prepend: [
            EnsureFrontendRequestsAreStateful::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // An unknown facility slug in /f/{tenant}/... is a 404, not a 500.
        $exceptions->render(function (
            TenantCouldNotBeIdentifiedByPathException $e
        ) {
            abort(404, 'Facility not found.');
        });
    })->create();

return $app;
