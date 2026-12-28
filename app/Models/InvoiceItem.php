<?php

namespace App\Models;

use App\Traits\RecordsChanges;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class InvoiceItem extends Model
{
    use HasFactory, RecordsChanges;

    protected $primaryKey = 'item_id';

    protected $fillable = [
        'invoice_id',
        'item_type',
        'item_id_ref',
        'prescription_id',
        'description',
        'quantity',
        'unit_price',
        'total_price',
        'discount',
        'tax',
        'taxable',
    ];

    protected $casts = [
        'taxable' => 'boolean',
    ];

    public function invoice()
    {
        return $this->belongsTo(Invoice::class, 'invoice_id', 'invoice_id');
    }
}
