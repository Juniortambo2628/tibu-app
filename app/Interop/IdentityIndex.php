<?php

declare(strict_types=1);

namespace App\Interop;

use App\Models\Patient;
use App\Models\PatientIdentity;
use Illuminate\Support\Collection;

/**
 * Keeps the central patient_identities index in step with each facility's
 * patients: one row per (facility, patient) that has a valid national
 * identifier, holding only its keyed hash.
 */
class IdentityIndex
{
    public static function sync(Patient $patient): void
    {
        if (! tenancy()->initialized) {
            return;
        }

        $tenantId = (string) tenant()->getTenantKey();
        $id = NationalId::tryMake($patient->national_id_type, $patient->national_id);

        if (! $id) {
            self::remove($patient);

            return;
        }

        PatientIdentity::query()->updateOrCreate(
            ['tenant_id' => $tenantId, 'patient_id' => $patient->getKey()],
            ['identity_hash' => $id->hash()],
        );
    }

    public static function remove(Patient $patient): void
    {
        if (! tenancy()->initialized) {
            return;
        }

        PatientIdentity::query()
            ->where('tenant_id', (string) tenant()->getTenantKey())
            ->where('patient_id', $patient->getKey())
            ->delete();
    }

    /**
     * Other facilities holding a record for this identity.
     *
     * @return Collection<int, PatientIdentity>
     */
    public static function elsewhere(string $identityHash, string $exceptTenantId): Collection
    {
        return PatientIdentity::query()
            ->where('identity_hash', $identityHash)
            ->where('tenant_id', '!=', $exceptTenantId)
            ->get();
    }
}
