<?php

declare(strict_types=1);

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Security\TwoFactor;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The second sign-in step for staff with two-step sign-in on: after the
 * password, a code from their authenticator app or a recovery code.
 * AuthenticatedSessionController::store hands over via the session.
 */
class TwoFactorChallengeController extends Controller
{
    public const SESSION = 'two_factor.login';

    /** How long the password step stays good for. */
    private const MINUTES = 10;

    public function create(Request $request): Response|RedirectResponse
    {
        if (! $this->pendingUser($request)) {
            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function store(Request $request, TwoFactor $twoFactor): RedirectResponse
    {
        $user = $this->pendingUser($request);
        if (! $user) {
            return redirect()->route('login')->withErrors(['email' => 'Please sign in again.']);
        }

        $data = $request->validate(['code' => ['required', 'string', 'max:32']]);

        if (! $twoFactor->check($user, $data['code'])) {
            return back()->withErrors(['code' => 'That code isn\'t right.']);
        }

        $remember = (bool) $request->session()->pull(self::SESSION.'.remember', false);
        $request->session()->forget(self::SESSION);

        Auth::login($user, $remember);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard', absolute: false));
    }

    private function pendingUser(Request $request): ?User
    {
        $pending = $request->session()->get(self::SESSION);
        if (! $pending || now()->timestamp - ($pending['at'] ?? 0) > self::MINUTES * 60) {
            return null;
        }

        $user = User::find($pending['id']);

        return $user?->hasTwoFactor() && ! $user->isDeactivated() ? $user : null;
    }
}
