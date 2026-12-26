<?php

declare(strict_types=1);

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Stancl\Tenancy\Contracts\TenantWithDatabase;
use Stancl\Tenancy\Database\DatabaseManager;
use Stancl\Tenancy\Events\CreatingDatabase;
use Stancl\Tenancy\Events\DatabaseCreated;

/**
 * Like stancl's CreateDatabase job, but creates the database only if it does
 * not already exist — then lets the pipeline continue to MigrateDatabase.
 *
 * This is what makes the pre-provisioned cPanel pool work: a pool database
 * already exists, so creation is skipped (cPanel forbids CREATE DATABASE for
 * the app user), but migrations still run into it. For on-the-fly databases
 * (local dev / VPS) the database doesn't exist yet, so it is created here.
 *
 * Note: we deliberately do NOT use the tenant's `create_database = false`
 * internal flag — stancl's CreateDatabase returns false on that flag, which
 * terminates the whole job pipeline (including MigrateDatabase).
 */
class EnsureTenantDatabase implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public function __construct(private readonly TenantWithDatabase $tenant)
    {
    }

    public function handle(DatabaseManager $databaseManager): void
    {
        event(new CreatingDatabase($this->tenant));

        $this->tenant->database()->makeCredentials();

        $manager = $this->tenant->database()->manager();

        if (! $manager->databaseExists($this->tenant->database()->getName())) {
            $databaseManager->ensureTenantCanBeCreated($this->tenant);
            $manager->createDatabase($this->tenant);
        }

        event(new DatabaseCreated($this->tenant));
    }
}
