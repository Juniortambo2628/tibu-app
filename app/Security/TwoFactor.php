<?php

declare(strict_types=1);

namespace App\Security;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Two-step sign-in for facility staff (Onboarding v2, phase 2c): an
 * authenticator-app code (Totp) or a one-time recovery code.
 */
class TwoFactor
{
    public const RECOVERY_CODES = 8;

    /** @return list<string> e.g. "k3f9w-2xq7m" */
    public function newRecoveryCodes(): array
    {
        return array_map(
            fn () => Str::lower(Str::random(5).'-'.Str::random(5)),
            range(1, self::RECOVERY_CODES),
        );
    }

    /** Turn it on once the user has typed a code from their app. */
    public function enable(User $user, string $secret): array
    {
        $codes = $this->newRecoveryCodes();
        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_recovery_codes' => $codes,
            'two_factor_confirmed_at' => now(),
        ])->save();

        return $codes;
    }

    public function disable(User $user): void
    {
        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();
    }

    /**
     * Check an app code or a recovery code. An app code works once; a
     * recovery code is used up.
     */
    public function check(User $user, string $input): bool
    {
        $input = trim($input);

        if (preg_match('/^\d[\d ]*$/', $input)) {
            $step = Totp::verify((string) $user->two_factor_secret, $input);

            // Remember the step so the same code can't be replayed.
            return $step !== null
                && Cache::add($this->usedKey($user, $step), true, Totp::PERIOD * 4);
        }

        $codes = $user->two_factor_recovery_codes ?? [];
        $match = collect($codes)->first(fn ($code) => hash_equals($code, Str::lower($input)));
        if ($match === null) {
            return false;
        }

        $user->forceFill(['two_factor_recovery_codes' => array_values(array_diff($codes, [$match]))])->save();

        return true;
    }

    private function usedKey(User $user, int $step): string
    {
        return '2fa-used:'.(tenant('id') ?? 'central').':'.$user->getKey().':'.$step;
    }
}
