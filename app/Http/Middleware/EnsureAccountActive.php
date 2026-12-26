<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends the session, or refuses the API token, of someone an administrator has
 * deactivated: from their next request, not from their next sign-in.
 */
class EnsureAccountActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || ! $user->isDeactivated()) {
            return $next($request);
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        if ($request->expectsJson() || ! $request->hasSession()) {
            return response()->json(['message' => User::DEACTIVATED_MESSAGE], 403);
        }

        return redirect()->route('login')->withErrors(['email' => User::DEACTIVATED_MESSAGE]);
    }
}
