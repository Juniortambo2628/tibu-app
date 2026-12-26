<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Security\Totp;
use App\Security\TwoFactor;
use App\Support\FacilityBranding;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The signed-in user's sign-in security (Onboarding v2, phase 2c): turn
 * two-step sign-in on or off, and see or replace recovery codes.
 */
class SecurityController extends Controller
{
    private const PENDING = 'two_factor.pending';

    private const CODES = 'two_factor.codes';

    public function __construct(private readonly TwoFactor $twoFactor) {}

    public function edit(Request $request): Response
    {
        $user = $request->user();
        $pending = $user->hasTwoFactor() ? null : $request->session()->get(self::PENDING);

        return Inertia::render('Profile/Security', [
            'enabled' => $user->hasTwoFactor(),
            'passkeys' => $user->passkeys()->latest()->get()->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'added' => $p->created_at->format('j M Y'),
                'last_used' => $p->last_used_at?->diffForHumans(),
            ]),
            'enabledAt' => $user->two_factor_confirmed_at?->format('j M Y'),
            'codesLeft' => $user->hasTwoFactor() ? count($user->two_factor_recovery_codes ?? []) : null,
            // Shown once, right after they are made.
            'recoveryCodes' => $request->session()->get(self::CODES),
            'setup' => $pending ? [
                'secret' => trim(chunk_split($pending, 4, ' ')),
                'uri' => Totp::uri($pending, $user->email ?: $user->username, FacilityBranding::name().' (Tibu)'),
            ] : null,
        ]);
    }

    /** Step 1: a new secret for the app to scan (kept in the session until confirmed). */
    public function start(Request $request): RedirectResponse
    {
        $request->validate(['password' => ['required', 'current_password']]);
        $request->session()->put(self::PENDING, Totp::secret());

        return redirect()->route('security.edit');
    }

    /** Step 2: a code from the app proves it is set up; two-step sign-in is on. */
    public function confirm(Request $request): RedirectResponse
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        $secret = $request->session()->get(self::PENDING);

        if (! $secret || Totp::verify($secret, $data['code']) === null) {
            return back()->withErrors(['code' => 'That code isn\'t right. Check the time on your phone and try the newest code.']);
        }

        $codes = $this->twoFactor->enable($request->user(), $secret);
        $request->session()->forget(self::PENDING);

        return redirect()->route('security.edit')
            ->with(self::CODES, $codes)
            ->with('success', 'Two-step sign-in is on.');
    }

    public function cancel(Request $request): RedirectResponse
    {
        $request->session()->forget(self::PENDING);

        return redirect()->route('security.edit');
    }

    public function recoveryCodes(Request $request): RedirectResponse
    {
        $request->validate(['password' => ['required', 'current_password']]);
        $user = $request->user();
        abort_unless($user->hasTwoFactor(), 404);

        $codes = $this->twoFactor->newRecoveryCodes();
        $user->forceFill(['two_factor_recovery_codes' => $codes])->save();

        return redirect()->route('security.edit')->with(self::CODES, $codes)->with('success', 'New recovery codes made. The old ones no longer work.');
    }

    public function disable(Request $request): RedirectResponse
    {
        $request->validate(['password' => ['required', 'current_password']]);
        $this->twoFactor->disable($request->user());

        return redirect()->route('security.edit')->with('success', 'Two-step sign-in is off.');
    }
}
