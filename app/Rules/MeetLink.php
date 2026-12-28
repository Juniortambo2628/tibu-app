<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class MeetLink implements ValidationRule
{
    /** The link as Tibu keeps it, or null when it is not a Google Meet call. */
    public static function clean(?string $value): ?string
    {
        return preg_match('#^(?:https://)?meet\.google\.com/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[?/].*)?$#i', trim((string) $value), $found)
            ? 'https://meet.google.com/'.strtolower($found[1])
            : null;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (self::clean(is_string($value) ? $value : null) === null) {
            $fail('Paste a Google Meet link, like https://meet.google.com/abc-defg-hij.');
        }
    }
}
