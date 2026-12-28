<?php

declare(strict_types=1);

namespace App\Models;

use App\Billing\Money;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/** An invoice OKJTech issues to a facility. */
class FacilityInvoice extends Model
{
    use CentralConnection;

    public const OPEN = 'open';

    public const PAID = 'paid';

    public const VOID = 'void';

    protected $fillable = [
        'number', 'tenant_id', 'subscription_id', 'description', 'period_start', 'period_end',
        'amount_minor', 'currency', 'issued_on', 'due_on', 'status', 'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_minor' => 'integer',
            'period_start' => 'date:Y-m-d',
            'period_end' => 'date:Y-m-d',
            'issued_on' => 'date:Y-m-d',
            'due_on' => 'date:Y-m-d',
            'paid_at' => 'datetime',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function subscription(): BelongsTo
    {
        return $this->belongsTo(FacilitySubscription::class, 'subscription_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(FacilityPayment::class, 'invoice_id');
    }

    public function scopeOverdue(Builder $query, ?string $today = null): Builder
    {
        return $query->where('status', self::OPEN)->whereDate('due_on', '<', $today ?? now()->toDateString());
    }

    public function paidMinor(): int
    {
        return (int) $this->payments()->sum('amount_minor');
    }

    public function balanceMinor(): int
    {
        return max($this->amount_minor - $this->paidMinor(), 0);
    }

    public function isOverdue(): bool
    {
        return $this->status === self::OPEN && $this->due_on->isBefore(today());
    }

    public function total(): string
    {
        return Money::format($this->amount_minor, $this->currency);
    }
}
