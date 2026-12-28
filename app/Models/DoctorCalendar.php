<?php

declare(strict_types=1);

namespace App\Models;

use App\Traits\DescribesActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/** A doctor's video call link and the two ends of their calendar sync. */
class DoctorCalendar extends Model
{
    use DescribesActivity, LogsActivity;

    protected $fillable = ['staff_id', 'meet_url', 'feed_token', 'busy_url', 'busy_checked_at', 'busy_error'];

    protected $hidden = ['feed_token', 'busy_url'];

    protected $casts = [
        'feed_token' => 'encrypted',
        'busy_url' => 'encrypted',
        'busy_checked_at' => 'datetime',
    ];

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->logOnly(['meet_url'])->logOnlyDirty()->dontSubmitEmptyLogs();
    }

    protected function getActivityLabel(): string
    {
        return 'Doctor calendar';
    }

    public function doctor()
    {
        return $this->belongsTo(Staff::class, 'staff_id', 'staff_id');
    }

    public function newFeed(): void
    {
        $this->update(['feed_token' => Str::random(48)]);
    }

    /** The private address the doctor adds to their own calendar. */
    public function feedUrl(): ?string
    {
        return $this->feed_token ? route('calendar.feed', ['staff' => $this->staff_id, 'token' => $this->feed_token]) : null;
    }
}
