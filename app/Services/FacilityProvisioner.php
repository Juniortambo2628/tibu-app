<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Provisions a facility (tenant) end to end: create the tenant (which claims a
 * pool database and migrates it), seed baseline data, and set a generated
 * admin password — returned once so the superadmin can hand it over securely.
 *
 * Shared by the CLI (tibu:provision-facility) and the control-plane UI.
 */
class FacilityProvisioner
{
    public function __construct(private readonly TenantDatabasePool $pool) {}

    /**
     * @return array{tenant: Tenant, admin_password: ?string}
     */
    public function provision(
        string $name,
        ?int $tier = null,
        ?string $id = null,
        bool $seed = true,
        ?string $adminEmail = null,
        ?string $adminPassword = null,
        ?string $verificationStatus = null,
    ): array {
        if ($this->pool->enabled() && $this->pool->available() === []) {
            throw new RuntimeException(
                'Tenant database pool is exhausted ('.count($this->pool->all()).' databases, all in use). '
                .'Create more databases in cPanel and add them to TENANT_DB_POOL.'
            );
        }

        $attributes = ['name' => $name];
        if ($tier !== null) {
            $attributes['tier'] = $tier;
        }
        if ($verificationStatus !== null) {
            $attributes['verification_status'] = $verificationStatus;
        }
        // The tenant id doubles as its URL slug (/f/{id}/...), so derive a
        // readable, unique slug from the name when one isn't given explicitly.
        $attributes['id'] = $id ?? $this->uniqueSlug($name);

        $tenant = Tenant::create($attributes);

        if ($seed) {
            // Not anyone's doing, so not in the new facility's audit log.
            activity()->withoutLogs(fn () => Artisan::call('tenants:seed', ['--tenants' => [$tenant->id], '--force' => true]));
            $password = $this->configureAdmin($tenant, $adminEmail, $adminPassword);
        }

        return ['tenant' => $tenant, 'admin_password' => $password ?? null];
    }

    /**
     * Build a unique, URL-safe slug from the facility name, used as the
     * tenant id and the /f/{slug} path segment.
     */
    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'facility';
        $slug = $base;
        $n = 2;

        while (Tenant::query()->whereKey($slug)->exists()) {
            $slug = "{$base}-{$n}";
            $n++;
        }

        return $slug;
    }

    /**
     * Replace the seeded default admin password with the one given (chosen by
     * the applicant in the Get Started wizard) or a generated one, and set the
     * admin's email when given. Returns the plaintext password once (never
     * stored) or null if no admin user was found.
     */
    private function configureAdmin(Tenant $tenant, ?string $email, ?string $password = null): ?string
    {
        $password ??= Str::password(16, letters: true, numbers: true, symbols: false);
        $updated = false;

        $tenant->run(function () use ($password, $email, &$updated) {
            $admin = User::query()->where('username', 'admin')->first()
                ?? User::query()->first();

            if ($admin) {
                // The User model casts `password` as `hashed`, so assigning the
                // plaintext value hashes it on save.
                $admin->password = $password;
                if ($email) {
                    $admin->email = $email;
                }
                $admin->email_verified_at ??= now();
                $admin->save();
                $updated = true;
            }
        });

        return $updated ? $password : null;
    }
}
