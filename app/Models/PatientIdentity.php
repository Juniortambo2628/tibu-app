<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/**
 * Central index entry: facility `tenant_id` holds patient `patient_id`, whose
 * national identifier hashes to `identity_hash`. No names, numbers or
 * clinical data.
 */
class PatientIdentity extends Model
{
    use CentralConnection;

    protected $fillable = ['identity_hash', 'tenant_id', 'patient_id'];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }
}
