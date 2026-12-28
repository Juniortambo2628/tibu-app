<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Stancl\Tenancy\Database\Concerns\CentralConnection;

/** A payment received from a facility against one invoice. */
class FacilityPayment extends Model
{
    use CentralConnection;

    public const METHODS = ['mpesa' => 'M-Pesa', 'bank' => 'Bank transfer', 'cash' => 'Cash', 'card' => 'Card', 'other' => 'Other'];

    protected $fillable = ['invoice_id', 'amount_minor', 'method', 'reference', 'paid_on', 'recorded_by', 'notes'];

    protected function casts(): array
    {
        return ['amount_minor' => 'integer', 'paid_on' => 'date:Y-m-d'];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(FacilityInvoice::class, 'invoice_id');
    }

    public function recorder(): BelongsTo
    {
        return $this->belongsTo(CentralUser::class, 'recorded_by');
    }
}
