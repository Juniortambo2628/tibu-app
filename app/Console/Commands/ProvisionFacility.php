<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\FacilityProvisioner;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * Provision a new facility (tenant) on the Tibu network.
 *
 * Delegates to App\Services\FacilityProvisioner, which creates the tenant
 * (claiming a pool database and migrating it), seeds baseline data, and sets a
 * generated admin password. The same service backs the control-plane UI.
 */
class ProvisionFacility extends Command
{
    protected $signature = 'tibu:provision-facility
        {name : The facility name, e.g. "Kisumu Community Health Centre"}
        {--tier= : Facility tier (1 = national, 2 = sub-county, 3 = community)}
        {--id= : Explicit tenant id / URL slug (defaults to a slug of the name)}
        {--admin-email= : Email address for the facility admin user}
        {--seed : Seed the new facility database with baseline data}';

    protected $description = 'Provision a new facility: create its isolated database, migrate it, and optionally seed baseline data.';

    public function handle(FacilityProvisioner $provisioner): int
    {
        $name = $this->argument('name');
        $tier = $this->option('tier') !== null ? (int) $this->option('tier') : null;
        $id = $this->option('id');

        $this->info("Provisioning facility: {$name} ...");

        try {
            $result = $provisioner->provision($name, $tier, $id, (bool) $this->option('seed'), $this->option('admin-email'));
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $tenant = $result['tenant'];

        $database = $tenant->database_name
            ? "pool database '{$tenant->database_name}'"
            : 'its own on-the-fly database';
        $this->info("Created facility [{$tenant->id}] using {$database}.");

        if ($result['admin_password']) {
            $this->newLine();
            $this->warn('Admin login for this facility (shown once — hand it over securely):');
            $this->line('  username: admin');
            $this->line("  password: {$result['admin_password']}");
        }

        $this->newLine();
        $this->info("Facility '{$tenant->name}' is ready (tenant id: {$tenant->id}).");

        return self::SUCCESS;
    }
}
