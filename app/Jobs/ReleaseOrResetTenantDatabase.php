<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Services\TenantDatabasePool;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Schema;
use Stancl\Tenancy\Contracts\TenantWithDatabase;

/**
 * Runs when a facility (tenant) is deleted.
 *
 * - Pool database (cPanel): reset it by dropping all tables, so it returns to
 *   the pool empty and ready for the next facility. We do NOT drop the
 *   database itself — cPanel forbids DROP DATABASE and we want to reuse it.
 * - On-the-fly database (local dev / VPS): drop the database as the tenancy
 *   layer normally would.
 */
class ReleaseOrResetTenantDatabase implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(private readonly TenantWithDatabase $tenant)
    {
    }

    public function handle(TenantDatabasePool $pool): void
    {
        $database = $this->tenant->database_name;
        $isPoolDatabase = $pool->enabled() && $database && in_array($database, $pool->all(), true);

        if ($isPoolDatabase) {
            $this->resetForReuse();

            return;
        }

        // Auto mode: drop the database entirely.
        $this->tenant->database()->manager()->deleteDatabase($this->tenant);
    }

    /**
     * Drop every table in the tenant database, leaving it empty and reusable.
     */
    private function resetForReuse(): void
    {
        $this->tenant->run(function () {
            Schema::disableForeignKeyConstraints();

            foreach (Schema::getTableListing() as $table) {
                Schema::drop($table);
            }

            Schema::enableForeignKeyConstraints();
        });
    }
}
