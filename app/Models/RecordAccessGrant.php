<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/**
 * A facility's request to see a patient's records from other facilities, and
 * the time-limited access the patient grants by reading out an SMS code.
 */
class RecordAccessGrant extends Model
{
    use CentralConnection, HasUuids;

    public const PENDING = 'pending';

    public const ACTIVE = 'active';

    public const REVOKED = 'revoked';

    public const FAILED = 'failed';

    protected $fillable = [
        'identity_hash',
        'requesting_tenant_id',
        'requesting_patient_id',
        'requested_by_user_id',
        'requested_by_name',
        'purpose',
        'code_hash',
        'code_expires_at',
    ];

    protected $hidden = ['code_hash', 'identity_hash'];

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'granted_at' => 'datetime',
            'expires_at' => 'datetime',
            'attempts' => 'integer',
        ];
    }

    public function isActive(): bool
    {
        return $this->status === self::ACTIVE && $this->expires_at?->isFuture();
    }

    public function isAwaitingCode(): bool
    {
        return $this->status === self::PENDING && $this->code_expires_at->isFuture();
    }
}
