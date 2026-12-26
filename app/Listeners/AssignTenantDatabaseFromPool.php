<?php

declare(strict_types=1);

namespace App\Listeners;

use App\Services\TenantDatabasePool;
use Stancl\Tenancy\Events\CreatingTenant;

/**
 * When a facility is being created and the cPanel database pool is in use,
 * claim the next free pool database and point the new tenant at it.
 *
 * Because the pool database already exists (it was created ahead of time in
 * cPanel), we also tell the tenancy layer NOT to issue CREATE DATABASE — a
 * statement the cPanel MySQL user is not permitted to run.
 *
 * When the pool is disabled (local dev / VPS) this is a no-op and the tenancy
 * layer creates the database on the fly, as in Phase 1.
 */
class AssignTenantDatabaseFromPool
{
    public function __construct(private readonly TenantDatabasePool $pool)
    {
    }

    public function handle(CreatingTenant $event): void
    {
        if (! $this->pool->enabled()) {
            return;
        }

        $tenant = $event->tenant;

        // Already assigned (e.g. an explicit database_name was passed) — respect it.
        if ($tenant->database_name) {
            return;
        }

        $database = $this->pool->claim();

        $tenant->database_name = $database;

        // Point the tenant connection at the pre-created pool database.
        // Creation is skipped by EnsureTenantDatabase (it checks existence),
        // so we must NOT set the `create_database = false` flag here — that
        // flag makes stancl terminate the whole pipeline, skipping migrations.
        $tenant->setInternal('db_name', $database);
    }
}
