<?php

declare(strict_types=1);

namespace App\Onboarding;

use App\Mail\Onboarding\EmailCode;
use App\Models\FacilityRequest;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * The 6-digit code that proves a Get Started applicant owns their work email.
 * Only a hash is stored; a code lasts 15 minutes and allows 5 tries.
 */
class EmailCodes
{
    public const TTL_MINUTES = 15;

    public const MAX_ATTEMPTS = 5;

    /** Seconds before another code can be sent. */
    public const RESEND_AFTER = 60;

    public function send(FacilityRequest $request): void
    {
        $code = str_pad((string) random_int(0, 999_999), 6, '0', STR_PAD_LEFT);

        $request->forceFill([
            'email_code_hash' => Hash::make($code),
            'email_code_sent_at' => now(),
            'email_code_attempts' => 0,
        ])->save();

        try {
            Mail::to($request->contact_email)->send(new EmailCode($request, $code));
        } catch (Throwable $e) {
            Log::warning('Onboarding email code failed: '.$e->getMessage());
        }
    }

    public function canResend(FacilityRequest $request): bool
    {
        return ! $request->email_code_sent_at
            || $request->email_code_sent_at->lte(now()->subSeconds(self::RESEND_AFTER));
    }

    /**
     * Check a code. Returns null when it is right (and marks the email
     * verified), or why it was refused: "expired", "attempts" or "wrong".
     */
    public function verify(FacilityRequest $request, string $code): ?string
    {
        if (! $request->email_code_hash || $request->email_code_sent_at?->lte(now()->subMinutes(self::TTL_MINUTES))) {
            return 'expired';
        }
        if ($request->email_code_attempts >= self::MAX_ATTEMPTS) {
            return 'attempts';
        }

        if (! Hash::check($code, $request->email_code_hash)) {
            $request->increment('email_code_attempts');

            return $request->email_code_attempts >= self::MAX_ATTEMPTS ? 'attempts' : 'wrong';
        }

        $request->forceFill(['email_verified_at' => now(), 'email_code_hash' => null, 'email_code_attempts' => 0])->save();

        return null;
    }
}
