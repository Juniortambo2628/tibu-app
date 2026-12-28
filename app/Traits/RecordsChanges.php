<?php

declare(strict_types=1);

namespace App\Traits;

use Illuminate\Support\Str;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

/** Puts every change to a model in the audit log, with the old and new values. */
trait RecordsChanges
{
    use DescribesActivity, LogsActivity;

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()->logFillable()->logOnlyDirty()->dontSubmitEmptyLogs();
    }

    protected function getActivityLabel(): string
    {
        return ucfirst(strtolower(Str::headline(class_basename(static::class))));
    }
}
