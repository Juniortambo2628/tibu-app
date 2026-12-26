<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/**
 * A facility's request to join Tibu, submitted through the public
 * "Get Started" page and reviewed in the control plane. Always stored in the
 * central database.
 */
class FacilityRequest extends Model
{
    use CentralConnection;

    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const DECLINED = 'declined';

    /** The applicant never confirmed their email within EXPIRE_AFTER_HOURS. */
    public const EXPIRED = 'expired';

    public const EXPIRE_AFTER_HOURS = 24;

    public const TIERS = [1 => 'National / county referral', 2 => 'Sub-county hospital', 3 => 'Community health centre / clinic'];

    protected $hidden = ['email_code_hash'];

    protected $fillable = [
        'facility_name',
        'facility_type',
        'ownership',
        'legal_form',
        'level',
        'tier',
        'county',
        'mfl_code',
        'services',
        'staff_band',
        'beds_band',
        'daily_patients_band',
        'branches_band',
        'current_records',
        'current_system_name',
        'payers',
        'go_live',
        'contact_name',
        'contact_role',
        'contact_email',
        'contact_phone',
        'message',
        'consented_at',
        'source_ip',
    ];

    protected function casts(): array
    {
        return [
            'tier' => 'integer',
            'services' => 'array',
            'payers' => 'array',
            'consented_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'mfl_verified_at' => 'datetime',
            'changes_requested_at' => 'datetime',
            'verified_at' => 'datetime',
            'submitted_at' => 'datetime',
            'email_code_sent_at' => 'datetime',
            'email_verified_at' => 'datetime',
        ];
    }

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', self::PENDING);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(CentralUser::class, 'reviewed_by');
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function isPending(): bool
    {
        return $this->status === self::PENDING;
    }

    public function tierLabel(): ?string
    {
        return $this->tier ? (self::TIERS[$this->tier] ?? (string) $this->tier) : null;
    }
}
