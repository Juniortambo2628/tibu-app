<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MedicalProcedure extends Model
{
    use HasFactory;

    protected $primaryKey = 'procedure_id';

    protected $fillable = [
        'name',
        'description',
        'category',
        'standard_fee',
        'is_active',
        'taxable',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'taxable' => 'boolean',
        'standard_fee' => 'decimal:2',
    ];
}
