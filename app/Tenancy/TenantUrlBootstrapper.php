<?php

declare(strict_types=1);

namespace App\Tenancy;

use Illuminate\Support\Facades\URL;
use Stancl\Tenancy\Contracts\TenancyBootstrapper;
use Stancl\Tenancy\Contracts\Tenant;

/**
 * Makes URLs and cookies facility-aware for path-identified tenancy
 * (/f/{tenant}/...).
 *
 * - URL default: fills the {tenant} route parameter, so every existing
 *   route('...') call — in PHP and in the React app via Ziggy (whose config
 *   carries Laravel's URL defaults) — resolves inside the current facility
 *   without passing the slug explicitly. Set on tenancy initialisation, so it
 *   also applies in queued jobs and tenants:run commands (e.g. emailed links).
 *
 * - Session + cookie scoping: all facilities share one domain, so without
 *   this a session from facility A would be presented to facility B. Each
 *   facility gets its own session cookie name and the cookie path /f/{tenant},
 *   so browsers never send one facility's cookies to another. Path-identified
 *   tenancy is prioritised ahead of StartSession, so this is in place before
 *   the session starts.
 */
class TenantUrlBootstrapper implements TenancyBootstrapper
{
    private ?string $originalCookie = null;

    private ?string $originalPath = null;

    public function bootstrap(Tenant $tenant): void
    {
        $key = (string) $tenant->getTenantKey();

        URL::defaults(['tenant' => $key]);

        $this->originalCookie = config('session.cookie');
        $this->originalPath = config('session.path');

        $path = '/f/'.$key;

        config([
            'session.cookie' => $this->originalCookie.'_'.preg_replace('/[^A-Za-z0-9_]/', '_', $key),
            'session.path' => $path,
        ]);

        $this->setCookieDefaults($path);
    }

    public function revert(): void
    {
        // A null default leaves {tenant} unresolved, so generating a facility
        // URL outside tenant context fails loudly instead of guessing.
        URL::defaults(['tenant' => null]);

        if ($this->originalCookie !== null) {
            config([
                'session.cookie' => $this->originalCookie,
                'session.path' => $this->originalPath,
            ]);
            $this->setCookieDefaults($this->originalPath ?? '/');
        }
    }

    private function setCookieDefaults(string $path): void
    {
        app('cookie')->setDefaultPathAndDomain(
            $path,
            config('session.domain'),
            (bool) config('session.secure'),
            config('session.same_site'),
        );
    }
}
