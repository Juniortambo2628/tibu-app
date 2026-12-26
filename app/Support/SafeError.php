<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Database\QueryException;
use Throwable;

/**
 * What may be said about a failure while saving clinical data. A database
 * error's own message quotes the values being saved, so it goes neither to
 * the log nor to the page.
 */
final class SafeError
{
    /** For the person at the screen. */
    public static function message(Throwable $e): string
    {
        return $e instanceof QueryException
            ? 'the database could not save it. Check the values and try again.'
            : $e->getMessage();
    }

    /** @return array<string, int|string|null> For the log. */
    public static function context(Throwable $e): array
    {
        $context = [
            'error' => $e::class,
            'code' => $e->getCode(),
            'at' => $e->getFile().':'.$e->getLine(),
        ];

        return $e instanceof QueryException
            ? [...$context, 'database_code' => $e->errorInfo[1] ?? null]
            : [...$context, 'message' => $e->getMessage()];
    }
}
