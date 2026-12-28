<?php

namespace App\Traits;

use Spatie\Activitylog\Models\Activity;

trait DescribesActivity
{
    /** Names the record in entries made for a change; others bring their own words. */
    public function tapActivity(Activity $activity, string $eventName): void
    {
        if (in_array($eventName, ['created', 'updated', 'deleted'], true)) {
            $activity->description = "{$this->getActivityLabel()} #{$this->getKey()} {$eventName}";
        }
    }

    protected function getActivityLabel(): string
    {
        return class_basename(static::class);
    }
}
