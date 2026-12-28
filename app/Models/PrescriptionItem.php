<?php

namespace App\Models;

use App\Traits\RecordsChanges;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PrescriptionItem extends Model
{
    use HasFactory, RecordsChanges;

    protected $table = 'prescription_items';

    protected $primaryKey = 'item_id';

    protected $fillable = [
        'prescription_id',
        'medication_id',
        'dosage',
        'frequency',
        'quantity',
        'stock_taken',
        'duration',
        'instructions',
        'status',
        'dispensed_by',
        'dispensed_at',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'stock_taken' => 'integer',
        'dispensed_at' => 'datetime',
    ];

    public function prescription()
    {
        return $this->belongsTo(Prescription::class, 'prescription_id', 'prescription_id');
    }

    public function medication()
    {
        return $this->belongsTo(Medication::class, 'medication_id', 'medication_id');
    }
}
