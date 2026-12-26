<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/** One viewing of shared records: who, from which facility, and how much. */
class RecordAccessLog extends Model
{
    use CentralConnection;

    public $timestamps = false;

    protected $fillable = [
        'grant_id',
        'requesting_tenant_id',
        'source_tenant_id',
        'accessed_by_name',
        'resource_counts',
        'accessed_at',
    ];

    protected function casts(): array
    {
        return [
            'resource_counts' => 'array',
            'accessed_at' => 'datetime',
        ];
    }
}
