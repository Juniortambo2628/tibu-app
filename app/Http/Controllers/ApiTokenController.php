<?php

namespace App\Http\Controllers;

use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Laravel\Sanctum\PersonalAccessToken;

class ApiTokenController extends Controller
{
    public function index()
    {
        $this->requirePermission(Permissions::MANAGE_SYSTEM);

        $user = Auth::user();

        return Inertia::render('Settings/ApiTokens', [
            'tokens' => $user->tokens()
                ->orderByDesc('created_at')
                ->get(['id', 'name', 'abilities', 'last_used_at', 'expires_at', 'created_at'])
                ->map(fn ($token) => [
                    'id' => $token->id,
                    'name' => $token->name,
                    'abilities' => $token->abilities,
                    'last_used_at' => $token->last_used_at?->toIso8601String(),
                    'created_at' => $token->created_at?->toIso8601String(),
                    'expires_at' => $this->expiresAt($token)?->toIso8601String(),
                ]),
            'lifetimes' => config('security.api_token_days'),
            'defaultLifetime' => config('security.api_token_default_days'),
        ]);
    }

    public function store(Request $request)
    {
        $this->requirePermission(Permissions::MANAGE_SYSTEM);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'days' => ['nullable', 'integer', Rule::in(config('security.api_token_days'))],
        ]);

        $user = Auth::user();
        $abilities = $user->getAllPermissions()->pluck('name')->values()->all();

        $token = $user->createToken(
            $validated['name'],
            $abilities,
            now()->addDays((int) ($validated['days'] ?? config('security.api_token_default_days'))),
        );

        return back()->with([
            'success' => 'API token created. Copy it now — it will not be shown again.',
            'new_api_token' => $token->plainTextToken,
        ]);
    }

    public function destroy($id)
    {
        $this->requirePermission(Permissions::MANAGE_SYSTEM);

        Auth::user()->tokens()->where('id', $id)->delete();

        return back()->with('success', 'API token revoked.');
    }

    /** Its own date, or the longest any token lasts, whichever comes first. */
    private function expiresAt(PersonalAccessToken $token): ?Carbon
    {
        $longest = $token->created_at?->copy()->addMinutes((int) config('sanctum.expiration'));

        return $token->expires_at && (! $longest || $token->expires_at->lt($longest)) ? $token->expires_at : $longest;
    }
}
