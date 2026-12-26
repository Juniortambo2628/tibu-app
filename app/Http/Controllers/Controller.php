<?php

namespace App\Http\Controllers;

use App\Http\Concerns\AuthorizesClinicalAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

abstract class Controller
{
    use AuthorizesClinicalAccess;

    protected function requirePermission(string ...$permissions): void
    {
        $user = Auth::user();

        abort_unless(
            $user && ($permissions === [] || $user->hasAnyPermission($permissions)),
            403,
            'You do not have permission to perform this action.'
        );
    }

    /** The page size asked for in an API request, within reason. */
    protected function perPage(Request $request, int $default = 15, int $max = 100): int
    {
        return min($max, max(1, $request->integer('per_page', $default)));
    }
}
