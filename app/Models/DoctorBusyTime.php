<?php

declare(strict_types=1);

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;

/**
 * A stretch when a doctor is busy, read from their own calendar. Only the
 * times are kept, never what the event is.
 */
class DoctorBusyTime extends Model
{
    public $timestamps = false;

    protected $fillable = ['staff_id', 'starts_at', 'ends_at'];

    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime'];

    public static function overlaps(int $staffId, CarbonInterface $start, CarbonInterface $end): bool
    {
        return static::where('staff_id', $staffId)->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
    }
}
