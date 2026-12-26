<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Passkey;
use App\Models\User;
use App\Security\WebAuthn;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use RuntimeException;

/**
 * Passkeys (Onboarding v2, phase 2c): add and remove them on the Sign-in
 * security page, and sign in with one. See App\Security\WebAuthn.
 */
class PasskeyController extends Controller
{
    public function __construct(private readonly WebAuthn $webAuthn) {}

    public function creationOptions(Request $request): JsonResponse
    {
        return response()->json($this->webAuthn->creationOptions($request->user()));
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'credential' => ['required', 'array'],
            'credential.id' => ['required', 'string'],
            'credential.clientDataJSON' => ['required', 'string'],
            'credential.authenticatorData' => ['required', 'string'],
            'credential.publicKey' => ['required', 'string'],
            'credential.publicKeyAlgorithm' => ['required', 'integer'],
        ]);

        try {
            $key = $this->webAuthn->verifyRegistration($data['credential']);
        } catch (RuntimeException $e) {
            return back()->withErrors(['passkey' => $e->getMessage()]);
        }

        if (Passkey::query()->where('credential_id', $key['credential_id'])->exists()) {
            return back()->withErrors(['passkey' => 'That passkey is already added.']);
        }

        $request->user()->passkeys()->create(['name' => $data['name'], ...$key]);

        return back()->with('success', 'Passkey added. You can sign in with it now.');
    }

    public function destroy(Request $request, string $passkey): RedirectResponse
    {
        $passkey = $request->user()->passkeys()->findOrFail($passkey);
        $request->validate(['password' => ['required', 'current_password']]);
        $passkey->delete();

        return back()->with('success', 'Passkey removed.');
    }

    /** Sign-in: options for the browser, then the signed answer. */
    public function requestOptions(): JsonResponse
    {
        return response()->json($this->webAuthn->requestOptions());
    }

    public function login(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'credential' => ['required', 'array'],
            'credential.id' => ['required', 'string'],
            'credential.clientDataJSON' => ['required', 'string'],
            'credential.authenticatorData' => ['required', 'string'],
            'credential.signature' => ['required', 'string'],
        ]);

        try {
            $passkey = $this->webAuthn->verifyAssertion($data['credential']);
        } catch (RuntimeException $e) {
            return back()->withErrors(['passkey' => $e->getMessage()]);
        }

        $user = $passkey->user;
        if (! $user || $user->isDeactivated()) {
            return back()->withErrors(['passkey' => User::DEACTIVATED_MESSAGE]);
        }

        // A passkey checks the device and the person (fingerprint, face or
        // PIN), so it stands in for both the password and two-step codes.
        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard', absolute: false));
    }
}
