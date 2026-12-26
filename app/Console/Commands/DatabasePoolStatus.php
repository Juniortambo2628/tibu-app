<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Models\Tenant;
use App\Services\TenantDatabasePool;
use Illuminate\Console\Command;

/**
 * Show the state of the pre-provisioned cPanel database pool: which pool
 * databases are free and which facility holds each claimed one.
 */
class DatabasePoolStatus extends Command
{
    protected $signature = 'tibu:db-pool-status';

    protected $description = 'Show the tenant database pool: total, used, and free databases.';

    public function handle(TenantDatabasePool $pool): int
    {
        if (! $pool->enabled()) {
            $this->warn('Database pool is not configured (TENANT_DB_POOL is empty).');
            $this->line('Databases are created on the fly (local dev / VPS mode).');

            return self::SUCCESS;
        }

        $all = $pool->all();
        $available = $pool->available();

        $this->info(sprintf(
            'Database pool: %d total, %d used, %d free.',
            count($all),
            count($all) - count($available),
            count($available),
        ));
        $this->newLine();

        $holders = Tenant::query()
            ->whereNotNull('database_name')
            ->pluck('name', 'database_name');

        $rows = [];
        foreach ($all as $database) {
            $rows[] = [
                $database,
                isset($holders[$database]) ? 'used' : 'free',
                $holders[$database] ?? '—',
            ];
        }

        $this->table(['Database', 'Status', 'Facility'], $rows);

        return self::SUCCESS;
    }
}
