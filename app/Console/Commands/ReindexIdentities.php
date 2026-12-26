<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Interop\IdentityIndex;
use App\Models\Patient;
use App\Models\PatientIdentity;
use App\Models\Tenant;
use Illuminate\Console\Command;

/**
 * Rebuild the central patient identity index from every facility's patients:
 * after enabling exchange on existing data, or after the identity key changes.
 */
class ReindexIdentities extends Command
{
    protected $signature = 'tibu:reindex-identities {--tenants=* : Only these facility ids}';

    protected $description = 'Rebuild the central patient identity index (hashed national IDs) from facility records.';

    public function handle(): int
    {
        $tenants = Tenant::query()
            ->when($this->option('tenants'), fn ($q, $ids) => $q->whereIn('id', $ids))
            ->get();

        foreach ($tenants as $tenant) {
            PatientIdentity::query()->where('tenant_id', $tenant->getTenantKey())->delete();

            $count = $tenant->run(function () {
                $n = 0;
                Patient::query()->whereNotNull('national_id')->chunkById(500, function ($patients) use (&$n) {
                    foreach ($patients as $patient) {
                        IdentityIndex::sync($patient);
                        $n++;
                    }
                }, 'patient_id');

                return $n;
            });

            $this->line("{$tenant->getTenantKey()}: {$count} patient(s) indexed");
        }

        return self::SUCCESS;
    }
}
