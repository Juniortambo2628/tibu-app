<?php

declare(strict_types=1);

namespace App\Services;

use App\Models\Tenant;
use RuntimeException;

/**
 * The pre-provisioned cPanel database pool.
 *
 * On shared cPanel, databases cannot be created at runtime, so a set of empty
 * databases is created ahead of time and listed in TENANT_DB_POOL. This
 * service tracks which pool databases are claimed (by a facility) and hands
 * out the next free one when a facility is provisioned.
 *
 * When the pool is empty (local dev / VPS), the pool is "disabled" and the
 * tenancy layer creates databases on the fly instead.
 */
class TenantDatabasePool
{
    /**
     * All database names configured in the pool.
     *
     * @return list<string>
     */
    public function all(): array
    {
        return config('tenancy.pool', []);
    }

    /**
     * Is the pool in use? When false, databases are created on the fly.
     */
    public function enabled(): bool
    {
        return count($this->all()) > 0;
    }

    /**
     * Pool databases currently claimed by a facility.
     *
     * @return list<string>
     */
    public function used(): array
    {
        return Tenant::query()
            ->whereNotNull('database_name')
            ->pluck('database_name')
            ->all();
    }

    /**
     * Pool databases that are still free.
     *
     * @return list<string>
     */
    public function available(): array
    {
        return array_values(array_diff($this->all(), $this->used()));
    }

    /**
     * Claim the next free pool database name.
     *
     * @throws RuntimeException when the pool is exhausted.
     */
    public function claim(): string
    {
        $free = $this->available();

        if ($free === []) {
            throw new RuntimeException(
                'Tenant database pool is exhausted ('.count($this->all()).' databases, all in use). '
                .'Create more databases in cPanel and add them to TENANT_DB_POOL.'
            );
        }

        return $free[0];
    }
}
