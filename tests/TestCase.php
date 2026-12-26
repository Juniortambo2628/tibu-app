<?php

namespace Tests;

use App\Models\Tenant;
use Illuminate\Contracts\Auth\Authenticatable as UserContract;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Uri;
use Illuminate\Testing\LoggedExceptionCollection;
use Stancl\Tenancy\Bootstrappers\DatabaseTenancyBootstrapper;

/**
 * Base test case for Tibu.
 *
 * The clinical HMS runs per facility at /f/{tenant}/... . So that the suite
 * keeps testing the app the way users reach it, every database-backed test
 * runs inside a facility context:
 *
 * - The test database is migrated with BOTH the central and the facility
 *   (database/migrations/tenant) schemas.
 * - A "test-facility" tenant is created and tenancy is initialised for it, so
 *   route('...') resolves to /f/test-facility/... and tenant() is available.
 *   The database is not switched (DatabaseTenancyBootstrapper is skipped), so
 *   RefreshDatabase transactions keep isolating tests. Real per-facility
 *   database switching is covered by tests/Feature/Tenancy.
 * - Facility-relative paths in requests and redirect assertions
 *   ($this->get('/patients'), ->assertRedirect('/login')) are mapped into the
 *   test facility, so tests are written as the facility sees its own app.
 *   Platform paths (/control, /get-started, /up, /go, ...) and /f/... paths are left alone.
 *
 * Set `protected bool $tenancy = false;` in a test to run in central context.
 */
abstract class TestCase extends BaseTestCase
{
    public const TEST_TENANT = 'test-facility';

    /** Paths that belong to the central platform, not to a facility. */
    private const CENTRAL_PREFIXES = ['/f', '/control', '/get-started', '/up', '/go', '/sanctum', '/broadcasting'];

    protected bool $tenancy = true;

    public function createApplication()
    {
        $app = parent::createApplication();

        // Build the facility schema alongside the central one in the test DB.
        $addTenantMigrations = fn ($migrator) => $migrator->path(database_path('migrations/tenant'));
        $app->resolved('migrator')
            ? $addTenantMigrations($app['migrator'])
            : $app->afterResolving('migrator', $addTenantMigrations);

        return $app;
    }

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutMiddleware(ValidateCsrfToken::class);

        if ($this->tenancy && $this->usesDatabase()) {
            $this->initializeTestTenancy();
        }
    }

    protected function tearDown(): void
    {
        if (isset($this->app) && tenancy()->initialized) {
            tenancy()->end();
        }

        parent::tearDown();
    }

    protected function initializeTestTenancy(): void
    {
        config(['tenancy.bootstrappers' => array_values(array_filter(
            config('tenancy.bootstrappers'),
            fn (string $bootstrapper) => $bootstrapper !== DatabaseTenancyBootstrapper::class,
        ))]);

        $tenant = Tenant::withoutEvents(fn () => Tenant::query()->firstOrCreate(
            ['id' => self::TEST_TENANT],
            ['name' => 'Test Facility', 'status' => 'active'],
        ));

        tenancy()->initialize($tenant);
    }

    /**
     * Switching person in a test is a new sign-in. AuthenticateSession keeps the
     * last person's password hash in the session and would sign the next one out.
     */
    public function be(UserContract $user, $guard = null)
    {
        $this->app['session']->forget('password_hash_'.($guard ?? $this->app['auth']->getDefaultDriver()));

        return parent::be($user, $guard);
    }

    /**
     * Map a facility-relative path ("/patients") into the current facility
     * ("/f/test-facility/patients"). Absolute URLs, platform paths and paths
     * outside tenant context are returned unchanged.
     */
    public static function facilityUri(string $uri): string
    {
        if (! str_starts_with($uri, '/') || ! tenancy()->initialized) {
            return $uri;
        }

        foreach (self::CENTRAL_PREFIXES as $prefix) {
            if ($uri === $prefix || str_starts_with($uri, $prefix.'/') || str_starts_with($uri, $prefix.'?')) {
                return $uri;
            }
        }

        return '/f/'.tenant('id').($uri === '/' ? '' : $uri);
    }

    protected function prepareUrlForRequest($uri)
    {
        $uri = $uri instanceof Uri ? $uri->value() : (string) $uri;

        return parent::prepareUrlForRequest(static::facilityUri($uri));
    }

    public function from(string $url)
    {
        return parent::from(static::facilityUri($url));
    }

    protected function createTestResponse($response, $request)
    {
        return tap(TenantTestResponse::fromBaseResponse($response, $request), function ($response) {
            $response->withExceptions(
                $this->app->bound(LoggedExceptionCollection::class)
                    ? $this->app->make(LoggedExceptionCollection::class)
                    : new LoggedExceptionCollection
            );
        });
    }

    private function usesDatabase(): bool
    {
        $traits = class_uses_recursive(static::class);

        return isset($traits[RefreshDatabase::class])
            || isset($traits[DatabaseMigrations::class])
            || isset($traits[DatabaseTransactions::class]);
    }
}
