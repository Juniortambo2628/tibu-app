<?php

namespace App\Models;

use App\Traits\DescribesActivity;
use App\Traits\HasStatusScope;
use App\Traits\HasVoidFields;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class Invoice extends Model
{
    use DescribesActivity, HasFactory, HasStatusScope, HasVoidFields, LogsActivity;

    public function getAmountPaidAttribute(): float
    {
        return round((float) $this->payments()->where('payment_status', 'completed')->sum('amount'), 2);
    }

    public function getAmountDueAttribute(): float
    {
        return max(0, round((float) $this->total_amount - $this->amount_paid, 2));
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logFillable()
            ->logOnlyDirty()
            ->dontSubmitEmptyLogs();
    }

    public function getActivityLabel(): string
    {
        return 'Invoice';
    }

    protected $primaryKey = 'invoice_id';

    protected $fillable = [
        'patient_id',
        'consultation_id',
        'doctor_id',
        'invoice_number',
        'invoice_date',
        'due_date',
        'total_amount',
        'discount',
        'tax',
        'tax_rate',
        'status',
        'payment_method',
        'notes',
        'created_by',
        'insurance_claim_id',
        'insurance_coverage',
        'patient_responsibility',
        'is_voided',
        'void_reason',
        'voided_by',
        'voided_at',
    ];

    protected $casts = [
        'invoice_date' => 'date',
        'due_date' => 'date',
        'total_amount' => 'decimal:2',
        'discount' => 'decimal:2',
        'tax' => 'decimal:2',
        'tax_rate' => 'decimal:2',
        'insurance_coverage' => 'decimal:2',
        'patient_responsibility' => 'decimal:2',
    ];

    public function patient()
    {
        return $this->belongsTo(Patient::class, 'patient_id', 'patient_id');
    }

    public function items()
    {
        return $this->hasMany(InvoiceItem::class, 'invoice_id', 'invoice_id');
    }

    public function consultation()
    {
        return $this->belongsTo(Consultation::class, 'consultation_id', 'consultation_id');
    }

    public function payments()
    {
        return $this->hasMany(Payment::class, 'invoice_id', 'invoice_id');
    }

    /** The facility's tax, in percent, for a new invoice. An invoice keeps the rate it was made at. */
    public static function currentTaxRate(): float
    {
        return min(100, max(0, (float) Setting::where('key', 'tax_rate')->value('value')));
    }

    /** Tax included in the total: none on invoices from before tax was added to them. */
    public function getTaxChargedAttribute(): float
    {
        return $this->tax_rate === null ? 0.0 : (float) $this->tax;
    }

    /**
     * The tax and total once charges (before tax) are added, or taken off when negative.
     *
     * @return array{tax: float, total_amount: float}
     */
    public function totalsWith(float $charges): array
    {
        $net = max(0, round((float) $this->total_amount - $this->tax_charged + $charges, 2));
        $tax = $this->tax_rate === null ? (float) $this->tax : round($net * (float) $this->tax_rate / 100, 2);

        return ['tax' => $tax, 'total_amount' => round($net + ($this->tax_rate === null ? 0 : $tax), 2)];
    }

    /** Add charges and their tax. Call inside a transaction. */
    public function addCharges(float $charges): void
    {
        $current = static::lockForUpdate()->findOrFail($this->getKey());
        $current->update($current->totalsWith($charges));
        $this->refresh();
    }

    /** Statuses with money still to come. */
    public const UNPAID = ['pending', 'partially_paid', 'overdue'];

    public function scopeUnpaid(Builder $query): Builder
    {
        return $query->whereIn('status', self::UNPAID);
    }

    /** What is still to come on these invoices, less what was already paid. */
    public static function outstanding(Builder $unpaid): float
    {
        $ids = (clone $unpaid)->pluck('invoice_id');

        return round((float) (clone $unpaid)->sum('total_amount')
            - (float) Payment::completed()->whereIn('invoice_id', $ids)->sum('amount'), 2);
    }

    /** Money received, or waiting to be confirmed: the invoice must stay. */
    public function hasPayments(): bool
    {
        return $this->payments()->whereIn('payment_status', ['pending', 'completed'])->exists();
    }

    public function scopeSearchByPatientOrNumber(Builder $query, ?string $search): Builder
    {
        if (empty($search)) {
            return $query;
        }

        return $query->where(function ($q) use ($search) {
            $q->whereHas('patient.user', function ($uq) use ($search) {
                $uq->where('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%");
            })->orWhere('invoice_number', 'like', "%{$search}%");
        });
    }
}
