<?php

declare(strict_types=1);

namespace App\Mail\Onboarding;

use App\Models\FacilityRequest;
use App\Onboarding\EmailCodes;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Sent to the applicant: the code that confirms their email (see App\Onboarding\EmailCodes). */
class EmailCode extends Mailable
{
    public function __construct(public FacilityRequest $request, public string $code) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->code.' is your Tibu code');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.onboarding.email-code', with: ['minutes' => EmailCodes::TTL_MINUTES]);
    }
}
