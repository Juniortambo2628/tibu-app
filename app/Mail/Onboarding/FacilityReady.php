<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use App\Models\Tenant;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Sent to the applicant once their facility is provisioned. It carries the
 * sign-in address and their admin email, never a password: they set their
 * own via "Forgot password", or use the one OKJTech hands over directly.
 */
class FacilityReady extends Mailable
{
    public function __construct(public FacilityRequest $request, public Tenant $tenant) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->tenant->name.' is ready on Tibu');
    }

    public function content(): Content
    {
        $base = rtrim((string) config('app.url'), '/').'/f/'.$this->tenant->getTenantKey();

        return new Content(markdown: 'mail.onboarding.facility-ready', with: [
            'loginUrl' => $base.'/login',
            'resetUrl' => $base.'/forgot-password',
        ]);
    }
}
