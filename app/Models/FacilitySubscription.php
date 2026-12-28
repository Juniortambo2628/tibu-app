<?php

declare(strict_types=1);

namespace App\Models;

use App\Billing\Money;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/**
 * What one facility pays: its own amount, currency, cycle and discount
 * (optionally started from a plan template).
 */
class FacilitySubscription extends Model
{
    use CentralConnection;

    public const STATUSES = ['active' => 'Active', 'paused' => 'Paused', 'cancelled' => 'Cancelled'];

    protected $fillable = [
        'tenant_id', 'plan_id', 'amount_minor', 'currency', 'interval', 'discount_percent',
        'billing_email', 'starts_on', 'next_invoice_on', 'status', 'grace_days', 'auto_suspend', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'amount_minor' => 'integer',
            'discount_percent' => 'decimal:2',
            'starts_on' => 'date:Y-m-d',
            'next_invoice_on' => 'date:Y-m-d',
            'grace_days' => 'integer',
            'auto_suspend' => 'boolean',
            'suspended_by_billing' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(BillingPlan::class, 'plan_id');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(FacilityInvoice::class, 'subscription_id');
    }

    /** Amount per cycle after the facility's discount, in minor units. */
    public function chargeMinor(): int
    {
        return (int) round($this->amount_minor * (100 - (float) $this->discount_percent) / 100);
    }

    public function price(): string
    {
        return Money::format($this->chargeMinor(), $this->currency).' / '.strtolower(BillingPlan::INTERVALS[$this->interval] ?? $this->interval);
    }

    /** Months in one billing cycle. */
    public function cycleMonths(): int
    {
        return ['monthly' => 1, 'quarterly' => 3, 'annual' => 12][$this->interval] ?? 1;
    }
}
